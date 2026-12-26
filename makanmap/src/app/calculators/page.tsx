import type { Metadata } from "next";
import { Calculators } from "@/components/calculators";
import { SetContext } from "@/components/ui";
export const metadata: Metadata = { title: "Property calculators" };
export default function Page() { return <div className="wrap pb-28 pt-12"><SetContext ctx={{ page: "calculators", path: "/calculators" }} /><h1 className="h-page">Property calculators</h1><Calculators /></div>; }
