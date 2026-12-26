import type { Metadata } from "next";
import { ClearButton, Thread } from "@/components/chat";
import { SetContext } from "@/components/ui";
export const metadata: Metadata = { title: "MakanMap AI" };
export default function Page() { return <div className="flex h-[calc(100dvh-4.6rem)] flex-col"><SetContext ctx={{ page: "assistant", path: "/assistant" }} /><div className="mx-auto flex w-full max-w-3xl items-center justify-between px-5 pt-5"><h1 className="text-4xl">MakanMap AI</h1><ClearButton /></div><div className="min-h-0 flex-1"><Thread full /></div></div>; }
