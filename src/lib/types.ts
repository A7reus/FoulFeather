export type Division = 'men' | 'women';
export const DIVISIONS: Record<Division, string> = { men: "Men's doubles", women: "Women's doubles" };

export interface Settings {
  dates: string; venue: string; deadline: string | null;
  registration_open: boolean; certificates_open: boolean;
  fee: number; bkash: string; nagad: string; contact: string; event_url: string;
}
export interface Team { id: string; division: Division; name: string; player1: string; player2: string; batch1: string; batch2: string }
export type Side = 'a' | 'b';
export interface Match {
  id: string; division: Division; stage: 'group' | 'knockout';
  group_label: string | null; round: number; slot: number;
  team_a: string | null; team_b: string | null;
  a_src: string | null; b_src: string | null;
  next_match_id: string | null; next_side: Side | null;
  scores: [number, number][]; status: 'scheduled' | 'live' | 'done';
  winner: string | null; scheduled_at: string | null; court: string;
}
export type Category = 'announcement' | 'schedule' | 'results';
export interface Post {
  id: string; slug: string; title: string; excerpt: string; body: string;
  category: Category; pinned: boolean; published: boolean; published_at: string;
}
export interface Photo { id: string; path: string; caption: string; width: number; height: number; created_at: string }
