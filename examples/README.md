# Examples

`samples.json` has two short articles written for testing the app: a small business case study and a workplace advice piece. The people and the bakery in them are fictional.

## Example result

[results/bakery.md](results/bakery.md) is the bakery article turned into all three versions by the live app on 1 December 2026, with the raw output in `results/bakery.json`. Gemini was not used for this run and the Groq backup (`openai/gpt-oss-120b`) answered.

| Version | Tone | Length | Key points covered | Rule check issues |
|---|---|---|---|---|
| X thread | Bold | 5 posts, longest 157 characters | 4 of 4 | None |
| LinkedIn post | Professional | 151 words | 4 of 4 | None |
| Newsletter | Friendly | 173 words | 4 of 4 | None |

## Manual review

I checked every version against the article.

- All numbers (18 to 8 percent, 340 customers, 40 percent, 9 pm, 11 pm, 4 pm) and names match the article. No new facts were added.
- The thread says waste "fell dramatically" in post 4 instead of repeating the figures, which post 1 already gives.
- The tones differ as asked: the thread is short and direct, the LinkedIn post ends with a question for comments, and the newsletter is written to one reader.
- The model wrote non-breaking hyphens (U+2011) in words such as "one-week". They looked fine on screen but pasted badly, so the server now replaces them with plain hyphens.
