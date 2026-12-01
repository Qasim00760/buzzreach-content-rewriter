import { checkVersion } from "./checks.js";
import { ModelError } from "./gemini.js";
import { buildCheckPrompt, buildPlatformPrompt, buildSummaryPrompt, loadPrompt } from "./prompts.js";
import { CREATIVITY, OUTPUT, consistencySchema, jsonSchemas, summarySchema } from "./schemas.js";

/** Some models write special dashes and spaces that paste badly; use plain ones. */
export function plainText(value) {
  if (typeof value === "string") return value.replace(/[\u2010\u2011\u2012]/g, "-").replace(/[\u00a0\u202f\u2009]/g, " ");
  if (Array.isArray(value)) return value.map(plainText);
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, plainText(v)]));
  return value;
}

function validate(schema, data, what) {
  const parsed = schema.safeParse(plainText(data));
  if (!parsed.success) throw new ModelError(`The model's ${what} did not have the expected shape. Try again.`);
  return parsed.data;
}

const system = () => loadPrompt("system.txt");

/** Step 1 of the chain: what every version must keep. Low temperature, it is extraction. */
export async function summarize(article, generate, opts = {}) {
  const out = await generate({ system: system(), prompt: buildSummaryPrompt(article), schema: jsonSchemas.summary, temperature: 0.2, thinkingLevel: "MINIMAL" }, opts);
  return validate(summarySchema, out, "summary");
}

/** Step 2: one platform version from the article and its summary, at the chosen temperature. */
export async function writeVersion(platform, req, generate, opts = {}) {
  const started = Date.now();
  const temperature = CREATIVITY[req.creativity];
  const out = await generate(
    { system: system(), prompt: buildPlatformPrompt(platform, req), schema: jsonSchemas[platform], temperature },
    opts,
  );
  const version = validate(OUTPUT[platform], out, `${platform} version`);
  if (platform === "twitter") version.posts = version.posts.map((p) => p.replace(/^\s*\d+\s*\/\s*\d*\s*/, "").trim()).filter(Boolean);
  if (platform === "linkedin") version.hashtags = version.hashtags.map((h) => `#${h.replace(/^#+/, "").replace(/\s+/g, "")}`);
  return {
    platform,
    version,
    checks: checkVersion(platform, version, req.article),
    meta: { model: generate.modelName?.() ?? "", tone: req.tone, creativity: req.creativity, temperature, ms: Date.now() - started },
  };
}

/** Step 3: a second model call reads all three versions against the summary. */
export async function checkConsistency(req, generate, opts = {}) {
  const out = await generate(
    { system: system(), prompt: buildCheckPrompt(req), schema: jsonSchemas.consistency, temperature: 0, thinkingLevel: "LOW" },
    opts,
  );
  const result = validate(consistencySchema, out, "consistency check");
  const total = req.summary.key_points.length;
  return {
    versions: result.versions.map((v) => ({
      ...v,
      key_points_covered: [...new Set(v.key_points_covered.filter((n) => n >= 1 && n <= total))].sort((a, b) => a - b),
    })),
    total_key_points: total,
  };
}
