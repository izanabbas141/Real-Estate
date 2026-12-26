import { z } from "zod";
import { AppError } from "@/lib/errors";
import type { Manifest } from "@/lib/types";
import { q } from "../db";
import { day, iso } from "../util";
export const projectFilter = z.object({ city: z.string().max(60).optional(), developer: z.string().max(80).optional(), project_name: z.string().max(80).optional(), minimum_price: z.coerce.number().nonnegative().optional(), maximum_price: z.coerce.number().nonnegative().optional(), project_status: z.enum(["planned", "under_construction", "completed"]).optional(), unit_type: z.string().max(40).optional(), bedrooms: z.coerce.number().int().nonnegative().optional(), possession_status: z.enum(["ready", "under_construction"]).optional(), has_3d_walkthrough: z.coerce.boolean().optional() });
export interface Project { id: string; name: string; developer: string; city: string; area: string; description: string; status: string; possession: string; floors: number | null; amenities: string[]; approvals: string | null; progress_pct: number | null; progress_date: string | null; completion_estimate: string | null; image: string | null; image_illustrative: boolean; is_fixture: boolean; from_price: number | null; has_3d: boolean; updated_at: string }
const SEL = `SELECT p.*, (SELECT min(price_pkr) FROM project_units u WHERE u.project_id=p.id) from_price, EXISTS(SELECT 1 FROM viewer_manifests v WHERE v.project_id=p.id) has_3d FROM projects p`;
const map = (r: Record<string, unknown>) => ({ ...r, progress_date: r.progress_date ? day(r.progress_date) : null, completion_estimate: r.completion_estimate ? day(r.completion_estimate) : null, updated_at: iso(r.updated_at) }) as unknown as Project;
export async function searchProjects(f: z.infer<typeof projectFilter>) {
  const w = ["true"], p: unknown[] = [], add = (s: string, v: unknown) => { p.push(v); w.push(s.replaceAll("?", `$${p.length}`)); };
  if (f.city) add("lower(p.city)=lower(?)", f.city);
  if (f.developer) add("p.developer ILIKE '%'||?||'%'", f.developer);
  if (f.project_name) add("p.name ILIKE '%'||?||'%'", f.project_name);
  if (f.project_status) add("p.status=?", f.project_status);
  if (f.possession_status) add("p.possession=?", f.possession_status);
  const u = ["u.project_id=p.id"], addU = (s: string, v: unknown) => { p.push(v); u.push(s.replace("?", `$${p.length}`)); };
  if (f.minimum_price !== undefined) addU("u.price_pkr>=?", f.minimum_price);
  if (f.maximum_price !== undefined) addU("u.price_pkr<=?", f.maximum_price);
  if (f.unit_type) addU("lower(u.unit_type)=lower(?)", f.unit_type);
  if (f.bedrooms !== undefined) addU("u.bedrooms=?", f.bedrooms);
  if (u.length > 1) w.push(`EXISTS(SELECT 1 FROM project_units u WHERE ${u.join(" AND ")})`);
  if (f.has_3d_walkthrough) w.push("EXISTS(SELECT 1 FROM viewer_manifests v WHERE v.project_id=p.id)");
  return (await q(`${SEL} WHERE ${w.join(" AND ")} ORDER BY p.updated_at DESC LIMIT 24`, p)).map(map);
}
export async function getProject(id: string) {
  const [r] = await q(`${SEL} WHERE p.id=$1`, [id]);
  if (!r) throw new AppError("NOT_FOUND", "That project was not found.");
  const units = await q<{ id: string; label: string; unit_type: string; bedrooms: number; covered_sqft: string; price_pkr: number | null; available: number | null }>("SELECT id,label,unit_type,bedrooms,covered_sqft,price_pkr,available FROM project_units WHERE project_id=$1 ORDER BY bedrooms", [id]);
  const plan = await q<{ label: string; percent: string }>("SELECT label,percent FROM payment_milestones WHERE project_id=$1 ORDER BY position", [id]);
  return { ...map(r), units, plan };
}
export async function getManifest(scope: string): Promise<Manifest | null> {
  const [kind, id] = scope.split(":");
  const r = kind === "listing" && /^\d{1,9}$/.test(id) ? await q<{ manifest: Manifest }>("SELECT manifest FROM viewer_manifests WHERE listing_id=$1", [Number(id)]) : kind === "project" ? await q<{ manifest: Manifest }>("SELECT manifest FROM viewer_manifests WHERE project_id=$1", [id]) : [];
  return r[0]?.manifest ?? null;
}
