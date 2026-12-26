"use client";
import { useEffect, useRef, useState, Fragment } from "react";
import { create } from "zustand";
import {
  Heart,
  Menu,
  X,
  Search,
  MapPin,
  House,
  ChevronDown,
  SlidersHorizontal,
  ArrowUpRight,
  ArrowRight,
  ArrowDown,
  Pause,
  Play,
  Sparkles,
  Scale,
  BedDouble,
  Bath,
  Maximize,
  Box,
  CheckCircle2,
  Send,
  Mic,
  Coins,
  Map as MapIcon,
  ChevronLeft,
  ChevronRight,
  Plus,
  UserRound,
  Copy,
} from "lucide-react";
import { cities, types, money, search, units, calcs } from "../lib/core";
import dynamic from "next/dynamic";
import { Swiper, SwiperSlide } from "swiper/react";
import { useForm } from "react-hook-form";
const MapView = dynamic(() => import("./map"), {
    ssr: false,
    loading: () => <p>Loading map…</p>,
  }),
  Viewer = dynamic(() => import("./viewer"), { ssr: false });
type Obj = Record<string, any>;
const useStore = create<any>(() => ({
  data: {
    rows: [],
    projects: [],
    agents: [],
    knowledge: [],
    history: [],
    records: [],
    owned: [],
  },
  path: "",
  id: "",
  f: {},
  compare: [],
  lang: "en",
}));
const set = useStore.setState,
  get = useStore.getState;
function toast(msg: string) {
  set({ msg });
  setTimeout(() => {
    if (get().msg === msg) set({ msg: "" });
  }, 4300);
}
async function api(op: string, b: Obj = {}) {
  try {
    let r = await fetch("/api", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-makan": "1",
        Accept: op === "chat" ? "application/x-ndjson" : "application/json",
      },
      body: JSON.stringify({ ...b, op }),
    });
    if (op === "chat" && r.ok && r.body) {
      let reader = r.body.pipeThrough(new TextDecoderStream()).getReader(),
        buf = "",
        partial = "";
      while (true) {
        let { done, value } = await reader.read();
        if (done) break;
        buf += value;
        let lines = buf.split("\n");
        buf = lines.pop() || "";
        for (let line of lines) {
          let item = JSON.parse(line);
          if (item.result) {
            set({ partial: "" });
            return item;
          }
          partial += item.chunk;
          set({ partial });
        }
      }
      throw Error("Incomplete response");
    }
    let v = await r.json();
    if (!r.ok) throw Error(v.error);
    return v;
  } catch (e: any) {
    toast(e.message || "Request failed");
    return null;
  }
}
async function load() {
  let data = await api("load");
  if (data) set({ data, ready: true });
  else set({ error: true });
}
function route() {
  if (get().command) {
    api("ack", { request: get().command.request, ok: false }).then(load);
  }
  let [, path, id] = location.pathname.split("/"),
    f: any = Object.fromEntries(new URLSearchParams(location.search));
  if (["buy", "rent", "commercial"].includes(path)) {
    if (path === "commercial") f.commercial = "1";
    else f.deal = path === "buy" ? "Buy" : "Rent";
  }
  set({
    path,
    id: id ? decodeURIComponent(id) : "",
    f,
    menu: false,
    modal: null,
    ignore: false,
    command: null,
    chat: path === "ai" ? false : get().chat,
  });
  document.title = (path || "Exceptional Homes") + " | MakanMap Pakistan";
}
function go(to: string) {
  sessionStorage.setItem("scroll" + location.href, String(scrollY));
  if (!/^\/(?!\/)/.test(to) || to.includes("\\")) return;
  history.pushState({}, "", to);
  route();
  window.scrollTo(0, 0);
}
function filter(f: Obj) {
  set({ f });
  if (get().path && ["map", "rent", "buy", "commercial"].includes(get().path))
    history.replaceState({}, "", "/map?" + new URLSearchParams(f));
}
function start(a: Obj) {
  if (!get().data.user) {
    sessionStorage.setItem("resume", JSON.stringify(a));
    go(
      "/login?next=" + encodeURIComponent(location.pathname + location.search),
    );
    set({ chat: false });
    return;
  }
  set({ modal: a });
}
function toggle(id: string) {
  let a = get().compare;
  let compare = a.includes(id)
    ? a.filter((x: string) => x !== id)
    : [...a, id].slice(-4);
  localStorage.setItem("compare", JSON.stringify(compare));
  set({ compare });
}
const src = (p: any) =>
  p.photo
    ? "/api?file=" + p.photo
    : p.image != null
      ? "/" + p.image + ".webp"
      : "";
