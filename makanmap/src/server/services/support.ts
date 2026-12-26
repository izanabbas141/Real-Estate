import { q } from "../db";
export interface Article { slug: string; title: string; category: string; body: string }
const STOP = new Set("the a an is to how do does i my of in on for and or can what ka ki ke ko kaise mein karo karna hai kya".split(" "));
/** Keyword retrieval over the published articles, weighted to title and keywords. */
export async function searchHelp(text: string, n = 3): Promise<Article[]> {
  const words = [...new Set(text.toLowerCase().match(/[\p{L}\d]+/gu) ?? [])].filter((w) => w.length > 1 && !STOP.has(w)).map((w) => (w.length > 4 ? w.replace(/(ing|ies|s)$/, "") : w)).slice(0, 12);
  if (!words.length) return [];
  const rows = await q<Article & { keywords: string }>("SELECT slug,title,category,body,keywords FROM help_articles");
  return rows.map((r) => ({ r, s: words.reduce((a, w) => a + (r.title.toLowerCase().includes(w) ? 3 : 0) + (r.keywords.toLowerCase().includes(w) ? 3 : 0) + (r.body.toLowerCase().includes(w) ? 1 : 0), 0) })).filter((x) => x.s >= 3).sort((a, b) => b.s - a.s).slice(0, n).map(({ r: { slug, title, category, body } }) => ({ slug, title, category, body }));
}
export const allHelp = () => q<Article>("SELECT slug,title,category,body FROM help_articles ORDER BY category,title");
export async function findAgents(city?: string, name?: string) {
  return q<{ id: string; name: string; agency: string | null; city: string; bio: string | null; whatsapp: string | null; verification_scope: string | null; is_fixture: boolean; listings: number }>(
    "SELECT a.id,a.name,a.agency,a.city,a.bio,a.whatsapp,a.verification_scope,a.is_fixture,(SELECT count(*)::int FROM listings l WHERE l.agent_id=a.id AND l.status='active') listings FROM agents a WHERE ($1::text IS NULL OR lower(a.city)=lower($1)) AND ($2::text IS NULL OR a.name ILIKE '%'||$2||'%' OR a.agency ILIKE '%'||$2||'%') ORDER BY a.name LIMIT 24", [city || null, name || null]);
}
