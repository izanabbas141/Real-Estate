import type { Metadata } from "next";
import { Wishlist } from "@/components/lists";
import { SetContext } from "@/components/ui";
export const metadata: Metadata = { title: "Wishlist", robots: { index: false } };
export default function Page() { return <div className="wrap pb-28 pt-12"><SetContext ctx={{ page: "wishlist", path: "/wishlist" }} /><h1 className="h-page mb-8">Wishlist</h1><Wishlist /></div>; }
