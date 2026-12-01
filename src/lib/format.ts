import type { LinkedIn, Newsletter, Twitter } from "../types";

/** The thread as people post it, with 1/5 style numbering added by the app. */
export const threadPosts = (t: Twitter) => t.posts.map((p, i) => `${p} ${i + 1}/${t.posts.length}`);

export const twitterText = (t: Twitter) => threadPosts(t).join("\n\n");
export const linkedinText = (l: LinkedIn) => `${l.text}\n\n${l.hashtags.join(" ")}`;
export const newsletterText = (n: Newsletter) =>
  [`Subject: ${n.subject}`, `Preview: ${n.preview}`, "", n.greeting, "", n.body, "", n.call_to_action, "", n.sign_off].join("\n");

export const charCount = (s: string) => [...s].length;
