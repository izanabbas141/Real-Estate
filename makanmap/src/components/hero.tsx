"use client";
import { Pause, Play } from "lucide-react";
import Image from "next/image";
import { useEffect, useState } from "react";
import { HeroSearch } from "./search";
const S = [["/images/hero-villa.jpg", "Two-storey modern house with a lit pool terrace at dusk"], ["/images/hero-court.jpg", "Low modern house with a colonnaded veranda"], ["/images/hero-tower.jpg", "Apartment tower with lit balconies at dusk"]] as const;
export function Hero() {
  const [i, setI] = useState(0), [play, setPlay] = useState(true);
  useEffect(() => { if (!play || matchMedia("(prefers-reduced-motion: reduce)").matches) return; const t = setInterval(() => { if (!document.hidden) setI((x) => (x + 1) % S.length); }, 7000); return () => clearInterval(t); }, [play]);
  return <section className="relative flex min-h-[max(100svh,46rem)] flex-col justify-end overflow-hidden bg-obsidian text-white" aria-label="Introduction">
    {S.map(([src, alt], n) => <div key={src} aria-hidden={n !== i} className={`absolute inset-0 transition-opacity duration-[1300ms] ${n === i ? "opacity-100" : "opacity-0"}`}><Image src={src} alt={n === i ? alt : ""} fill priority={n === 0} sizes="100vw" className="object-cover object-[35%_60%]" style={{ animation: "zoom 14s ease-out infinite alternate", animationPlayState: play ? "running" : "paused" }} /></div>)}
    <div className="absolute inset-0 bg-gradient-to-t from-obsidian/85 via-obsidian/35 to-obsidian/45" />
    <div className="wrap relative pb-8 pt-32"><h1 className="h-hero">Exceptional Homes.<br /><em>Extraordinary Living.</em></h1><p className="mt-6 max-w-xl text-lg text-white/90">Discover remarkable properties and investment opportunities across Pakistan&rsquo;s most desirable destinations.</p>
      <div className="mt-10"><HeroSearch /></div>
      <div className="mt-5 flex items-center justify-between text-sm"><div className="flex items-center gap-1"><button onClick={() => setPlay(!play)} aria-label={play ? "Pause slideshow" : "Play slideshow"} className="grid size-10 place-items-center">{play ? <Pause size={16} /> : <Play size={16} />}</button>{S.map((s, n) => <button key={s[0]} aria-label={`Show image ${n + 1}`} aria-current={n === i} onClick={() => { setI(n); setPlay(false); }} className="grid h-10 w-11 place-items-center"><span className={`h-px w-full ${n === i ? "bg-gold" : "bg-white/45"}`} /></button>)}</div><p className="text-white/80 sm:mr-auto sm:pl-6">Illustrative architecture render</p></div></div></section>;
}
