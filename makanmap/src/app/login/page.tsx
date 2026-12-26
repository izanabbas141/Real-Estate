import type { Metadata } from "next";
import Image from "next/image";
import { redirect } from "next/navigation";
import { Login } from "@/components/login";
import { currentUser } from "@/server/http";
export const metadata: Metadata = { title: "Sign in", robots: { index: false } };
export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const n = (await searchParams).next ?? "", next = /^\/(?![\/\\])[^\\\s]*$/.test(n) && !n.startsWith("/login") ? n : "/dashboard";
  if (await currentUser()) redirect(next);
  return <div className="grid min-h-[calc(100dvh-4.6rem)] lg:grid-cols-2"><div className="grid place-items-center px-6 py-16"><Login next={next} /></div><div className="relative max-lg:hidden"><Image src="/images/interior-living.jpg" alt="" fill sizes="50vw" className="object-cover" /></div></div>;
}
