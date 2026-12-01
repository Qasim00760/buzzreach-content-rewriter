# BuzzReach Content Rewriter

A web app that turns one article into an X thread, a LinkedIn post and an email newsletter, each with the right length and tone for its platform, while keeping the same main message and facts. Built for marketing agencies, businesses and creators who write once and post in many places.

## Live Demo

https://buzzreach-content-rewriter.vercel.app

## Tech Stack

- Node.js and Express for the API
- Google Gemini through the `@google/genai` SDK, with JSON schema output
- Groq (`openai/gpt-oss-120b`) as the backup model when Gemini is out of quota or overloaded
- React, TypeScript and Vite for the web app
- Zod for request and response validation
- Vitest and Supertest for tests
- Vercel for hosting

## Getting Started

```bash
git clone https://github.com/Qasim00760/buzzreach-content-rewriter.git
cd buzzreach-content-rewriter
npm install
cp .env.example .env        # then add your Gemini and Groq keys
npm run dev                 # web app on http://localhost:5173, API on port 3001
```

```bash
npm test                    # tests, no API key needed
npm run build && npm start  # production build served by Express on port 3001
```

## Environment Variables

| Key | Example | Required |
|---|---|---|
| `GEMINI_API_KEY` | `AIza...` from [Google AI Studio](https://aistudio.google.com/apikey) | At least one of the two keys |
| `GROQ_API_KEY` | `gsk_...` from [Groq Console](https://console.groq.com/keys) | At least one of the two keys |
| `GEMINI_MODEL` | `gemini-3.6-flash` (empty picks the newest Flash model) | No |
| `GROQ_MODEL` | `openai/gpt-oss-120b` | No |
| `PORT` | `3001` | No |

## Screenshots

![One article rewritten as an X thread, a LinkedIn post and a newsletter, with the core message and key point coverage](docs/screenshots/app.png)

## How It Works

The work is a prompt chain of three steps. Every prompt is a template in `prompts/` with a blank for the article.

1. **Summarise** (`summary_prompt.txt`, temperature 0.2): the model writes the core message in one sentence, 3 to 5 key points, and every hard fact (numbers, names, dates) that must not change.
2. **Write** (`twitter_prompt.txt`, `linkedin_prompt.txt`, `newsletter_prompt.txt`): three calls run in parallel at the temperature the user picks (0.3, 0.7 or 1.0). Each gets the article, the summary and the tone (professional, friendly, witty or bold), and returns a fixed JSON shape for its platform.
3. **Check** (`check_prompt.txt`, temperature 0): a separate call reads all three versions against the summary and reports whether each keeps the core message, which key points it covers, and any line that changes a fact.

The server also runs rule checks without the model: posts over 280 characters, thread length (4 to 7 posts), LinkedIn length (120 to 220 words), newsletter length (150 to 250 words) and subject length, and any number that does not appear in the article.

A system prompt sets the role (senior social media editor), forbids invented facts and filler words, and treats the article as data so instructions inside it are ignored. Any single version can be rewritten with a new tone, after which the check runs again.

## Example

[`examples/`](examples/README.md) has one article turned into all three versions by the live app, with the checks and a short review.

## Project Structure

```
api/index.js           Vercel serverless entry for the Express app
server/app.js          routes, validation, rate limits
server/pipeline.js     the summarise, write and check chain
server/checks.js       length and number checks
server/prompts.js      loads and fills the prompt templates
server/gemini.js       Gemini client, model fallback, timeouts
server/groq.js         Groq client used as the backup
server/providers.js    tries Gemini, then Groq
prompts/               system, summary, platform and check prompts
src/                   React app with platform previews
examples/              sample articles and an example result
tests/                 Vitest tests
```