const nav: Obj = {
  Home: "",
  Buy: "buy",
  Rent: "rent",
  Commercial: "commercial",
  "New Projects": "projects",
  "Explore Cities": "cities",
  About: "about",
};
function Brand() {
  return (
    <a className="brand" href="/">
      <svg
        width="43"
        height="43"
        viewBox="0 0 48 48"
        fill="none"
        stroke="#e1be82"
        strokeWidth="2.2"
      >
        <path d="M3 41V17L16 6 29 17V41M11 41V21L16 17 21 21V41M21 12L30 5 44 17V41H37V21L30 15" />
      </svg>
      MakanMap
    </a>
  );
}
function Header() {
  let { path, menu, data, lang } = useStore(),
    [solid, S] = useState(false);
  useEffect(() => {
    let fn = () => S(scrollY > 45);
    window.addEventListener("scroll", fn);
    return () => window.removeEventListener("scroll", fn);
  }, []);
  return (
    <header className={path || solid || menu ? "solid" : ""}>
      <Brand />
      <nav className={menu ? "open" : ""}>
        {Object.entries(nav).map(([n, p]) => (
          <div key={n}>
            <a className={path === p ? "active" : ""} href={"/" + p}>
              {n}
            </a>
            {["rent", "buy"].includes(p) && (
              <aside>
                <img src="/1.webp" alt="Courtyard illustration" />
                {cities.slice(0, 4).map((c) => (
                  <a key={c} href={"/" + p + "?city=" + c}>
                    {c}
                  </a>
                ))}
              </aside>
            )}
          </div>
        ))}
        <a className="mobile" href="/wishlist">
          Wishlist
        </a>
        <a className="mobile" href="/list">
          List Property
        </a>
        <a className="mobile" href="/calculators">
          Calculators
        </a>
        <button
          className="mobile"
          onClick={() => set({ lang: lang === "en" ? "ur" : "en" })}
        >
          {lang === "en" ? "اردو" : "English"}
        </button>
      </nav>
      <div className="row">
        <a aria-label="Wishlist" href="/wishlist">
          <Heart />
        </a>
        <a href={data.user ? "/dashboard" : "/login"}>
          {data.user ? "Dashboard" : "Sign In"}
        </a>
        <a className="outline desktop" href="/list">
          <Plus size={16} /> List Property
        </a>
        <button
          className="mobile"
          aria-label="Menu"
          onClick={() => set({ menu: !menu })}
        >
          {menu ? <X /> : <Menu />}
        </button>
      </div>
    </header>
  );
}
function Field({ label, options, k, icon, placeholder, type = "text" }: any) {
  let { f } = useStore();
  let props = {
    value: f[k] || "",
    onChange: (e: any) => filter({ ...f, [k]: e.target.value, page: "" }),
    "aria-label": label,
  };
  return (
    <label className="field">
      {icon}
      <span>
        {label}
        {options ? (
          <select {...props}>
            <option value="">{placeholder || "Any"}</option>
            {options.map((v: any) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        ) : (
          <input
            {...props}
            type={type}
            min="0"
            placeholder={placeholder || "Any"}
          />
        )}
      </span>
      {options && <ChevronDown size={15} />}
    </label>
  );
}
function Filters() {
  let { f, path, lang } = useStore(),
    [more, M] = useState(false),
    ur = lang === "ur";
  return (
    <section className="finder" dir={ur ? "rtl" : "ltr"}>
      <div className="tabs">
        {["Buy", "Rent", "Commercial"].map((v, i) => (
          <button
            key={v}
            className={
              (f.commercial ? "Commercial" : f.deal || "Buy") === v ? "on" : ""
            }
            onClick={() =>
              filter({
                ...f,
                deal: v === "Commercial" ? "Buy" : v,
                commercial: i === 2 ? "1" : "",
                type: "",
                page: "",
              })
            }
          >
            {ur ? ["خریدیں", "کرایہ", "تجارتی"][i] : v}
          </button>
        ))}
      </div>
      <div className="fields">
        <Field
          k="city"
          label={ur ? "شہر" : "City"}
          options={cities}
          placeholder={ur ? "شہر منتخب کریں" : "Select city"}
          icon={<MapPin />}
        />
        <Field
          k="area"
          label={ur ? "علاقہ" : "Area or society"}
          placeholder={ur ? "علاقہ" : "Enter location"}
          icon={<MapIcon />}
        />
        <Field
          k="type"
          label={ur ? "قسم" : "Property type"}
          options={f.commercial ? types.slice(5, 8) : types}
          placeholder="All types"
          icon={<House />}
        />
        <Field
          k="max"
          label={ur ? "قیمت" : "Max price"}
          placeholder="Any budget"
          type="number"
          icon={<Coins />}
        />
        <button
          aria-label="Advanced filters"
          className="filterBtn"
          onClick={() => M(!more)}
        >
          <SlidersHorizontal />
        </button>
        <button
          className="btn"
          onClick={() => {
            go(
              "/map?" +
                new URLSearchParams({ ...f, deal: f.deal || "Buy", page: "" }),
            );
            M(false);
          }}
        >
          <Search />
          {ur ? "تلاش" : "Search"}
        </button>
      </div>
      {more && (
        <div className="advanced">
          <div className="between">
            <strong>
              Filters · PKR {f.deal === "Rent" ? "per month" : ""}
            </strong>
            <button aria-label="Close filters" onClick={() => M(false)}>
              <X />
            </button>
          </div>
          <div className="grid three">
            <div className="phoneOnly">
              <Field k="type" label="Type" options={types} />
            </div>
            <div className="phoneOnly">
              <Field k="max" label="Max PKR" type="number" />
            </div>
            {f.commercial && (
              <Field k="deal" label="Transaction" options={["Buy", "Rent"]} />
            )}
            <Field k="min" type="number" label="Min price" />
            <label>
              Max {f.max ? money(+f.max) : "price"}
              <input
                type="range"
                min="0"
                max={f.deal === "Rent" ? 500000 : 100000000}
                value={f.max || 0}
                onChange={(e) =>
                  filter({ ...f, max: e.target.value, page: "" })
                }
              />
            </label>
            {["beds", "baths", "size", "to"].map((k, i) => (
              <Field
                key={k}
                k={k}
                type="number"
                label={["Bedrooms", "Baths", "Min size", "Max size"][i]}
              />
            ))}
            <Field
              k="unit"
              options={Object.keys(units())}
              placeholder="Marla"
              label="Units"
            />
            <Field
              k="marla"
              options={[225, 250, 272.25]}
              placeholder="225"
              label="Sq ft / Marla"
            />
            <Field k="furnished" options={["Yes", "No"]} label="Furnished" />
            <Field
              k="possession"
              options={["Ready", "Planned"]}
              label="Possession"
            />
            {["verified", "model"].map((k) => (
              <label key={k}>
                <input
                  type="checkbox"
                  checked={!!f[k]}
                  onChange={(e) =>
                    filter({ ...f, [k]: e.target.checked ? "1" : "", page: "" })
                  }
                />
                {k === "verified" ? "Evidence reviewed" : "3D model"}
              </label>
            ))}
          </div>
          <button
            className="btn"
            onClick={() => {
              M(false);
              if (!path)
                go(
                  "/map?" +
                    new URLSearchParams({ ...f, deal: f.deal || "Buy" }),
                );
            }}
          >
            Show results
          </button>
        </div>
      )}
    </section>
  );
}
function Hero() {
  let [slide, S] = useState(0),
    [paused, P] = useState(false);
  useEffect(() => {
    if (paused || matchMedia("(prefers-reduced-motion: reduce)").matches)
      return;
    let i = setInterval(() => S((x) => (x + 1) % 3), 10500);
    return () => clearInterval(i);
  }, [paused]);
  return (
    <div className="hero">
      {[0, 4, 1].map((n, i) => (
        <div
          key={n}
          className={"scene " + (i === slide ? "show" : "")}
          style={{
            backgroundImage: "url(/" + n + ".webp)",
            animationPlayState: paused ? "paused" : "running",
          }}
        />
      ))}
      <div className="wrap heroInner">
        <div className="headline">
          <small>
            <i /> Pakistan’s property collection
          </small>
          <h1>
            Exceptional Homes.
            <br />
            <em>Extraordinary Living.</em>
          </h1>
          <p>
            Discover remarkable properties and investment opportunities across
            Pakistan’s most desirable destinations.
          </p>
        </div>
        <Filters />
        <div className="between caption">
          <div className="row">
            {[0, 1, 2].map((i) => (
              <button
                aria-label={"Photo " + (i + 1)}
                key={i}
                onClick={() => S(i)}
                className={i === slide ? "selected" : ""}
              >
                0{i + 1}
              </button>
            ))}
            <button aria-label="Pause or play" onClick={() => P(!paused)}>
              {paused ? <Play size={16} /> : <Pause size={16} />}
            </button>
          </div>
          <a className="desktop" href="#collection">
            <ArrowDown size={15} /> Scroll to explore
          </a>
          <span>
            <MapPin size={15} /> {["Islamabad", "Punjab", "Lahore"][slide]} ·
            Illustration
          </span>
        </div>
      </div>
    </div>
  );
}
function Save({ p }: any) {
  let saved = useStore().data.records.some(
    (r: any) => r.kind === "Save" && r.target === p.id,
  );
  return (
    <button
      aria-label={saved ? "Remove saved" : "Save listing"}
      onClick={() => start({ kind: saved ? "Remove" : "Save", target: p.id })}
    >
      <Heart fill={saved ? "currentColor" : "none"} />
    </button>
  );
}
function Photo({ p }: any) {
  return src(p) ? (
    <img
      loading="lazy"
      alt={p.title + (p.image != null ? " illustration" : "")}
      src={src(p)}
    />
  ) : (
    <div className="blank">No photograph available</div>
  );
}
function Card({ p }: any) {
  let { compare, hover } = useStore(),
    url = "/property/" + p.id;
  return (
    <article
      className={"card " + (hover === p.id ? "hot" : "")}
      id={"p" + p.id}
      onMouseEnter={() => set({ hover: p.id })}
      onMouseLeave={() => set({ hover: "" })}
    >
      <div className="photo">
        <a href={url}>
          <Photo p={p} />
        </a>
        <Save p={p} />
        {p.model && (
          <span>
            <Box size={16} /> 3D
          </span>
        )}
      </div>
      <div className="pad">
        <div className="between">
          <b>
            {money(p.price)}
            {p.deal === "Rent" ? " / mo" : ""}
          </b>
          <button
            aria-label="Compare"
            className={compare.includes(p.id) ? "chosen" : ""}
            onClick={() => toggle(p.id)}
          >
            <Scale />
          </button>
        </div>
        <a href={url}>
          <h3>
            {p.title} <ArrowUpRight size={18} />
          </h3>
        </a>
        {p.area}, {p.city}
        <p className="row">
          <BedDouble />
          {p.beds} <Bath />
          {p.baths} <Maximize />
          {p.sqft} ft²
        </p>
        <div className="meta">
          {p.type} · #{p.id} · {p.date}
          <br />
          {p.verification || "Unverified"}
          {p.image != null ? " · Illustration" : ""}
        </div>
      </div>
    </article>
  );
}
function Cards({ rows, cls = "" }: any) {
  return rows.length ? (
    <div className={"grid " + cls}>
      {rows.map((p: any) => (
        <Card key={p.id} p={p} />
      ))}
    </div>
  ) : (
    <p>No listings found. Try a different area or budget.</p>
  );
}
function Cities() {
  let { rows } = useStore().data;
  return (
    <div className="grid cities">
      {cities.map((c, i) => (
        <a
          key={c}
          href={"/city/" + c}
          style={{
            backgroundImage:
              "linear-gradient(transparent,#071a16c9),url(/" +
              [0, 1, 3, 4, 1, 3, 4][i] +
              ".webp)",
          }}
        >
          <h3>{c}</h3>
          {rows.filter((p: any) => p.city === c).length} properties · Explore ↗
        </a>
      ))}
    </div>
  );
}
function Home() {
  let { rows, projects, agents } = useStore().data,
    signature = rows.filter((x: any) =>
      ["Villa", "Penthouse", "Farmhouse", "House"].includes(x.type),
    ),
    [sw, W] = useState<any>();
  return (
    <>
      <Hero />
      <div className="wrap block" id="collection">
        <small>01 / Curated collection</small>
        <h2>Exceptional Properties.</h2>
        <Cards rows={rows.slice(0, 3)} cls="lead" />
      </div>
      <div className="wrap block">
        <small>02 / Explore cities · illustrations</small>
        <h2>Find Your Place.</h2>
        <Cities />
      </div>
      {!!signature.length && (
        <section className="dark block">
          <div className="wrap">
            <div className="between">
              <h2>The Signature Collection.</h2>
              <div className="row">
                <button aria-label="Previous" onClick={() => sw?.slidePrev()}>
                  <ChevronLeft />
                </button>
                <button aria-label="Next" onClick={() => sw?.slideNext()}>
                  <ChevronRight />
                </button>
              </div>
            </div>
            <Swiper onSwiper={W} spaceBetween={22} slidesPerView={1.18}>
              {signature.map((p: any, i: number) => (
                <SwiperSlide key={p.id}>
                  <a href={"/property/" + p.id}>
                    <Photo p={p} />
                    <h3>
                      0{i + 1} / {p.title}
                    </h3>
                    {p.description}
                  </a>
                </SwiperSlide>
              ))}
            </Swiper>
          </div>
        </section>
      )}
      <div className="wrap block">
        <small>MakanMap AI</small>
        <h2>Smarter Property Discovery.</h2>
        <button
          className="outline"
          onClick={() =>
            set({
              chat: true,
              draft:
                "Find me a 10 Marla house in DHA Lahore under 4 Crore with 4 bedrooms.",
            })
          }
        >
          Find a 10 Marla house in DHA Lahore under 4 Crore <Sparkles />
        </button>
        {projects.length > 0 && (
          <>
            <h2>New developments.</h2>
            <Projects />
          </>
        )}
        <div className="stats grid">
          <h3>
            {rows.filter((p: any) => p.verification).length} with review
            evidence
          </h3>
          <h3>{agents.length} registered agents</h3>
          <h3>{new Set(rows.map((p: any) => p.city)).size} cities listed</h3>
        </div>
        <Insights />
      </div>
    </>
  );
}
function Results() {
  let { data, f, hover } = useStore(),
    [map, M] = useState(false),
    [list, L] = useState(false);
  let rows = search(data.rows, f),
    page = Math.max(0, +f.page || 0),
    shown = rows.slice(page * 6, page * 6 + 6);
  return (
    <>
      <Filters />
      <div className="row wraprow">
        {Object.keys(f)
          .filter((k) => f[k] && k !== "page")
          .map((k) => (
            <button
              className="chip"
              key={k}
              onClick={() => filter({ ...f, [k]: "", page: "" })}
            >
              {k} · {f[k]} ×
            </button>
          ))}
        <button onClick={() => filter({})}>Clear all</button>
        {["Search", "Alert"].map((k) => (
          <button key={k} onClick={() => start({ kind: k, filters: f })}>
            {k === "Search" ? "Save search" : "Enable alert"}
          </button>
        ))}
      </div>
      <div className="between sortBar">
        <h3>{rows.length} properties</h3>
        <div className="row">
          <button className="mobile" onClick={() => M(!map)}>
            {map ? "List" : "Map"}
          </button>
          <button className="desktop" onClick={() => L(!list)}>
            {list ? "Grid" : "List"}
          </button>
          <select
            aria-label="Sort"
            value={f.sort || ""}
            onChange={(e) => filter({ ...f, sort: e.target.value, page: "" })}
          >
            <option>Newest</option>
            <option>Lowest</option>
            <option>Highest</option>
          </select>
        </div>
      </div>
      <div className="split">
        <div className={map ? "desktop" : ""}>
          <Cards rows={shown} cls={list ? "one" : "two"} />
          {page > 0 && (
            <button onClick={() => filter({ ...f, page: page - 1 })}>
              ← Previous
            </button>
          )}
          {rows.length > (page + 1) * 6 && (
            <button onClick={() => filter({ ...f, page: page + 1 })}>
              Next →
            </button>
          )}
        </div>
        <div className={"mapBox " + (map ? "" : "desktop")}>
          <MapView
            rows={shown}
            hover={hover}
            highlight={(hover: string) => set({ hover })}
            bounds={(bounds: string) => filter({ ...f, bounds, page: "" })}
          />
        </div>
      </div>
    </>
  );
}
function Table({ result }: any) {
  return (
    <div className="scroll">
      <table>
        <tbody>
          {Object.entries(result).map(([k, v]) => (
            <tr key={k}>
              <th>{k}</th>
              <td>{String(v)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
function Calc({ p }: any) {
  let { f, data } = useStore(),
    [tool, T] = useState<string>(
      Object.keys(calcs).includes(f.tool) ? f.tool : p ? "Mortgage" : "Yield",
    ),
    [result, R] = useState<any>();
  return (
    <div className="panel">
      <h3>Property calculators</h3>
      <select
        aria-label="Calculator"
        value={tool}
        onChange={(e) => {
          T(e.target.value);
          R(null);
        }}
      >
        {Object.keys(calcs).map((k) => (
          <option key={k}>{k}</option>
        ))}
      </select>
      <p>
        Illustrative estimates · PKR · optional costs default to zero. Enter tax
        and maintenance separately only if excluded from annual expenses. Use
        total area across all floors. Supply your own rates.
      </p>
      <form
        key={tool}
        onChange={() => R(null)}
        onSubmit={async (e) => {
          e.preventDefault();
          let values = Object.fromEntries(new FormData(e.currentTarget)),
            r = await api("calculate", { tool, values });
          if (r) R(r.result);
        }}
      >
        <div className="grid two">
          {tool === "ARV" && (
            <label>
              Subject
              <select required name="subject" defaultValue={p?.id}>
                {data.rows
                  .filter((x: any) => x.deal === "Buy")
                  .map((x: any) => (
                    <option value={x.id} key={x.id}>
                      {x.title}
                    </option>
                  ))}
              </select>
            </label>
          )}
          {tool === "Area" && (
            <label>
              Unit
              <select name="unit">
                {Object.keys(units()).map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </select>
            </label>
          )}
          {calcs[tool].map((k) => (
            <label key={k}>
              {k}
              <input
                name={k}
                type="number"
                step="any"
                min="0"
                defaultValue={
                  k === "Purchase" && p?.deal === "Buy"
                    ? p.price
                    : k === "Marla sqft"
                      ? 225
                      : ""
                }
              />
            </label>
          ))}
        </div>
        <button className="btn">Calculate</button>
      </form>
      {result && <Table result={result} />}
    </div>
  );
}
function Details({ p }: any) {
  let { data, compare } = useStore();
  if (!p) return <h2>Listing unavailable.</h2>;
  return (
    <>
      <small>
        {p.type} / #{p.id} · {p.date}
      </small>
      <div className="between">
        <h2>{p.title}</h2>
        <Save p={p} />
      </div>
      <div className="detail">
        <div>
          <button
            className="largePhoto"
            onClick={() => src(p) && set({ light: src(p) })}
          >
            <Photo p={p} />
          </button>
          <p>
            {p.image != null ? "Illustration · " : ""}
            {p.area}, {p.city} · {p.beds} beds · {p.baths} baths · {p.sqft} ft²
            ({+(p.sqft / 225).toFixed(2)} Marla at 225)
          </p>
          <p>{p.description}</p>
          <p>
            {p.amenities} · {p.possession} · Furnished — {p.furnished}
          </p>
          <p>
            {p.verification || "No verification evidence"} · Ownership
            unconfirmed
          </p>
          {p.plan && (
            <button
              className="outline"
              onClick={() => set({ light: "/api?file=" + p.plan })}
            >
              Floor plan
            </button>
          )}
          {p.model && <ViewerBox p={p} />}
          <h3>Location</h3>
          {p.lat != null ? (
            <div className="mapBox short">
              <MapView rows={[p]} />
            </div>
          ) : (
            "Coordinates unpublished"
          )}
          <p>{p.nearby}</p>
          <Calc p={p} />
        </div>
        <aside className="panel contact">
          <small>Asking price</small>
          <h3>
            {money(p.price)}
            {p.deal === "Rent" ? " / month" : ""}
          </h3>
          <p>
            <a href={"/agent/" + p.owner}>{p.agent} ↗</a>
          </p>
          {["Visit", "Inquiry", "Callback", "Review"].map((k, i) => (
            <button
              key={k}
              className={i ? "outline" : "btn"}
              onClick={() => start({ kind: k, target: p.id })}
            >
              {
                [
                  "Request visit",
                  "Send inquiry",
                  "Request callback",
                  "Leave review",
                ][i]
              }
            </button>
          ))}
          <button onClick={() => toggle(p.id)}>
            {compare.includes(p.id) ? "Remove from comparison" : "+ Compare"}
          </button>
          <button
            onClick={() =>
              navigator.clipboard
                .writeText(location.href)
                .then(() => toast("Link copied"))
                .catch(() => toast(location.href))
            }
          >
            Copy link
          </button>
        </aside>
      </div>
      <h2>Similar listings.</h2>
      <Cards
        rows={data.rows
          .filter(
            (x: any) =>
              x.id !== p.id && (x.city === p.city || x.type === p.type),
          )
          .slice(0, 3)}
      />
    </>
  );
}
function ViewerBox({ p, unit, choose }: any) {
  let { command } = useStore();
  return (
    <div className="viewer">
      <h3>3D walkthrough</h3>
      <Viewer
        key={p.id}
        p={p}
        unit={unit}
        choose={choose}
        event={command}
        ack={async (request: string, ok: boolean) => {
          if (get().command?.request !== request) return;
          set({ command: null });
          await api("ack", { request, ok });
          await load();
        }}
      />
    </div>
  );
}
function Projects({ single }: any) {
  let { data, f } = useStore(),
    [s, S] = useState<Obj>(get().path === "projects" ? f : {}),
    [idx, I] = useState(0);
  let a = data.projects.filter(
    (x: any) =>
      ["title", "city", "developer", "status", "possession"].every(
        (k) => !s[k] || x[k]?.toLowerCase().includes(s[k].toLowerCase()),
      ) &&
      (!s.model || x.model) &&
      x.units.some(
        (u: any) =>
          (!s.unit || u.type.toLowerCase().includes(s.unit.toLowerCase())) &&
          (!s.beds || +s.beds === u.beds) &&
          (!s.min || u.price >= +s.min) &&
          (!s.max || u.price <= +s.max),
      ),
  );
  return (
    <>
      {!single && get().path === "projects" && (
        <div className="grid three">
          {[
            "title",
            "city",
            "developer",
            "status",
            "possession",
            "unit",
            "beds",
            "min",
            "max",
          ].map((k) => (
            <label key={k}>
              {k}
              <input
                defaultValue={f[k]}
                onChange={(e) => S({ ...s, [k]: e.target.value })}
              />
            </label>
          ))}
          <label>
            <input
              type="checkbox"
              onChange={(e) => S({ ...s, model: e.target.checked })}
            />
            3D model
          </label>
        </div>
      )}
      {!single && !a.length && <p>No matching developments.</p>}
      {(single ? [single] : a).map((p: any) => (
        <div key={p.id}>
          <div className="grid two project">
            <Photo p={p} />
            <div>
              <small>
                {p.developer} / {p.city}
              </small>
              <h3>
                <a href={"/project/" + p.id}>{p.title} ↗</a>
              </h3>
              <p>
                From {money(Math.min(...p.units.map((u: any) => u.price)))} ·{" "}
                {p.status}
              </p>
              <p>
                {p.progress} · Estimated completion {p.completion}
              </p>
              <p>{p.plan}</p>
              {single && (
                <>
                  <p>
                    {p.approval || "Approvals undocumented"} · {p.amenities} ·{" "}
                    {p.possession}
                  </p>
                  <select
                    aria-label="Apartment"
                    value={idx}
                    onChange={(e) => I(+e.target.value)}
                  >
                    {p.units.map((u: any, i: number) => (
                      <option key={i} value={i}>
                        {u.type} · {u.floor} · {u.sqft} ft² · {money(u.price)}
                      </option>
                    ))}
                  </select>
                </>
              )}
            </div>
          </div>
          {single && p.model && (
            <ViewerBox
              p={p}
              unit={p.units[idx].type}
              choose={(v: string) =>
                I(p.units.findIndex((u: any) => u.type === v))
              }
            />
          )}
        </div>
      ))}
    </>
  );
}
function Comparison({ ids, mini }: any) {
  let { data } = useStore(),
    [priority, P] = useState("price");
  let a = ids
    .map((i: string) => data.rows.find((p: any) => p.id === i))
    .filter(Boolean);
  let keys = [
    "price",
    "PKR / ft²",
    "sqft",
    "covered",
    "beds",
    "baths",
    "area",
    "city",
    "condition",
    "amenities",
    "verification",
    "date",
    "model",
  ];
  return (
    <>
      {!mini && (
        <>
          <p>
            Amounts are asking prices. Rent is monthly. Square footage uses the
            listed area basis.
          </p>
          <label>
            Priority
            <select value={priority} onChange={(e) => P(e.target.value)}>
              {keys.map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
          </label>
          <select
            value=""
            aria-label="Add listing"
            onChange={(e) => toggle(e.target.value)}
          >
            <option value="" disabled>
              Add listing
            </option>
            {data.rows
              .filter((x: any) => !ids.includes(x.id))
              .map((x: any) => (
                <option key={x.id} value={x.id}>
                  {x.title}
                </option>
              ))}
          </select>
        </>
      )}
      <div className="scroll">
        <table>
          <thead>
            <tr>
              <th>Asking</th>
              {a.map((p: any) => (
                <th key={p.id}>
                  <a href={"/property/" + p.id}>
                    {p.title} · {p.deal}
                  </a>
                  {!mini && <button onClick={() => toggle(p.id)}> ×</button>}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {[priority, ...keys.filter((k) => k !== priority)].map((k) => (
              <tr
                className={
                  new Set(
                    a.map((p: any) =>
                      k === "PKR / ft²" ? p.price / p.sqft : p[k],
                    ),
                  ).size > 1
                    ? "diff"
                    : ""
                }
                key={k}
              >
                <th>{k}</th>
                {a.map((p: any) => (
                  <td key={p.id}>
                    {k === "price"
                      ? money(p.price)
                      : k === "PKR / ft²"
                        ? Math.round(p.price / p.sqft)
                        : k === "model"
                          ? p.model
                            ? "Yes"
                            : "No"
                          : (p[k] ?? "Unknown")}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
function Login() {
  let [mode, M] = useState("login"),
    [code, C] = useState(""),
    { f, data } = useStore();
  if (data.user) return <a href="/dashboard">Open dashboard</a>;
  return (
    <form
      className="panel narrow"
      onSubmit={async (e) => {
        e.preventDefault();
        let r = await api(
          mode,
          Object.fromEntries(new FormData(e.currentTarget)),
        );
        if (!r) return;
        if (mode === "login") {
          await load();
          go(
            f.next ||
              (!["login", ""].includes(get().path)
                ? location.pathname
                : "/dashboard"),
          );
          let resume = sessionStorage.getItem("resume");
          if (resume) {
            sessionStorage.removeItem("resume");
            start(JSON.parse(resume));
          }
        } else if (["register", "recover"].includes(mode)) {
          M(mode === "register" ? "verify" : "reset");
          C(r.code || "");
          toast(
            r.code ? "Use the demo code below" : "Check your email for a code",
          );
        } else {
          M("login");
          toast("Account updated. Sign in.");
        }
      }}
    >
      <h3>{mode.toUpperCase()}</h3>
      <label>
        Email
        <input required type="email" name="email" />
      </label>
      {mode === "register" && (
        <label>
          Name
          <input name="name" required />
        </label>
      )}
      {!["recover", "verify"].includes(mode) && (
        <label>
          {mode === "reset" ? "New password" : "Password"}
          <input type="password" name="pass" required minLength={8} />
        </label>
      )}
      {["reset", "verify"].includes(mode) && (
        <label>
          Verification code
          <input name="code" required defaultValue={code} />
        </label>
      )}
      <button className="btn">
        Continue <ArrowRight />
      </button>
      <div className="row wraprow">
        {["login", "register", "recover"].map((k) => (
          <button key={k} type="button" onClick={() => M(k)}>
            {k}
          </button>
        ))}
      </div>
      {data.demo && <p>Demo · user@example.test / MakanDemo!26</p>}
    </form>
  );
}
function Dialog() {
  let { modal: a, light, lang } = useStore(),
    [summary, S] = useState<any>(),
    [pending, P] = useState(""),
    [busy, B] = useState(false),
    ref = useRef<HTMLDialogElement>(null);
  function close() {
    if (pending) api("cancel", { pending });
    set({ modal: null, light: null });
  }
  useEffect(() => {
    let d = ref.current;
    d?.showModal();
    return () => d?.close();
  }, []);
  return (
    <dialog ref={ref} onCancel={close}>
      <div className="between">
        <h3>{light ? "Gallery" : a.kind}</h3>
        <button aria-label="Close" onClick={close}>
          <X />
        </button>
      </div>
      {light ? (
        <img src={light} alt="Full size" />
      ) : (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            B(true);
            let r = await api(
              summary ? "confirm" : "prepare",
              summary
                ? { pending }
                : {
                    action: {
                      ...a,
                      ...Object.fromEntries(new FormData(e.currentTarget)),
                    },
                  },
            );
            B(false);
            if (!r) return;
            if (!summary) {
              S(r.summary);
              P(r.id);
            } else {
              set({ modal: null });
              if (a.kind === "Submit") {
                localStorage.removeItem("draft" + get().data.user.id);
                go("/dashboard");
              }
              await load();
              toast(
                a.kind === "Visit"
                  ? "Visit requested · awaiting agent"
                  : a.kind === "Ticket"
                    ? "Ticket #" + r.id
                    : "Saved · " + a.kind,
              );
            }
          }}
        >
          {summary ? (
            <>
              <p>
                {lang === "ur" ? "تصدیق کریں" : "Review before confirming"} ·
                PKT
              </p>
              <Table
                result={Object.fromEntries(
                  Object.entries(summary).map(([k, v]) => [
                    k,
                    typeof v === "object" ? JSON.stringify(v) : v,
                  ]),
                )}
              />
            </>
          ) : (
            <>
              {a.kind === "Visit" && (
                <label>
                  Visit time · Asia/Karachi
                  <input type="datetime-local" required name="time" />
                </label>
              )}
              {[
                "Inquiry",
                "Ticket",
                "Profile",
                "Review",
                "Verify",
                "Callback",
                "Visit",
              ].includes(a.kind) && (
                <label>
                  {a.kind === "Profile"
                    ? "Display name"
                    : a.kind === "Verify"
                      ? "Evidence and review scope"
                      : a.kind === "Callback"
                        ? "Phone number"
                        : "Message"}
                  <textarea name="message" required={a.kind !== "Visit"} />
                </label>
              )}
            </>
          )}
          <div className="row">
            <button className="btn" disabled={busy}>
              {summary ? "Confirm" : "Review"}
            </button>
            <button type="button" onClick={close}>
              Cancel
            </button>
          </div>
        </form>
      )}
      {get().msg && <p role="status">{get().msg}</p>}
    </dialog>
  );
}
function Wizard() {
  let { data, id } = useStore(),
    key = "draft" + data.user.id,
    p = data.owned.find((x: any) => x.id === id),
    [step, S] = useState(0),
    [files, F] = useState<Obj>({}),
    [busy, B] = useState(false);
  let { register, watch, getValues } = useForm<Obj>({
    defaultValues: p || JSON.parse(localStorage.getItem(key) || "{}"),
  });
  useEffect(() => {
    let sub = watch((v) => {
      if (!id)
        localStorage.setItem(
          key,
          JSON.stringify({
            ...JSON.parse(localStorage.getItem(key) || "{}"),
            ...v,
          }),
        );
    });
    return () => sub.unsubscribe();
  }, []);
  let choices: any = {
    type: types,
    city: cities,
    deal: ["Buy", "Rent"],
    possession: ["Ready", "Planned"],
    furnished: ["Yes", "No"],
  };
  let vals = { ...getValues(), ...files } as any;
  for (let k of ["lat", "lng"])
    if (vals[k]) vals[k] = +vals[k];
    else delete vals[k];
  if (vals.model === "sample") delete vals.model;
  return (
    <form
      className="panel"
      onSubmit={(e) => {
        e.preventDefault();
        if (step < 3) S(step + 1);
        else start({ kind: "Submit", info: vals, target: id });
      }}
    >
      <small>Step {step + 1} / 4</small>
      <h3>
        {["Location & price", "Specifications", "Media", "Preview"][step]}
      </h3>
      <div className="grid two">
        {[
          ["title", "city", "area", "lat", "lng", "type", "deal", "price"],
          [
            "sqft",
            "beds",
            "baths",
            "description",
            "amenities",
            "possession",
            "furnished",
          ],
          [],
          [],
        ][step].map((k) => (
          <label key={k}>
            {k}{" "}
            {["lat", "lng"].includes(k)
              ? "(optional · public)"
              : k === "price"
                ? "PKR"
                : k === "sqft"
                  ? "(225 per Marla)"
                  : ""}
            {choices[k] ? (
              <select {...register(k)}>
                {choices[k].map((v: string) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            ) : (
              <input
                required={!["lat", "lng"].includes(k)}
                {...register(k)}
                type={
                  ["price", "lat", "lng", "sqft", "beds", "baths"].includes(k)
                    ? "number"
                    : "text"
                }
                step="any"
              />
            )}
          </label>
        ))}
      </div>
      {step === 2 && (
        <>
          <p>
            JPEG / PNG or standalone GLB · 4 MB each. Documents are private.
            Other files become public on approval.
          </p>
          {["photo", "plan", "document", "model"].map((k) => (
            <label key={k}>
              {k} {files[k] ? "✓" : ""}
              <input
                type="file"
                accept={k === "model" ? ".glb" : "image/png,image/jpeg"}
                disabled={busy}
                onChange={(e) => {
                  let file = e.target.files?.[0];
                  if (!file) return;
                  if (file.size > 4194304) return toast("Maximum 4 MB");
                  B(true);
                  let r = new FileReader();
                  r.onload = async () => {
                    let res = await api("upload", {
                      kind: k,
                      data: String(r.result).split(",")[1],
                    });
                    if (res) {
                      F({ ...files, [k]: res.id });
                      if (!id)
                        localStorage.setItem(
                          key,
                          JSON.stringify({
                            ...getValues(),
                            ...files,
                            [k]: res.id,
                          }),
                        );
                    }
                    B(false);
                  };
                  r.readAsDataURL(file);
                }}
              />
            </label>
          ))}
        </>
      )}
      {step === 3 && (
        <>
          <Photo p={vals} />
          <Table result={vals} />
        </>
      )}
      <div className="row">
        {step > 0 && (
          <button type="button" onClick={() => S(step - 1)}>
            Back
          </button>
        )}
        <button className="btn" disabled={busy}>
          {step === 3 ? "Submit for review" : "Next"}
        </button>
      </div>
    </form>
  );
}
function Dashboard() {
  let { data, path } = useStore(),
    { user, records, owned } = data,
    admin = user.role === "admin";
  if (
    (path === "admin" && !admin) ||
    (path === "agent-dashboard" && !admin && user.role !== "agent")
  )
    return <p>Permission denied</p>;
  return (
    <>
      <div className="row wraprow">
        <h3>{user.name}</h3>
        <button onClick={() => start({ kind: "Profile" })}>Edit profile</button>
        <a href="/wishlist">Wishlist</a>
        <a href="/ai">Chat history</a>
        {admin && <a href="/admin">Moderation</a>}
        {user.role === "agent" && (
          <a href="/agent-dashboard">Agent dashboard</a>
        )}
        <button
          onClick={async () => {
            if (await api("logout")) {
              set({ chat: false });
              await load();
              go("/");
            }
          }}
        >
          Sign out
        </button>
      </div>
      {path === "admin" && (
        <>
          <h3>Accounts</h3>
          {data.users.map((x: any) => (
            <div className="between" key={x.id}>
              {x.email}
              <select
                value={x.role}
                onChange={(e) =>
                  start({ kind: "Role", target: x.id, message: e.target.value })
                }
              >
                {["agent", "user", "admin", "disabled"].map((r) => (
                  <option key={r}>{r}</option>
                ))}
              </select>
            </div>
          ))}
          <h3>Projects · JSON editor</h3>
          {[...data.projects, {}].map((p: any) => (
            <form
              key={p.id || "new"}
              onSubmit={(e) => {
                e.preventDefault();
                try {
                  start({
                    kind: "Project",
                    target: p.id,
                    info: JSON.parse(e.currentTarget.json.value),
                  });
                } catch {
                  toast("Check JSON");
                }
              }}
            >
              <textarea name="json" defaultValue={JSON.stringify(p)} />
              <button>{p.id ? "Edit" : "Create"} project</button>
            </form>
          ))}
        </>
      )}
      <h3>Listings</h3>
      <a className="outline" href="/list">
        List property
      </a>
      {owned.map((x: any) => (
        <div className="panel" key={x.id}>
          {x.title} · {x.status} · {x.city} · {money(x.price)}
          <p>{x.description}</p>
          <div className="row wraprow">
            {x.owner === user.id && <a href={"/list/" + x.id}>Edit</a>}
            {["photo", "plan", "document", "model"].map(
              (k) =>
                x[k] &&
                x[k] !== "sample" && (
                  <a key={k} href={"/api?file=" + x[k]}>
                    {k}
                  </a>
                ),
            )}
            {(admin
              ? ["Publish", "Reject", "Verify", "Archive"]
              : ["Archive"]
            ).map((k) => (
              <button key={k} onClick={() => start({ kind: k, target: x.id })}>
                {k}
              </button>
            ))}
          </div>
        </div>
      ))}
      <h3>Requests & activity</h3>
      {!records.length && <p>No requests yet.</p>}
      {records.map((r: any) => (
        <div key={r.id} className="panel">
          <b>
            {r.kind} ·{" "}
            {r.kind === "Visit" && r.state === "Accepted"
              ? "Confirmed by agent"
              : r.state}
          </b>{" "}
          {r.kind === "Ticket" && r.id} {r.target} {r.body.message}{" "}
          {r.body.time && r.body.time + " PKT"} {r.body.email} {r.body.kind}{" "}
          {r.body.value}
          <div className="row wraprow">
            {r.body.filters && (
              <a href={"/map?" + new URLSearchParams(r.body.filters)}>
                View {search(data.rows, r.body.filters).length} current matches
              </a>
            )}
            {["Review", "Alert", "Search"].includes(r.kind) && (
              <button onClick={() => start({ kind: "Delete", target: r.id })}>
                Remove
              </button>
            )}
            {(admin || owned.some((x: any) => x.id === r.target)) &&
              ["Inquiry", "Callback", "Visit", "Ticket"].includes(r.kind) &&
              ["Accepted", "Declined", "Resolved"].map((k) => (
                <button
                  key={k}
                  onClick={() =>
                    start({ kind: "Respond", target: r.id, message: k })
                  }
                >
                  {k}
                </button>
              ))}
          </div>
        </div>
      ))}
    </>
  );
}
const articles: Obj = {
  buying: [
    "Before the first viewing",
    "Ask what the quoted area covers. Record the square footage used for one Marla, ask for a dated plan and compare the measurements at the property. Keep asking prices separate from completed sales.",
  ],
  renting: [
    "Comparing rental homes",
    "Start with rent for the same period. Ask for a breakdown of building charges, parking, utilities and deposits. Check water supply, daylight and street noise at different hours.",
  ],
  construction: [
    "Reading a construction estimate",
    "Ask whether the quote covers the structure or the finished home. Add covered floor areas once. Record excluded fittings and request an itemized rate before comparing quotes.",
  ],
};
function Insights() {
  let { id, path } = useStore();
  return (
    <>
      {path !== "insights" && <h2>Insights.</h2>}
      <div className="grid">
        {Object.entries(articles)
          .filter(([k]) => !id || k === id)
          .map(([k, [title, body]], i) => (
            <article key={k}>
              <img
                src={"/" + (i + 1) + ".webp"}
                alt="Architectural illustration"
              />
              <small>{k} / MakanMap · Dec 2026</small>
              <h3>
                <a href={"/insights/" + k}>{title} ↗</a>
              </h3>
              {id && <p>{body}</p>}
            </article>
          ))}
      </div>
    </>
  );
}
function Directory() {
  let { data, path, id } = useStore(),
    [s, S] = useState("");
  let items = path === "help" ? data.knowledge : data.agents;
  return (
    <>
      <input
        placeholder="Search directory"
        value={s}
        onChange={(e) => S(e.target.value)}
      />
      {items
        .filter(
          (x: any) =>
            (!id || x.id === id) &&
            JSON.stringify(x).toLowerCase().includes(s.toLowerCase()),
        )
        .map((x: any) => (
          <div className="panel" key={x.title || x.id}>
            {x.title ? (
              <>
                <h3>{x.title}</h3>
                {x.answer}
              </>
            ) : (
              <>
                <h3>
                  <a href={"/agent/" + x.id}>{x.name} ↗</a>
                </h3>
                {x.verified ? "Email verified only" : "Unverified"} · Contact
                through an active listing.
              </>
            )}
          </div>
        ))}
      {id && <Cards rows={data.rows.filter((p: any) => p.owner === id)} />}
    </>
  );
}
function Chat() {
  let { data, path, id, f, draft, ignore, partial } = useStore(),
    [busy, B] = useState(false),
    end = useRef<HTMLDivElement>(null);
  let ctx: any = {
    path,
    filters: ["map", "buy", "rent", "commercial"].includes(path) ? f : {},
    ...(ignore
      ? {}
      : path === "property"
        ? { id }
        : path === "project"
          ? { project: id }
          : {}),
  };
  useEffect(() => {
    if (end.current) end.current.scrollTop = end.current.scrollHeight;
  }, [data.history, busy]);
  async function ask(q: string) {
    if (!q.trim() || busy) return;
    set({ draft: "" });
    B(true);
    let r = await api("chat", { q, ctx });
    if (r?.result.viewer) {
      let v = r.result.viewer;
      if (get().id !== v.id || get().path !== path)
        await api("ack", { request: v.request, ok: false });
      else set({ command: v });
    }
    await load();
    B(false);
  }
  return (
    <div className={"chat " + (path === "ai" ? "full" : "")}>
      <div className="between">
        <a href="/ai">
          <Sparkles /> MakanMap AI
        </a>
        <button
          onClick={async () => {
            if (confirm("Clear chat history?") && (await api("clear")))
              await load();
          }}
        >
          Clear
        </button>
        <button
          aria-label="Close chat"
          onClick={() => (path === "ai" ? go("/") : set({ chat: false }))}
        >
          <X />
        </button>
      </div>
      <small>
        {data.provider ? "Search assistant" : "Local tools · no LLM"}{" "}
        {ctx.id || ctx.project ? (
          <button onClick={() => set({ ignore: true })}>#{id} ×</button>
        ) : null}
      </small>
      <div className="messages" ref={end}>
        <h3>Assalam-o-Alaikum!</h3>
        <p>Search homes, compare asking prices or explore a 3D model.</p>
        {[
          "Islamabad mein 2 crore tak 5 Marla ghar",
          "Compare the first two",
          "Calculate rental yield",
          "How to list a property?",
        ].map((q) => (
          <button className="chip" key={q} onClick={() => ask(q)}>
            {q}
          </button>
        ))}
        {data.history.map((m: any, i: number) => (
          <div key={i}>
            <p className="bubble" dir="auto">
              {m.q}
            </p>
            <p dir="auto">{m.text}</p>
            {m.cards?.map((id: string) => {
              let p = data.rows.find((x: any) => x.id === id);
              return p ? <Card key={id} p={p} /> : <p key={id}>Unavailable</p>;
            })}
            {m.compare && <Comparison ids={m.compare} mini />}
            {m.result && <Table result={m.result} />}
            {m.link && (
              <a
                className="outline"
                href={m.link}
                onClick={() => set({ chat: false })}
              >
                {m.filters ? "Edit filters & map" : "Open"} ↗
              </a>
            )}
            {m.action && (
              <button className="btn" onClick={() => start(m.action)}>
                Review {m.action.kind}
              </button>
            )}
            <div className="row">
              <button
                aria-label="Copy reply"
                onClick={() => navigator.clipboard.writeText(m.text)}
              >
                <Copy size={14} />
              </button>
              {!m.action && !m.viewer && (
                <button onClick={() => ask(m.q)}>Retry</button>
              )}
              {["Helpful", "Unhelpful"].map((k) => (
                <button
                  key={k}
                  onClick={async () => {
                    if (await api("feedback", { value: k }))
                      toast("Feedback recorded");
                  }}
                >
                  {k}
                </button>
              ))}
            </div>
          </div>
        ))}
        {busy && <p role="status">{partial || "Checking records…"}</p>}
      </div>
      <form
        className="row"
        onSubmit={(e) => {
          e.preventDefault();
          ask(draft || "");
        }}
      >
        <input
          placeholder="Ask MakanMap…"
          maxLength={600}
          value={draft || ""}
          onChange={(e) => set({ draft: e.target.value })}
        />
        {typeof window !== "undefined" &&
          (window as any).webkitSpeechRecognition && (
            <button
              type="button"
              aria-label="Voice"
              onClick={() => {
                let r = new (window as any).webkitSpeechRecognition();
                r.lang = get().lang === "ur" ? "ur-PK" : "en-PK";
                r.onresult = (e: any) =>
                  set({ draft: e.results[0][0].transcript });
                r.start();
              }}
            >
              <Mic />
            </button>
          )}
        <button className="btn" disabled={busy} aria-label="Send">
          <Send />
        </button>
      </form>
    </div>
  );
}
function Footer() {
  return (
    <footer className="dark block">
      <div className="wrap">
        <Brand />
        <h2>Your Next Chapter Starts Here.</h2>
        <p>Explore property across Pakistan. Illustrations are conceptual.</p>
        <div className="row wraprow">
          {[
            "buy",
            "rent",
            "commercial",
            "projects",
            "cities",
            "agents",
            "calculators",
            "compare",
            "ai",
            "insights",
            "about",
            "help",
            "contact",
            "privacy",
            "terms",
          ].map((k) => (
            <a key={k} href={"/" + k}>
              {k}
            </a>
          ))}
        </div>
        <div className="row wraprow">
          {cities.map((c) => (
            <a key={c} href={"/city/" + c}>
              {c}
            </a>
          ))}
        </div>
        <form
          className="row"
          onSubmit={async (e) => {
            e.preventDefault();
            if (await api("newsletter", { value: e.currentTarget.email.value }))
              toast("Subscription registered");
          }}
        >
          <input
            required
            name="email"
            type="email"
            placeholder="Email for newsletter"
          />
          <button>Subscribe</button>
        </form>
        <button
          onClick={() => set({ lang: get().lang === "ur" ? "en" : "ur" })}
        >
          English / اردو
        </button>{" "}
        · <button onClick={() => window.scrollTo(0, 0)}>Back to top ↑</button>
      </div>
    </footer>
  );
}
function Content() {
  let { path, id, data, compare } = useStore(),
    { user, rows, records } = data;
  if (
    !user &&
    ["dashboard", "agent-dashboard", "admin", "list", "wishlist"].includes(path)
  )
    return <Login />;
  switch (path) {
    case "buy":
    case "map":
    case "rent":
    case "commercial":
      return <Results />;
    case "property":
      return <Details p={rows.find((p: any) => p.id === id)} />;
    case "projects":
      return <Projects />;
    case "project":
      return data.projects.some((p: any) => p.id === id) ? (
        <Projects single={data.projects.find((p: any) => p.id === id)} />
      ) : (
        <>Project unavailable</>
      );
    case "cities":
      return <Cities />;
    case "city":
      return (
        <>
          <a className="outline" href={"/map?city=" + id}>
            Map search
          </a>
          {Array.from(
            new Set<string>(
              rows.filter((x: any) => x.city === id).map((p: any) => p.area),
            ),
          ).map((area) => (
            <a
              className="chip"
              key={area}
              href={"/map?" + new URLSearchParams({ city: id, area })}
            >
              {area}
            </a>
          ))}
          <Cards rows={rows.filter((x: any) => x.city === id)} />
        </>
      );
    case "wishlist":
      return (
        <>
          {records
            .filter((r: any) => r.kind === "Save")
            .map((r: any) => {
              let p = rows.find((x: any) => x.id === r.target);
              return p ? (
                <Card key={p.id} p={p} />
              ) : (
                <button
                  key={r.id}
                  onClick={() => start({ kind: "Remove", target: r.target })}
                >
                  Unavailable · Remove
                </button>
              );
            })}
          {!records.some((r: any) => r.kind === "Save") &&
            "No saved properties yet."}
        </>
      );
    case "compare":
      return <Comparison ids={compare} />;
    case "calculators":
      return <Calc />;
    case "ai":
      return <Chat />;
    case "agent":
    case "agents":
    case "help":
      return <Directory />;
    case "insights":
      return <Insights />;
    case "dashboard":
    case "agent-dashboard":
    case "admin":
      return <Dashboard />;
    case "list":
      return <Wizard />;
    case "login":
      return <Login />;
    case "contact":
      return (
        <>
          <p>
            Send a message to MakanMap support. Track your ticket in the
            dashboard.
          </p>
          <button className="btn" onClick={() => start({ kind: "Ticket" })}>
            Open support ticket
          </button>
        </>
      );
    case "about":
      return (
        <p>
          MakanMap helps you compare homes across Pakistan, from the first
          search to a visit request. Listings come from members. Review labels
          describe individual evidence checks. Always check ownership
          separately.
        </p>
      );
    case "privacy":
      return (
        <p>
          We store account details, searches you save and chats. Clear
          conversations in the assistant. Inquiries share your email and message
          with the listing owner. Private uploads are accessible to their owner
          and administrators. Map tiles use OpenStreetMap. Unrecognized search
          messages may go to a configured language provider.
        </p>
      );
    case "terms":
      return (
        <p>
          Publish only accurate, authorized listings. Figures are estimates
          based on asking prices and your inputs. A submitted visit requires a
          separate response from the listing owner.
        </p>
      );
    default:
      return <a href="/">Page unavailable · Home</a>;
  }
}
export default function Site() {
  let { path, id, data, ready, error, modal, light, chat, msg, compare } =
    useStore();
  useEffect(() => {
    route();
    load();
    set({ compare: JSON.parse(localStorage.getItem("compare") || "[]") });
    function click(e: MouseEvent) {
      let a = (e.target as Element).closest("a");
      if (
        !a ||
        e.defaultPrevented ||
        e.ctrlKey ||
        e.metaKey ||
        a.origin !== location.origin ||
        a.hash ||
        a.pathname.startsWith("/api")
      )
        return;
      e.preventDefault();
      go(a.pathname + a.search);
    }
    document.addEventListener("click", click);
    function back() {
      route();
      requestAnimationFrame(() =>
        window.scrollTo(
          0,
          Number(sessionStorage.getItem("scroll" + location.href) || 0),
        ),
      );
    }
    window.addEventListener("popstate", back);
    return () => {
      document.removeEventListener("click", click);
      window.removeEventListener("popstate", back);
    };
  }, []);
  return (
    <>
      <Header />
      {ready &&
        path === "property" &&
        data.rows.some((p: any) => p.id === id) && (
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{
              __html: JSON.stringify({
                "@context": "https://schema.org",
                "@type": "RealEstateListing",
                name: data.rows.find((p: any) => p.id === id).title,
                url: location.href,
              }).replaceAll("<", "\\u003c"),
            }}
          />
        )}
      {!path ? (
        <Home />
      ) : (
        <main className="wrap">
          {![
            "property",
            "ai",
            "map",
            "rent",
            "commercial",
            "buy",
            "login",
          ].includes(path) && (
            <h1>{path === "city" ? id : path.replace("-", " ")}</h1>
          )}
          {ready ? <Content key={path + id} /> : <p>Loading…</p>}
        </main>
      )}
      {error && !ready && (
        <button className="toast" onClick={load}>
          Service unavailable · Retry
        </button>
      )}
      {data.demo && (
        <div className="demo">
          Demo inventory · fictional records and illustrative models
        </div>
      )}
      {path !== "ai" && <Footer />}
      {compare.length > 0 && path !== "compare" && (
        <a className="tray btn" href="/compare">
          Compare ({compare.length})
        </a>
      )}
      {path !== "ai" &&
        (chat ? (
          <Chat />
        ) : (
          <button
            className="launcher"
            aria-label="MakanMap AI"
            onClick={() => set({ chat: true })}
          >
            <Sparkles />
          </button>
        ))}
      {(modal || light) && <Dialog />}
      {msg && (
        <div className="toast" role="status">
          {msg}
        </div>
      )}
    </>
  );
}
