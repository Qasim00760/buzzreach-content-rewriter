export type Platform = "twitter" | "linkedin" | "newsletter";
export type Tone = "professional" | "friendly" | "witty" | "bold";
export type Creativity = "focused" | "balanced" | "creative";

export interface Summary {
  title: string;
  core_message: string;
  key_points: string[];
  facts: string[];
  audience: string;
  call_to_action: string;
}

export interface Twitter { posts: string[] }
export interface LinkedIn { text: string; hashtags: string[] }
export interface Newsletter { subject: string; preview: string; greeting: string; body: string; call_to_action: string; sign_off: string }

export interface VersionMap { twitter: Twitter; linkedin: LinkedIn; newsletter: Newsletter }

export interface WriteResult<P extends Platform = Platform> {
  platform: P;
  version: VersionMap[P];
  checks: { stats: Record<string, number>; issues: string[] };
  meta: { model: string; tone: Tone; creativity: Creativity; temperature: number; ms: number };
}

export interface Consistency {
  versions: { platform: Platform; keeps_core_message: boolean; key_points_covered: number[]; changed_facts: string[] }[];
  total_key_points: number;
}
