import type { AreaUnit } from "./units";
import type { Filters } from "./filters";

export interface Card {
  id: number; title: string; listing_type: "sale" | "rent"; category: string; property_type: string; city: string; area: string; society: string | null;
  price_pkr: number | null; rent_period: string | null; bedrooms: number | null; bathrooms: number | null; plot_value: string | null; plot_unit: AreaUnit | null; marla_sqft: number;
  plot_sqft: string | null; covered_sqft: string | null; furnished: string | null; possession: string | null; condition: string | null; amenities: string[];
  lat: number | null; lng: number | null; location_precision: string; status: string; is_fixture: boolean; listed_at: string; updated_at: string;
  verified: string[]; has_3d: boolean; images: { url: string; alt: string; illustrative: boolean }[]; agent_id: string | null; description: string;
}
export interface SearchResult { items: Card[]; total: number; page: number; pages: number; filters: Filters; href: string; suggestions: { label: string; filters: Filters; total: number }[] }
export interface CalcResult { name: string; formula: string[]; inputs: { label: string; value: string }[]; outputs: { label: string; value: string; strong?: boolean }[]; assumptions: string[]; limitations: string[]; raw: Record<string, number | null> }
export interface CompareResult { items: Card[]; rows: { label: string; values: (string | null)[]; differs: boolean }[]; notes: string[] }
export interface PendingView { id: string; action: string; title: string; lines: { label: string; value: string }[]; expires_at: string; status: string; result?: { ok: boolean; message: string } }

/* 3D viewer */
export interface Room { id: string; name: string; kind: string; x: number; z: number; w: number; d: number }
export interface Floor { id: string; label: string; level: number; floorPlanId: string; rooms: Room[] }
export interface Feature { id: string; label: string; kind: string; x: number; y: number; z: number; w: number; d: number }
export interface Model { id: string; label: string; apartmentTypeId?: string; bedrooms?: number; floors: Floor[]; features: Feature[] }
export type View = "exterior" | "interior" | "floor_plan" | "exploded_view" | "isometric";
export interface Manifest { version: number; illustrative: boolean; note: string; views: View[]; defaultModelId: string; models: Model[] }
export type ViewerAction =
  | { type: "SELECT_FLOOR"; floorId: string }
  | { type: "SELECT_ROOM"; floorId: string; roomId: string }
  | { type: "SELECT_APARTMENT"; apartmentTypeId: string }
  | { type: "CHANGE_VIEW"; view: View }
  | { type: "HIGHLIGHT_FEATURE"; featureId: string }
  | { type: "RESET_CAMERA" }
  | { type: "OPEN_FLOOR_PLAN"; floorPlanId: string };
/** Scope is "listing:101" or "project:<id>". Stale or mismatched envelopes are rejected by the scene. */
export interface ViewerEnvelope { requestId: string; scope: string; modelId: string; version: number; action: ViewerAction }

export interface PageContext {
  page: string; path: string; propertyId?: number; projectId?: string; filters?: Filters;
  viewer?: { scope: string; modelId: string; floorId: string | null; roomId: string | null };
}
export type Block =
  | { kind: "listings"; result: SearchResult }
  | { kind: "property"; card: Card }
  | { kind: "comparison"; result: CompareResult }
  | { kind: "calculation"; result: CalcResult }
  | { kind: "projects"; items: { id: string; name: string; developer: string; city: string; area: string; status: string; from_price: number | null }[] }
  | { kind: "agents"; items: { id: string; name: string; agency: string | null; city: string; verification_scope: string | null }[] }
  | { kind: "articles"; items: { slug: string; title: string }[] }
  | { kind: "viewer"; ok: boolean; message: string }
  | { kind: "confirm"; pending: PendingView }
  | { kind: "error"; code: string; message: string; href?: string };
export type StreamEvent =
  | { type: "start"; conversationId: string; mode: "ai" | "basic"; notice?: string }
  | { type: "text"; text: string }
  | { type: "tool"; name: string; status: "running" | "ok" | "error" }
  | { type: "block"; block: Block }
  | { type: "viewer_action"; envelope: ViewerEnvelope }
  | { type: "done"; messageId: number }
  | { type: "error"; code: string; message: string };
