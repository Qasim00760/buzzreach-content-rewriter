import { useEffect, useRef, useState } from "react";
import samples from "../examples/samples.json";
import { LinkedInPreview, NewsletterPreview, ThreadPreview } from "./components/Previews";
import type { Consistency, Creativity, Platform, Summary, Tone, VersionMap, WriteResult } from "./types";

const TONES: { id: Tone; label: string }[] = [
  { id: "professional", label: "Professional" },
  { id: "friendly", label: "Friendly" },
  { id: "witty", label: "Witty" },
  { id: "bold", label: "Bold" },
];
const CREATIVITY: { id: Creativity; label: string; hint: string }[] = [
  { id: "focused", label: "Close to the article", hint: "temperature 0.3" },
  { id: "balanced", label: "Balanced", hint: "temperature 0.7" },
  { id: "creative", label: "More creative", hint: "temperature 1.0" },
];
const PLATFORMS: Platform[] = ["twitter", "linkedin", "newsletter"];
const DRAFT_KEY = "buzzreach-article";

type Results = { [P in Platform]?: WriteResult<P> };

async function post<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({ error: res.status === 504 ? "The server took too long. Try again." : "The server sent an unexpected answer." }));
  if (!res.ok) throw new Error(data.error);
  return data as T;
}

export default function App() {
  const [article, setArticle] = useState(() => {
    try {
      return localStorage.getItem(DRAFT_KEY) ?? "";
    } catch {
      return "";
    }
  });
  const [tone, setTone] = useState<Tone>("professional");
  const [creativity, setCreativity] = useState<Creativity>("balanced");
  const [summary, setSummary] = useState<Summary | null>(null);
  const [results, setResults] = useState<Results>({});
  const [consistency, setConsistency] = useState<Consistency | null>(null);
  const [stage, setStage] = useState<string | null>(null);
  const [busyPlatform, setBusyPlatform] = useState<Platform | null>(null);
  const [error, setError] = useState<string | null>(null);
  const modelRef = useRef("");
  const outRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      localStorage.setItem(DRAFT_KEY, article);
    } catch {
      /* drafts are a convenience only */
    }
  }, [article]);

  const runCheck = async (s: Summary, r: Results) => {
    if (!r.twitter || !r.linkedin || !r.newsletter) return;
    setConsistency(null);
    const versions: VersionMap = { twitter: r.twitter.version, linkedin: r.linkedin.version, newsletter: r.newsletter.version };
    try {
      setConsistency(await post<Consistency>("/api/check", { summary: s, versions, model: modelRef.current || undefined }));
    } catch {
      /* the check is a helper; the versions are still usable without it */
    }
  };

  async function rewriteAll() {
    setError(null);
    setStage("Reading the article");
    setResults({});
    setConsistency(null);
    try {
      const a = await post<{ summary: Summary; model: string }>("/api/summarize", { article, model: modelRef.current || undefined });
      modelRef.current = a.model;
      setSummary(a.summary);
      setStage("Writing the thread, the LinkedIn post and the newsletter");
      requestAnimationFrame(() => outRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
      const written = await Promise.all(
        PLATFORMS.map((platform) =>
          post<WriteResult>("/api/write", { platform, article, summary: a.summary, tone, creativity, model: modelRef.current || undefined }),
        ),
      );
      const next: Results = {};
      for (const w of written) (next as Record<Platform, WriteResult>)[w.platform] = w;
      setResults(next);
      setStage(null);
      runCheck(a.summary, next);
    } catch (err) {
      setError((err as Error).message || "Could not reach the server.");
      setStage(null);
    }
  }

  async function retry(platform: Platform) {
    if (!summary) return;
    setBusyPlatform(platform);
    setError(null);
    try {
      const w = await post<WriteResult>("/api/write", { platform, article, summary, tone, creativity, model: modelRef.current || undefined });
      const next = { ...results, [platform]: w } as Results;
      setResults(next);
      runCheck(summary, next);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusyPlatform(null);
    }
  }

  const check = (p: Platform) => consistency?.versions.find((v) => v.platform === p);
  const total = summary?.key_points.length ?? 0;
  const anyResult = PLATFORMS.some((p) => results[p]);
  const words = article.trim() ? article.trim().split(/\s+/).length : 0;
  const model = results.twitter?.meta.model || results.linkedin?.meta.model;

  return (
    <div className="app">
      <header className="top">
        <div className="brand">
          <img src="/favicon.svg" alt="" width={30} height={30} />
          <span>BuzzReach</span>
        </div>
        <p>Write once. Post everywhere, without changing what you said.</p>
      </header>

      <main>
        <section className="source">
          <div className="source-text">
            <div className="label-row">
              <label htmlFor="article">Your article</label>
              <span className="muted small">{words} words</span>
            </div>
            <textarea
              id="article"
              value={article}
              onChange={(e) => setArticle(e.target.value)}
              placeholder="Paste a blog post, article or long update here. The title and full text work best."
            />
            <div className="samples">
              <span className="muted small">No article to hand? Try</span>
              {samples.map((s) => (
                <button key={s.id} className="chip" onClick={() => setArticle(s.article)}>
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          <aside className="controls">
            <fieldset>
              <legend>Tone</legend>
              <div className="tones" role="radiogroup">
                {TONES.map((t) => (
                  <button key={t.id} role="radio" aria-checked={tone === t.id} className="tone" onClick={() => setTone(t.id)}>
                    {t.label}
                  </button>
                ))}
              </div>
            </fieldset>
            <fieldset>
              <legend>Wording</legend>
              <div className="creativity" role="radiogroup">
                {CREATIVITY.map((c) => (
                  <button key={c.id} role="radio" aria-checked={creativity === c.id} onClick={() => setCreativity(c.id)}>
                    <span>{c.label}</span>
                    <span className="muted small">{c.hint}</span>
                  </button>
                ))}
              </div>
            </fieldset>
            <button className="go" onClick={rewriteAll} disabled={stage !== null || words < 50}>
              {stage ? "Working..." : anyResult ? "Rewrite all three again" : "Rewrite for all platforms"}
            </button>
            {words > 0 && words < 50 && <p className="small muted">Paste at least 50 words.</p>}
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
          </aside>
        </section>

        <div ref={outRef} />

        {stage && (
          <div className="progress" aria-live="polite">
            <span className="pulse" aria-hidden="true" />
            {stage}...
          </div>
        )}

        {summary && (
          <section className="core" aria-label="Core message">
            <p className="core-label">The message every version keeps</p>
            <p className="core-msg">{summary.core_message}</p>
            <ol className="points">
              {summary.key_points.map((k, i) => (
                <li key={i}>
                  <span className="num">{i + 1}</span>
                  {k}
                </li>
              ))}
            </ol>
            {summary.facts.length > 0 && (
              <div className="facts">
                <span className="facts-label">Facts kept exactly</span>
                <ul>
                  {summary.facts.map((f) => (
                    <li key={f}>{f}</li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        )}

        {anyResult && (
          <section className="outputs">
            {results.twitter && (
              <ThreadPreview result={results.twitter} check={check("twitter")} total={total} busy={busyPlatform === "twitter"} onRetry={() => retry("twitter")} tone={tone} />
            )}
            {results.linkedin && (
              <LinkedInPreview result={results.linkedin} check={check("linkedin")} total={total} busy={busyPlatform === "linkedin"} onRetry={() => retry("linkedin")} tone={tone} />
            )}
            {results.newsletter && (
              <NewsletterPreview
                result={results.newsletter}
                check={check("newsletter")}
                total={total}
                busy={busyPlatform === "newsletter"}
                onRetry={() => retry("newsletter")}
                tone={tone}
              />
            )}
          </section>
        )}

        {anyResult && (
          <p className="foot muted small">
            Written by {model || "the model"}. Change the tone above and press Try again on any card to rewrite just that one. Read each version
            before posting.
          </p>
        )}
      </main>
    </div>
  );
}
