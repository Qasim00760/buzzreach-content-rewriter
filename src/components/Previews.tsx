import { useState, type ReactNode } from "react";
import { charCount, linkedinText, newsletterText, threadPosts, twitterText } from "../lib/format";
import type { Consistency, LinkedIn, Newsletter, Platform, Twitter, WriteResult } from "../types";

const NAMES: Record<Platform, string> = { twitter: "X thread", linkedin: "LinkedIn post", newsletter: "Email newsletter" };

function useCopy() {
  const [copied, setCopied] = useState<string | null>(null);
  const copy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(key);
      setTimeout(() => setCopied((c) => (c === key ? null : c)), 1600);
    } catch {
      setCopied("blocked");
    }
  };
  return { copied, copy };
}

/** Coverage dots: one per key point, filled when this version covers it. */
function Coverage({ check, total }: { check?: Consistency["versions"][number]; total: number }) {
  if (!check) return <span className="cov pending">Checking message...</span>;
  const covered = new Set(check.key_points_covered);
  return (
    <span className={`cov ${check.keeps_core_message ? "ok" : "warn"}`} title="Key points covered">
      <span className="cov-dots" aria-hidden="true">
        {Array.from({ length: total }, (_, i) => (
          <i key={i} className={covered.has(i + 1) ? "on" : ""}>
            {i + 1}
          </i>
        ))}
      </span>
      {check.keeps_core_message ? "Same message" : "Message drifted"}, {covered.size} of {total} points
    </span>
  );
}

function Card({
  platform,
  result,
  check,
  total,
  busy,
  onRetry,
  copyText,
  children,
  tone,
}: {
  platform: Platform;
  result: WriteResult;
  check?: Consistency["versions"][number];
  total: number;
  busy: boolean;
  onRetry: () => void;
  copyText: string;
  children: ReactNode;
  tone: string;
}) {
  const { copied, copy } = useCopy();
  return (
    <section className={`card card-${platform} ${busy ? "is-busy" : ""}`} aria-label={NAMES[platform]}>
      <header className="card-head">
        <h3>{NAMES[platform]}</h3>
        <Coverage check={check} total={total} />
      </header>
      <div className="card-body">{children}</div>
      {(result.checks.issues.length > 0 || (check && check.changed_facts.length > 0)) && (
        <ul className="issues">
          {result.checks.issues.map((i) => (
            <li key={i}>{i}</li>
          ))}
          {check?.changed_facts.map((f) => (
            <li key={f}>Check this line, it may not match the article: "{f}"</li>
          ))}
        </ul>
      )}
      <footer className="card-foot">
        <button className="btn-solid" onClick={() => copy("all", copyText)}>
          {copied === "all" ? "Copied" : "Copy"}
        </button>
        <button className="btn-line" onClick={onRetry} disabled={busy}>
          {busy ? "Rewriting..." : `Try again (${tone})`}
        </button>
        {copied === "blocked" && <span className="small muted">Copy was blocked by the browser.</span>}
      </footer>
    </section>
  );
}

export function ThreadPreview(props: { result: WriteResult<"twitter">; check?: Consistency["versions"][number]; total: number; busy: boolean; onRetry: () => void; tone: string }) {
  const t = props.result.version as Twitter;
  const posts = threadPosts(t);
  const { copied, copy } = useCopy();
  return (
    <Card platform="twitter" copyText={twitterText(t)} {...props}>
      <ol className="thread">
        {posts.map((p, i) => {
          const n = charCount(p);
          return (
            <li key={i} className="post">
              <span className="avatar" aria-hidden="true">
                B
              </span>
              <div className="post-main">
                <p className="post-meta">
                  <strong>Your brand</strong> <span className="muted">@yourbrand</span>
                </p>
                <p className="post-text">{p}</p>
                <div className="post-tools">
                  <span className={`count ${n > 280 ? "over" : n > 250 ? "near" : ""}`}>{n} / 280</span>
                  <button className="mini" onClick={() => copy(`p${i}`, p)}>
                    {copied === `p${i}` ? "Copied" : "Copy post"}
                  </button>
                </div>
              </div>
            </li>
          );
        })}
      </ol>
    </Card>
  );
}

export function LinkedInPreview(props: { result: WriteResult<"linkedin">; check?: Consistency["versions"][number]; total: number; busy: boolean; onRetry: () => void; tone: string }) {
  const l = props.result.version as LinkedIn;
  return (
    <Card platform="linkedin" copyText={linkedinText(l)} {...props}>
      <div className="li">
        <div className="li-head">
          <span className="avatar square" aria-hidden="true">
            B
          </span>
          <div>
            <p className="li-name">Your company page</p>
            <p className="muted small">Marketing agency · Now</p>
          </div>
        </div>
        {l.text.split(/\n{2,}/).map((para, i) => (
          <p key={i} className="li-para">
            {para}
          </p>
        ))}
        <p className="li-tags">{l.hashtags.join(" ")}</p>
        <p className="muted small">{props.result.checks.stats.words} words</p>
      </div>
    </Card>
  );
}

export function NewsletterPreview(props: { result: WriteResult<"newsletter">; check?: Consistency["versions"][number]; total: number; busy: boolean; onRetry: () => void; tone: string }) {
  const n = props.result.version as Newsletter;
  return (
    <Card platform="newsletter" copyText={newsletterText(n)} {...props}>
      <div className="mail">
        <dl className="mail-head">
          <div>
            <dt>From</dt>
            <dd>Your brand</dd>
          </div>
          <div>
            <dt>Subject</dt>
            <dd className="mail-subject">{n.subject}</dd>
          </div>
          <div>
            <dt>Preview</dt>
            <dd className="muted">{n.preview}</dd>
          </div>
        </dl>
        <div className="mail-body">
          <p>{n.greeting}</p>
          {n.body.split(/\n{2,}/).map((para, i) => (
            <p key={i}>{para}</p>
          ))}
          <p className="mail-cta">{n.call_to_action}</p>
          <p>{n.sign_off}</p>
        </div>
        <p className="muted small">{props.result.checks.stats.words} words in the body</p>
      </div>
    </Card>
  );
}
