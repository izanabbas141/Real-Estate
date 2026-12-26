import { handle } from "@/server/http";
import { dashboard } from "@/server/services/actions";
export const GET = (req: Request) => handle(req, async ({ user }) => (user ? { user: { name: user.name, email: user.email, role: user.role }, favorites: (await dashboard(user)).favorites } : { user: null, favorites: [] }));
