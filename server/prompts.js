import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const PROMPT_DIR = join(dirname(fileURLToPath(import.meta.url)), "..", "prompts");
const cache = new Map();

export function loadPrompt(name) {
  if (!cache.has(name)) cache.set(name, readFileSync(join(PROMPT_DIR, name), "utf8"));
  return cache.get(name);
}

/** Replace {{key}} placeholders. Unknown keys throw so a typo never reaches the model. */
export function fillTemplate(template, values) {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key) => {
    if (!(key in values)) throw new Error(`Missing prompt value: ${key}`);
    return String(values[key]);
  });
}

export const TONE_GUIDES = {
  professional: "Professional and clear. Confident, no slang, no exclamation marks, no emojis.",
  friendly: "Warm and conversational, like a helpful colleague. Contractions are fine.",
  witty: "Light and clever, with one well placed bit of humour. Never at the expense of the facts.",
  bold: "Direct and punchy. Short sentences, strong verbs, a clear point of view taken from the article.",
};

const summaryText = (s) =>
  [
    `Core message: ${s.core_message}`,
    "Key points:",
    ...s.key_points.map((p, i) => `${i + 1}. ${p}`),
    `Facts to keep exactly: ${s.facts.length ? s.facts.join("; ") : "none"}`,
    `Audience: ${s.audience || "general"}`,
    `Call to action: ${s.call_to_action || "none"}`,
  ].join("\n");

export const buildSummaryPrompt = (article) => fillTemplate(loadPrompt("summary_prompt.txt"), { article });

export function buildPlatformPrompt(platform, { article, summary, tone }) {
  return fillTemplate(loadPrompt(`${platform}_prompt.txt`), { article, summary: summaryText(summary), toneGuide: TONE_GUIDES[tone] });
}

export function buildCheckPrompt({ summary, versions }) {
  const v = [
    `twitter:\n${versions.twitter.posts.map((p, i) => `${i + 1}. ${p}`).join("\n")}`,
    `linkedin:\n${versions.linkedin.text}`,
    `newsletter:\nSubject: ${versions.newsletter.subject}\n${versions.newsletter.body}\n${versions.newsletter.call_to_action}`,
  ].join("\n\n");
  return fillTemplate(loadPrompt("check_prompt.txt"), { summary: summaryText(summary), versions: v });
}
