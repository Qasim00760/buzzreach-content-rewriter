/** Rule based checks on each version: length limits and facts the article never stated. */

export const LIMITS = {
  tweetChars: 280,
  threadPosts: [4, 7],
  linkedinWords: [120, 220],
  newsletterWords: [150, 250],
  subjectChars: 60,
};

export const words = (s) => s.split(/\s+/).filter(Boolean).length;
// X counts characters as code points, so emoji count once.
export const chars = (s) => [...s].length;

/** Numbers in the output that the article never used. Years are allowed only if the article has them. */
export function newNumbers(text, article) {
  const grab = (s) => new Set((s.match(/\d[\d,.]*%?/g) ?? []).map((n) => n.replace(/[,.]+$/, "").replace(/,/g, "")));
  const known = grab(article);
  const withoutPostNumbers = text.replace(/\b\d+\s*\/\s*\d+\b/g, " ");
  return [...grab(withoutPostNumbers)].filter((n) => !known.has(n) && !known.has(n.replace("%", "")));
}

export function versionText(platform, v) {
  if (platform === "twitter") return v.posts.join("\n");
  if (platform === "linkedin") return `${v.text}\n${v.hashtags.join(" ")}`;
  return [v.subject, v.preview, v.greeting, v.body, v.call_to_action, v.sign_off].join("\n");
}

export function checkVersion(platform, v, article) {
  const issues = [];
  const stats = {};
  if (platform === "twitter") {
    stats.posts = v.posts.length;
    stats.longest = Math.max(0, ...v.posts.map(chars));
    const [min, max] = LIMITS.threadPosts;
    if (v.posts.length < min || v.posts.length > max) issues.push(`The thread has ${v.posts.length} posts; aim for ${min} to ${max}.`);
    v.posts.forEach((p, i) => {
      if (chars(p) > LIMITS.tweetChars) issues.push(`Post ${i + 1} is ${chars(p)} characters, over the ${LIMITS.tweetChars} limit.`);
    });
  } else if (platform === "linkedin") {
    stats.words = words(v.text);
    const [min, max] = LIMITS.linkedinWords;
    if (stats.words < min || stats.words > max) issues.push(`The post is ${stats.words} words; aim for ${min} to ${max}.`);
  } else {
    stats.words = words(v.body);
    const [min, max] = LIMITS.newsletterWords;
    if (stats.words < min || stats.words > max) issues.push(`The body is ${stats.words} words; aim for ${min} to ${max}.`);
    if (chars(v.subject) > LIMITS.subjectChars) issues.push(`The subject is ${chars(v.subject)} characters; keep it under ${LIMITS.subjectChars}.`);
  }
  const extra = newNumbers(versionText(platform, v), article);
  if (extra.length) issues.push(`Numbers not in the article: ${extra.join(", ")}. Check them before posting.`);
  return { stats, issues };
}
