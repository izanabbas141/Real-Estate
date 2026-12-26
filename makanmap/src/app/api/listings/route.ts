import { handle } from "@/server/http";
import { getListings } from "@/server/services/listings";
export const GET = (req: Request) => handle(req, () => getListings((new URL(req.url).searchParams.get("ids") ?? "").split(",").map(Number).filter((n) => Number.isInteger(n) && n > 0).slice(0, 50)));
