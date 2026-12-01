import * as z from "zod";

export const TONES = ["professional", "friendly", "witty", "bold"];
export const CREATIVITY = { focused: 0.3, balanced: 0.7, creative: 1.0 };
export const PLATFORMS = ["twitter", "linkedin", "newsletter"];

const article = z.string().trim().min(300, "Paste the full article (at least 300 characters).").max(20000, "The article is too long. Keep it under 20,000 characters.");
const modelHint = z.string().max(80).optional();

export const summarySchema = z.object({
  title: z.string(),
  core_message: z.string(),
  key_points: z.array(z.string()),
  facts: z.array(z.string()),
  audience: z.string(),
  call_to_action: z.string(),
});

export const twitterSchema = z.object({ posts: z.array(z.string()) });
export const linkedinSchema = z.object({ text: z.string(), hashtags: z.array(z.string()) });
export const newsletterSchema = z.object({
  subject: z.string(),
  preview: z.string(),
  greeting: z.string(),
  body: z.string(),
  call_to_action: z.string(),
  sign_off: z.string(),
});

export const consistencySchema = z.object({
  versions: z.array(
    z.object({
      platform: z.enum(PLATFORMS),
      keeps_core_message: z.boolean(),
      key_points_covered: z.array(z.number()),
      changed_facts: z.array(z.string()),
    }),
  ),
});

export const OUTPUT = { twitter: twitterSchema, linkedin: linkedinSchema, newsletter: newsletterSchema };

export const summarizeRequestSchema = z.object({ article, model: modelHint });
export const writeRequestSchema = z.object({
  platform: z.enum(PLATFORMS),
  article,
  summary: summarySchema,
  tone: z.enum(TONES).default("professional"),
  creativity: z.enum(Object.keys(CREATIVITY)).default("balanced"),
  model: modelHint,
});
export const checkRequestSchema = z.object({
  summary: summarySchema,
  versions: z.object({ twitter: twitterSchema, linkedin: linkedinSchema, newsletter: newsletterSchema }),
  model: modelHint,
});

export const jsonSchemas = {
  summary: z.toJSONSchema(summarySchema),
  twitter: z.toJSONSchema(twitterSchema),
  linkedin: z.toJSONSchema(linkedinSchema),
  newsletter: z.toJSONSchema(newsletterSchema),
  consistency: z.toJSONSchema(consistencySchema),
};
