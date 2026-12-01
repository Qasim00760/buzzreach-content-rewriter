// Clean a saved example, re-run the rule checks and write a readable Markdown copy.
// Usage: node scripts/render-example.js examples/results/bakery.json
import { readFileSync, writeFileSync } from "node:fs";
import { checkVersion } from "../server/checks.js";
import { plainText } from "../server/pipeline.js";
import { linkedinText, newsletterText, twitterText } from "../src/lib/format.ts";

const file = process.argv[2];
const ex = plainText(JSON.parse(readFileSync(file, "utf8")));
const samples = JSON.parse(readFileSync("examples/samples.json", "utf8"));
const article = samples.find((s) => s.id === "bakery").article;
ex.rule_checks = Object.fromEntries(["twitter", "linkedin", "newsletter"].map((p) => [p, checkVersion(p, ex[p], article)]));
writeFileSync(file, JSON.stringify(ex, null, 2) + "\n");

const cov = (p) => ex.check.versions.find((v) => v.platform === p);
const line = (p) => `Keeps the core message: ${cov(p).keeps_core_message ? "yes" : "no"}. Key points covered: ${cov(p).key_points_covered.join(", ")} of ${ex.check.total_key_points}. Rule check issues: ${ex.rule_checks[p].issues.join(" ") || "none"}.`;
const md = [
  "# Example: bakery case study",
  "",
  `Model: \`${ex.model}\`. Tones: thread ${ex.tones.twitter}, LinkedIn ${ex.tones.linkedin}, newsletter ${ex.tones.newsletter}. Wording: ${ex.creativity}.`,
  "",
  "## Step 1: summary",
  "",
  `**Core message:** ${ex.summary.core_message}`,
  "",
  ...ex.summary.key_points.map((k, i) => `${i + 1}. ${k}`),
  "",
  "## X thread",
  "",
  line("twitter"),
  "",
  "```text",
  twitterText(ex.twitter),
  "```",
  "",
  "## LinkedIn post",
  "",
  line("linkedin"),
  "",
  "```text",
  linkedinText(ex.linkedin),
  "```",
  "",
  "## Email newsletter",
  "",
  line("newsletter"),
  "",
  "```text",
  newsletterText(ex.newsletter),
  "```",
  "",
].join("\n");
writeFileSync(file.replace(/\.json$/, ".md"), md);
console.log("ok", ex.rule_checks);
