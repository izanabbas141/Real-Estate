import { calculate, command, parse, search } from "./core";
import { uid } from "./db";
async function provider(text: string) {
  if (!process.env.AI_URL || !process.env.AI_KEY) return null;
  try {
    let r = await fetch(process.env.AI_URL, {
      method: "POST",
      signal: AbortSignal.timeout(6500),
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + process.env.AI_KEY,
      },
      body: JSON.stringify({
        model: process.env.AI_MODEL,
        messages: [
          {
            role: "system",
            content:
              "Translate only the real estate search request into concise English with numbers, crore, lac, marla and city. Do not add criteria.",
          },
          { role: "user", content: text },
        ],
        max_tokens: 120,
        tools: [
          {
            type: "function",
            function: {
              name: "search",
              description: "Translate property search",
              parameters: {
                type: "object",
                properties: { query: { type: "string" } },
                required: ["query"],
              },
            },
          },
        ],
        tool_choice: { type: "function", function: { name: "search" } },
      }),
    });
    let data = await r.json();
    console.info({
      usage: data.usage,
      costUSD:
        data.usage?.total_tokens * Number(process.env.USD_PER_TOKEN || 0),
    });
    return JSON.parse(
      data.choices[0].message.tool_calls[0].function.arguments,
    ).query.slice(0, 500);
  } catch {
    return false;
  }
}
export async function respond(
  q: string,
  ctx: any,
  mem: any,
  rows: any[],
  projects: any[],
  knowledge: any[],
  agents: any[],
) {
  let t = q.toLowerCase().replaceAll(",", ""),
    ids: string[] = mem.ids || [],
    last = ids.map((i) => rows.find((p) => p.id === i)).filter(Boolean);
  let explicit = t.match(/(?:#|property\s*(?:id)?\s*)\s*(\d+)/)?.[1],
    ref = explicit || ctx.id;
  let p = ref
    ? rows.find((x) => x.id === ref)
    : /cheap|sast/.test(t)
      ? [...last].sort((a, b) => a.price - b.price)[0]
      : last[0];
  let project = projects.find((x) => x.id === ctx.project);
  let ur = /[\u0600-\u06ff]/.test(q),
    roman = /dikhao|karo|mein|ghar|iski/.test(t);
  const say = (text: string, extra: any = {}) => ({ q, text, ...extra }),
    missing = () =>
      say(
        ur
          ? "معلومات دستیاب نہیں ہیں۔"
          : "No published record or price available. Open a listing or select an ID.",
      );
  if (/approve|publish|delete listing|change role/.test(t))
    return say("Permission denied. Use authorized moderation controls.");
  if (explicit && !p) return missing();
  if (/\bhow |help|upload|kaise|کیسے|policy|login/.test(t)) {
    let score = (x: any) =>
      t
        .split(/\W+/)
        .filter((s) => s.length > 2 && x.title.toLowerCase().includes(s))
        .length;
    let k = [...knowledge].sort((a, b) => score(b) - score(a))[0];
    return k && score(k)
      ? say(k.title + " · " + k.answer, { link: "/help" })
      : say("No matching guide. Contact support to open a ticket.", {
          link: "/contact",
        });
  }
  if (
    /floor|kitchen|balcony|bedroom apartment|master bedroom|garden|parking|studio|reset|isometric|exploded|exterior|interior|pool|gym|کچن|منزل/.test(
      t,
    ) &&
    (project || ctx.id || /floor|kitchen/.test(t))
  ) {
    let obj = project || p,
      c = command(
        t.replace("کچن", "kitchen").replace("پہلی منزل", "first floor"),
        !!project,
      );
    if (!c || obj?.model !== "sample" || (!ctx.id && !project))
      return say(
        "This view is unavailable. Open a supported model and check its room list.",
      );
    return say("Waiting for viewer", {
      viewer: {
        ...c,
        id: obj.id,
        scope: project ? "project" : "property",
        version: "1",
        model: obj.model,
        request: uid(),
      },
    });
  }
  if (
    /project|payment plan|installment|approval/.test(t) ||
    (project && /unit|floor|size|amenities|developer/.test(t))
  ) {
    let f = parse(q),
      a = project
        ? [project]
        : projects.filter(
            (x) =>
              (!f.city || x.city === f.city) &&
              x.units.some(
                (u: any) =>
                  (!f.max || u.price <= +f.max) &&
                  (!f.beds || u.beds === +f.beds),
              ),
          );
    return say(
      a.length
        ? a
            .map((x) => x.title + " · " + (x.plan || "No published plan"))
            .join("\n")
        : "No matching projects.",
      { link: project ? "/project/" + project.id : "/projects" },
    );
  }
  if (/agent/.test(t) && !/(inquiry|message|callback)/.test(t))
    return say(agents.map((a) => a.name).join(" · ") || "No agents listed.", {
      link: "/agents",
    });
  if (/compare|dono|موازنہ/.test(t)) {
    let n = /three|3 properties/.test(t) ? 3 : 2;
    return last.length >= 2
      ? say("Compare asking prices and space. Which matters most to you?", {
          compare: last.slice(0, n).map((a) => a.id),
        })
      : say("Search for at least two matches first.", { link: "/compare" });
  }
  if (/yield|monthly rent|rental income|ماہانہ/.test(t)) {
    if (!p || p.deal === "Rent")
      return say("Choose a purchase listing first.", { link: "/calculators" });
    let rent =
      t.match(/(?:rent|ماہانہ)\D{0,8}(\d+)/)?.[1] ||
      t.match(/(\d+)\s*(?:monthly|rent)/)?.[1];
    if (!rent)
      return say(
        "No confirmed rent. Enter assumed monthly rent for #" +
          p.id +
          " (e.g. monthly rent 80000). Nearby rental asks, if listed, are not signed leases.",
        {
          ids: [p.id],
          cards: [
            p.id,
            ...rows
              .filter(
                (x) =>
                  x.city === p.city &&
                  x.area === p.area &&
                  x.type === p.type &&
                  x.deal === "Rent",
              )
              .map((x) => x.id),
          ],
        },
      );
    let b = {
      Purchase: p.price,
      "Monthly rent": rent,
      "Annual expenses": t.match(/expenses\D{0,6}(\d+)/)?.[1] || 0,
    };
    return say(
      "Estimate · asking price and your assumptions in PKR. Unspecified costs count as zero.",
      { result: { ...b, ...calculate("Yield", b) }, cards: [p.id] },
    );
  }
  if (t.includes("arv") && !t.includes("mao"))
    return say("Insufficient confirmed sales. Nearby asking prices only.", {
      valuation: p?.deal === "Buy" ? p.id : undefined,
      cards: rows
        .filter(
          (x) =>
            x.id !== p?.id &&
            x.area === p?.area &&
            x.city === p?.city &&
            x.deal === "Buy",
        )
        .map((x) => x.id),
    });
  if (/roi|mortgage|mao|convert|construction/.test(t)) {
    let tool = /roi/.test(t)
      ? "ROI"
      : /mao/.test(t)
        ? "MAO"
        : /convert/.test(t)
          ? "Area"
          : /construction/.test(t)
            ? "Construction"
            : "Mortgage";
    let values: any = {};
    for (let [k, v] of Object.entries({
      Purchase: "purchase|price",
      "Down payment": "down payment",
      "Annual rate": "annual rate|interest|rate",
      Years: "years|term",
      Months: "months",
      Other: "other",
      Renovation: "renovation",
      Transaction: "transaction",
      Holding: "holding",
      Resale: "resale",
      ARV: "arv",
      Repairs: "repairs",
      Assignment: "assignment",
      "Investor percent": "investor percent",
      Wholesale: "wholesale",
      "Total covered sqft": "covered",
      "Rate per sqft": "rate",
      Extras: "extras",
    })) {
      let num = t.match(
        new RegExp("(?:" + v + ")\\s*[:=]?\\s*(\\d+(?:\\.\\d+)?)"),
      )?.[1];
      if (num) values[k] = num;
    }
    if (tool === "Area") {
      let a = parse(t);
      values = { Quantity: a.size, unit: a.unit, "Marla sqft": 225 };
    } else if (
      !values.Purchase &&
      p?.deal === "Buy" &&
      ["Mortgage", "ROI"].includes(tool)
    )
      values.Purchase = p.price;
    try {
      return say(
        "Estimate · PKR or stated units. Unentered costs excluded. Check your assumptions.",
        {
          result: { ...values, ...calculate(tool, values) },
          link: "/calculators?tool=" + tool,
        },
      );
    } catch {
      return say("Enter your assumptions to calculate an estimate.", {
        link:
          "/calculators?tool=" +
          (/roi/.test(t)
            ? "ROI"
            : /mao/.test(t)
              ? "MAO"
              : /convert/.test(t)
                ? "Area"
                : /construction/.test(t)
                  ? "Construction"
                  : "Mortgage"),
      });
    }
  }
  for (let [pattern, kind] of [
    ["alert", "Alert"],
    ["save search", "Search"],
    ["unsave|remove saved", "Remove"],
    ["save|محفوظ", "Save"],
    ["visit|appointment", "Visit"],
    ["inquiry|message", "Inquiry"],
    ["callback", "Callback"],
    ["review", "Review"],
    ["ticket", "Ticket"],
    ["update profile", "Profile"],
  ]) {
    if (new RegExp(pattern).test(t))
      return p || ["Ticket", "Search", "Alert", "Profile"].includes(kind)
        ? say("Review and confirm before submitting.", {
            action: {
              kind,
              target: p?.id,
              filters: mem.filters || ctx.filters,
            },
          })
        : missing();
  }
  if (/open.*3d|walkthrough/.test(t) && p)
    return p.model
      ? say("Open the 3D walkthrough on this listing.", {
          link: "/property/" + p.id,
        })
      : say("No model available.");
  if (
    explicit ||
    /details|information|iski|this property|price of|تفصیل/.test(t)
  )
    return p ? say(p.description, { cards: [p.id] }) : missing();
  let base = /new search|clear|reset filters/.test(t)
      ? {}
      : Object.keys(ctx.filters || {}).length
        ? ctx.filters
        : mem.filters || {},
    f = parse(q, base),
    offline = false;
  if (
    JSON.stringify(f) === JSON.stringify(base) &&
    !/(find|show|search|dikhao|دکھا)/.test(t)
  ) {
    let a = await provider(q);
    offline = a === false;
    if (a) f = parse(a, base);
    if (JSON.stringify(f) === JSON.stringify(base))
      return say(
        (offline ? "Provider unavailable. " : "") +
          "Try a city, budget or property type. You can also use manual search.",
        { link: "/buy" },
      );
  }
  let found = search(rows, f)
    .slice(0, 20)
    .map((x) => x.id);
  return say(
    found.length
      ? ur
        ? "یہ پراپرٹیز ملیں۔"
        : roman
          ? "Yeh properties mili hain."
          : "Matching listings · asking prices"
      : ur
        ? "کوئی نتیجہ نہیں ملا۔"
        : "No matches. Try another area or budget.",
    {
      filters: f,
      ids: found,
      cards: found.slice(0, 4),
      link: "/map?" + new URLSearchParams(f),
    },
  );
}
