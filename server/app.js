import express from "express";
import { ModelError } from "./gemini.js";
import { checkConsistency, summarize, writeVersion } from "./pipeline.js";
import { createDefaultGenerator } from "./providers.js";
import { rateLimit } from "./rate-limit.js";
import { checkRequestSchema, summarizeRequestSchema, writeRequestSchema } from "./schemas.js";

export { rateLimit };

export function createApp({ generate = createDefaultGenerator(), limiter = rateLimit(), writeLimiter = rateLimit({ max: 60 }) } = {}) {
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", true);
  app.use(express.json({ limit: "200kb" }));

  // Shows which providers have a key (never the key itself), to explain which model answered.
  app.get("/api/health", (_req, res) => res.json({ ok: true, gemini: Boolean(process.env.GEMINI_API_KEY), groq: Boolean(process.env.GROQ_API_KEY) }));

  /** Validate the body, run the handler, and turn errors into clear JSON messages. */
  const route = (schema, handler) => async (req, res) => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      const first = parsed.error.issues[0];
      return res.status(400).json({ error: first.message, field: first.path.join(".") });
    }
    try {
      res.json(await handler(parsed.data));
    } catch (err) {
      if (err instanceof ModelError) return res.status(err.status).json({ error: err.message });
      console.error(err);
      res.status(500).json({ error: "Something went wrong on the server. Try again." });
    }
  };

  // The chain runs as short requests: summarise, then write three versions in parallel, then check them.
  app.post(
    "/api/summarize",
    limiter,
    route(summarizeRequestSchema, async ({ article, model }) => ({
      summary: await summarize(article, generate, { prefer: model }),
      model: generate.modelName?.() ?? "",
      fallback: generate.fallbackReason?.() ?? "",
    })),
  );
  app.post("/api/write", writeLimiter, route(writeRequestSchema, (body) => writeVersion(body.platform, body, generate, { prefer: body.model })));
  app.post("/api/check", writeLimiter, route(checkRequestSchema, (body) => checkConsistency(body, generate, { prefer: body.model })));

  app.use((err, _req, res, _next) => {
    if (err.type === "entity.too.large") return res.status(413).json({ error: "The request is too large." });
    if (err.type === "entity.parse.failed") return res.status(400).json({ error: "The request body is not valid JSON." });
    console.error(err);
    res.status(500).json({ error: "Something went wrong on the server." });
  });

  return app;
}
