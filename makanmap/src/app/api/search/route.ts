import { handle } from "@/server/http";
import { parseFilters } from "@/lib/filters";
import { searchListings } from "@/server/services/listings";
export const GET = (req: Request) => handle(req, () => searchListings(parseFilters(Object.fromEntries(new URL(req.url).searchParams))), ["search", 240]);
