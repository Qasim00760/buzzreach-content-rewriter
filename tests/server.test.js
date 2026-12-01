import { readFileSync } from "node:fs";
import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import { createApp, rateLimit } from "../server/app.js";
import { checkVersion, chars, newNumbers } from "../server/checks.js";
import { buildCheckPrompt, buildPlatformPrompt, buildSummaryPrompt, fillTemplate } from "../server/prompts.js";
import { jsonSchemas } from "../server/schemas.js";

const samples = JSON.parse(readFileSync(new URL("../examples/samples.json", import.meta.url), "utf8"));
const article = samples[0].article;

const summary = {
  title: "How a Karachi Bakery Cut Its Daily Waste in Half",
  core_message: "Asking regular customers what they want the night before cut a bakery's waste in half.",
  key_points: ["Waste was about 18 percent", "A 9 pm WhatsApp broadcast let customers reserve", "Waste fell to 8 percent", "No new software was needed"],
  facts: ["18 percent", "8 percent", "340 customers", "9 pm", "11 pm"],
  audience: "Small food business owners",
  call_to_action: "Send tomorrow's menu to your ten most loyal customers tonight.",
};
const versions = {
  twitter: { posts: ["1/5 A Karachi bakery cut daily waste from 18% to 8% with one WhatsApp message.", "Every night at 9 pm regulars got tomorrow's menu.", "They reserved before 11 pm.", "340 customers joined in six weeks.", "Try it with your ten most loyal customers tonight. #SmallBusiness"] },
  linkedin: { text: "word ".repeat(150).trim(), hashtags: ["SmallBusiness", "#FoodWaste", "Retail tips"] },
  newsletter: { subject: "One message that halved a bakery's waste", preview: "No app needed", greeting: "Hi there,", body: "word ".repeat(180).trim(), call_to_action: "Try it tonight.", sign_off: "Until next week," },
};
const consistency = {
  versions: [
    { platform: "twitter", keeps_core_message: true, key_points_covered: [1, 2, 3, 9], changed_facts: [] },
    { platform: "linkedin", keeps_core_message: true, key_points_covered: [1, 2, 3, 4, 4], changed_facts: [] },
    { platform: "newsletter", keeps_core_message: true, key_points_covered: [2, 3], changed_facts: [] },
  ],
};

function fakeGenerate() {
  const g = vi.fn(async ({ schema }) => {
    if (schema === jsonSchemas.summary) return summary;
    if (schema === jsonSchemas.twitter) return versions.twitter;
    if (schema === jsonSchemas.linkedin) return versions.linkedin;
    if (schema === jsonSchemas.newsletter) return versions.newsletter;
    return consistency;
  });
  g.modelName = () => "fake-model";
  return g;
}
const noLimit = (_q, _s, next) => next();
const app = (generate = fakeGenerate()) => createApp({ generate, limiter: noLimit, writeLimiter: noLimit });

describe("prompt templates", () => {
  it("fills placeholders and refuses unknown ones", () => {
    expect(fillTemplate("{{a}}!", { a: "x" })).toBe("x!");
    expect(() => fillTemplate("{{b}}", {})).toThrow(/b/);
  });

  it("puts the article, summary and tone into every platform template", () => {
    for (const platform of ["twitter", "linkedin", "newsletter"]) {
      const p = buildPlatformPrompt(platform, { article, summary, tone: "witty" });
      expect(p).toContain("Saba Bakers");
      expect(p).toContain("Core message: Asking regular customers");
      expect(p).toContain("340 customers");
      expect(p).toContain("one well placed bit of humour");
      expect(p).not.toMatch(/\{\{\w+\}\}/);
    }
    expect(buildSummaryPrompt(article)).toContain("<article>");
    expect(buildCheckPrompt({ summary, versions })).toContain("newsletter:\nSubject: One message");
  });
});

describe("rule checks", () => {
  it("counts characters the way X does, emoji as one", () => {
    expect(chars("hi 👋")).toBe(4);
  });

  it("flags long posts and numbers the article never used", () => {
    const long = { posts: ["a".repeat(281), "b", "c", "d"] };
    const out = checkVersion("twitter", long, article);
    expect(out.issues[0]).toMatch(/Post 1 is 281 characters/);
    expect(newNumbers("Waste fell 18% to 8% and sales rose 25%", article)).toEqual(["25%"]);
    expect(newNumbers("1/5 starts here", article)).toEqual([]);
  });

  it("checks LinkedIn and newsletter length", () => {
    expect(checkVersion("linkedin", { text: "too short", hashtags: [] }, article).issues[0]).toMatch(/2 words/);
    expect(checkVersion("newsletter", versions.newsletter, article).issues).toEqual([]);
  });
});

describe("text clean up", () => {
  it("replaces non-breaking hyphens and spaces", async () => {
    const { plainText } = await import("../server/pipeline.js");
    expect(plainText({ a: ["one\u2011week", "18\u202f%"] })).toEqual({ a: ["one-week", "18 %"] });
  });
});

describe("API", () => {
  it("summarises the article and reports the model", async () => {
    const res = await request(app()).post("/api/summarize").send({ article });
    expect(res.status).toBe(200);
    expect(res.body.summary.core_message).toMatch(/bakery/);
    expect(res.body.model).toBe("fake-model");
  });

  it("writes a thread, removes model numbering and runs the checks", async () => {
    const generate = fakeGenerate();
    const res = await request(app(generate)).post("/api/write").send({ platform: "twitter", article, summary, tone: "bold", creativity: "creative" });
    expect(res.status).toBe(200);
    expect(res.body.version.posts[0]).toBe("A Karachi bakery cut daily waste from 18% to 8% with one WhatsApp message.");
    expect(res.body.checks.issues).toEqual([]);
    expect(res.body.meta.temperature).toBe(1);
    expect(generate.mock.calls[0][0].temperature).toBe(1);
  });

  it("normalises LinkedIn hashtags", async () => {
    const res = await request(app()).post("/api/write").send({ platform: "linkedin", article, summary });
    expect(res.body.version.hashtags).toEqual(["#SmallBusiness", "#FoodWaste", "#Retailtips"]);
  });

  it("checks consistency at temperature 0 and cleans key point numbers", async () => {
    const generate = fakeGenerate();
    const res = await request(app(generate)).post("/api/check").send({ summary, versions });
    expect(res.status).toBe(200);
    expect(res.body.total_key_points).toBe(4);
    expect(res.body.versions[0].key_points_covered).toEqual([1, 2, 3]);
    expect(res.body.versions[1].key_points_covered).toEqual([1, 2, 3, 4]);
    expect(generate.mock.calls[0][0].temperature).toBe(0);
  });

  it("rejects a short article with a clear message", async () => {
    const res = await request(app()).post("/api/summarize").send({ article: "Too short" });
    expect(res.status).toBe(400);
    expect(res.body.field).toBe("article");
  });

  it("returns 502 when the model answer has the wrong shape", async () => {
    const g = vi.fn(async () => ({ nope: 1 }));
    const res = await request(app(g)).post("/api/summarize").send({ article });
    expect(res.status).toBe(502);
  });

  it("rate limits repeated summaries", async () => {
    const a = createApp({ generate: fakeGenerate(), limiter: rateLimit({ max: 1 }), writeLimiter: noLimit });
    expect((await request(a).post("/api/summarize").send({ article })).status).toBe(200);
    expect((await request(a).post("/api/summarize").send({ article })).status).toBe(429);
  });
});
