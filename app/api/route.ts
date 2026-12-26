import { NextRequest, NextResponse } from "next/server";
import { sql, demo, uid, hash, password } from "../../lib/db";
import { respond } from "../../lib/chat";
import { calculate, schema, arv } from "../../lib/core";
import { z } from "zod";
import sharp from "sharp";
const limits = new Map<string, number>();
const fail = (m = "Permission denied"): never => {
  throw Error(m);
};
const cookie = {
  httpOnly: true,
  sameSite: "lax" as const,
  path: "/",
  secure: process.env.APP_URL?.startsWith("https") || false,
  maxAge: 604800,
};
async function session(req: NextRequest) {
  let token = hash(req.cookies.get("mm")?.value || "");
  let [user] = await sql(
    "select a.id,a.role,a.email,a.name,a.verified from accounts a join sessions s on a.id=s.actor where s.token=$1 and s.expires>now() and a.role!='disabled'",
    token,
  );
  return { token, user };
}
export async function GET(req: NextRequest) {
  let { user } = await session(req);
  let [r] = await sql(
    "select * from media where id=$1 and (actor=$2 or $3 or (kind!='document' and exists(select 1 from listings where status='Published' and info->>media.kind=media.id)))",
    req.nextUrl.searchParams.get("file"),
    user?.id || "",
    user?.role === "admin",
  );
  return r
    ? new Response(new Uint8Array(r.bytes), {
        headers: {
          "Content-Type": r.mime,
          "Cache-Control": "private, no-store",
          "X-Content-Type-Options": "nosniff",
        },
      })
    : new Response(null, { status: 404 });
}
export async function POST(req: NextRequest) {
  let id = uid(),
    op = "unknown";
  try {
    if (
      req.headers.get("origin") &&
      new URL(req.headers.get("origin")!).host !==
        (process.env.APP_URL
          ? new URL(process.env.APP_URL).host
          : req.headers.get("host"))
    )
      fail();
    if (
      !req.headers.has("x-makan") ||
      +(req.headers.get("content-length") || 0) > 6000000
    )
      fail("Invalid request or file too large");
    let b = await req.json();
    op = z.string().max(32).parse(b.op);
    let key =
        (req.headers.get("x-real-ip") || "local") +
        Math.floor(Date.now() / 60000) +
        op,
      count = (limits.get(key) || 0) + 1;
    if (limits.size > 5000) limits.clear();
    limits.set(key, count);
    if (count > (op === "load" ? 600 : op === "login" ? 15 : 90))
      fail("Try again in a minute");
    let { token, user } = await session(req),
      admin = user?.role === "admin",
      guest = req.cookies.get("guest")?.value || uid(),
      actor = user?.id || "guest:" + hash(guest);
    function send(data: any = {}, session?: string) {
      let res = NextResponse.json({ id, ...data });
      if (!req.cookies.has("guest")) res.cookies.set("guest", guest, cookie);
      if (session !== undefined) res.cookies.set("mm", session, cookie);
      console.info({ id, op, status: "ok" });
      return res;
    }
    async function log(kind: string, target: string, body: any, rid = uid()) {
      await sql(
        "insert into records(id,actor,target,kind,body) values($1,$2,$3,$4,$5)",
        rid,
        actor,
        target,
        kind,
        body,
      );
      return rid;
    }
    if (op === "logout") {
      await sql("delete from sessions where token=$1", token);
      return send({}, "");
    }
    if (["login", "register", "recover", "verify", "reset"].includes(op)) {
      let email = z.email().max(200).parse(b.email.toLowerCase().trim()),
        [a] = await sql("select * from accounts where email=$1", email);
      let pass = ["recover", "verify"].includes(op)
        ? ""
        : z.string().min(8).max(128).parse(b.pass);
      if (op === "login") {
        if (!a || a.role === "disabled" || a.pass !== password(pass, a.id))
          fail("Check your credentials");
        if (!a.verified) fail("Verify email first or request recovery");
        let session = uid();
        await sql(
          "insert into sessions values($1,$2,now()+interval '7 days')",
          hash(session),
          a.id,
        );
        return send({}, session);
      }
      if (op === "register" || op === "recover") {
        if (!demo && !process.env.MAIL_WEBHOOK)
          fail("Email delivery is not configured");
        let code = uid(),
          aid = uid();
        if (op === "register") {
          if (a) fail("Account exists. Use recovery.");
          await sql(
            "insert into accounts(id,email,pass,name,code,expires) values($1,$2,$3,$4,$5,now()+interval '15 minutes')",
            aid,
            email,
            password(pass, aid),
            z.string().trim().min(2).max(80).parse(b.name),
            hash(code),
          );
        } else if (a)
          await sql(
            "update accounts set code=$1,expires=now()+interval '15 minutes' where id=$2",
            hash(code),
            a.id,
          );
        if (!demo && (a || op === "register")) {
          let r = await fetch(process.env.MAIL_WEBHOOK!, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: "Bearer " + process.env.MAIL_TOKEN,
            },
            body: JSON.stringify({ email, code }),
            signal: AbortSignal.timeout(6000),
          });
          if (!r.ok) fail("Email provider unavailable");
        }
        return send({ code: demo ? code : undefined });
      }
      let [v] = await sql(
        "update accounts set verified=true,code=null,pass=coalesce($3,pass) where email=$1 and code=$2 and expires>now() returning id",
        email,
        hash(b.code),
        op === "reset" && a ? password(pass, a.id) : null,
      );
      if (!v) fail("Invalid or expired code");
      await sql("delete from sessions where actor=$1", v.id);
      return send();
    }
    if (op === "calculate" && b.tool !== "ARV")
      return send({ result: calculate(b.tool, b.values) });
    let all = (
      await sql(
        "select l.*,a.name from listings l join accounts a on a.id=l.owner_id where status='Published' or owner_id=$1 or $2 order by updated desc,id",
        actor,
        admin,
      )
    ).map((x) => ({
      ...x.info,
      document: x.owner_id === actor || admin ? x.info.document : undefined,
      id: x.id,
      status: x.status,
      owner: x.owner_id,
      agent: x.name,
      date: String(
        x.updated instanceof Date ? x.updated.toISOString() : x.updated,
      ).slice(0, 10),
    }));
    let rows = all.filter((x) => x.status === "Published"),
      projects = (await sql("select * from projects")).map((x) => ({
        ...x.info,
        id: x.id,
      })),
      knowledge = await sql("select * from knowledge"),
      agents = await sql(
        "select id,name,verified from accounts where role='agent'",
      );
    async function valuation(subject: string, values: any) {
      let p = rows.find((x) => x.id === subject && x.deal === "Buy");
      if (!p) fail("Select a published purchase listing");
      let sold = await sql(
        "select distinct on (listing) listing,price,evidence from observations where kind='sold' and evidence is not null and price>0 and observed between current_date-365 and current_date order by listing,observed desc",
      );
      return arv(
        p,
        rows
          .filter((x) => x.deal === "Buy")
          .map((x) => {
            let sale = sold.find((y) => y.listing === x.id);
            return { ...x, sale: sale?.price, evidence: sale?.evidence };
          }),
        values,
      );
    }
    if (op === "calculate")
      return send({ result: await valuation(b.values.subject, b.values) });
    let history = (
      await sql(
        "select body from records where actor=$1 and kind='Chat' order by created desc limit 30",
        actor,
      )
    )
      .map((x) => x.body)
      .reverse();
    if (op === "load")
      return send({
        demo,
        user,
        agents,
        rows,
        projects,
        knowledge,
        history,
        provider: !!(process.env.AI_URL && process.env.AI_KEY),
        owned: all.filter((x) => admin || x.owner === actor),
        users: admin
          ? await sql("select id,name,email,role from accounts")
          : [],
        records: user
          ? await sql(
              "select id,target,kind,body,state,created from records where kind!='Chat' and (actor=$1 or ($2 and kind in ('Ticket','Newsletter','Audit','Feedback')) or (kind in ('Inquiry','Callback','Visit','Review') and target in(select id from listings where owner_id=$1))) order by created desc",
              actor,
              admin,
            )
          : [],
      });
    if (op === "clear") {
      await sql("delete from records where actor=$1 and kind='Chat'", actor);
      return send();
    }
    if (op === "chat") {
      let q = z.string().trim().min(1).max(600).parse(b.q),
        mem = Object.assign(
          {},
          ...history.map((x) => ({
            ...(x.ids ? { ids: x.ids } : {}),
            ...(x.filters ? { filters: x.filters } : {}),
          })),
        );
      let ctx = z
        .object({
          path: z.string().optional(),
          id: z.string().max(100).optional(),
          project: z.string().max(100).optional(),
          filters: z
            .record(
              z.string().max(40),
              z.union([z.string().max(160), z.number()]),
            )
            .optional(),
        })
        .parse(b.ctx || {});
      let result = await respond(
        q,
        ctx,
        mem,
        rows,
        projects,
        knowledge,
        agents,
      );
      if ((result as any).valuation) {
        let estimate = await valuation((result as any).valuation, {});
        Object.assign(result, {
          text: estimate["ARV range"],
          result: estimate,
        });
      }
      await log("Chat", "", result);
      if (req.headers.get("accept") === "application/x-ndjson") {
        let enc = new TextEncoder(),
          body = new ReadableStream({
            start(controller) {
              for (let chunk of result.text.match(/.{1,32}/gs) || [])
                controller.enqueue(
                  enc.encode(JSON.stringify({ chunk }) + "\n"),
                );
              controller.enqueue(
                enc.encode(JSON.stringify({ id, result }) + "\n"),
              );
              controller.close();
            },
          });
        let res = new NextResponse(body, {
          headers: {
            "Content-Type": "application/x-ndjson",
            "Cache-Control": "no-store",
          },
        });
        if (!req.cookies.has("guest")) res.cookies.set("guest", guest, cookie);
        return res;
      }
      return send({ result });
    }
    if (op === "ack") {
      let out = await sql(
        "update records set body=jsonb_set(body,'{text}',to_jsonb($3::text)) where actor=$1 and kind='Chat' and body->'viewer'->>'request'=$2 and body->>'text'='Waiting for viewer' returning id",
        actor,
        b.request,
        b.ok
          ? "Viewer applied the selection."
          : "Scene unavailable or changed.",
      );
      if (!out.length) fail("Stale viewer response");
      return send();
    }
    if (op === "feedback" || op === "newsletter") {
      await log(op === "feedback" ? "Feedback" : "Newsletter", "", {
        value:
          op === "feedback"
            ? z.enum(["Helpful", "Unhelpful"]).parse(b.value)
            : z.email().parse(b.value),
      });
      return send();
    }
    if (!user) fail("Sign in first");
    if (op === "upload") {
      let kind = z.enum(["photo", "plan", "model", "document"]).parse(b.kind);
      let bytes: Buffer = Buffer.from(b.data, "base64"),
        mime = "image/webp";
      if (!bytes.length || bytes.length > 4194304) fail("Maximum 4 MB");
      if (kind === "model") {
        if (
          bytes.toString("ascii", 0, 4) !== "glTF" ||
          bytes.readUInt32LE(4) !== 2 ||
          bytes.readUInt32LE(8) !== bytes.length
        )
          fail("Expected binary GLB 2");
        let meta = JSON.parse(
          bytes.toString("utf8", 20, 20 + bytes.readUInt32LE(12)),
        );
        if (
          !meta.scenes?.length ||
          /"uri"\s*:/.test(JSON.stringify(meta)) ||
          meta.extensionsRequired?.length
        )
          fail("Only standalone uncompressed models supported");
        mime = "model/gltf-binary";
      } else {
        let img = sharp(bytes, { limitInputPixels: 16000000 });
        if (!["png", "jpeg"].includes((await img.metadata()).format))
          fail("Use JPEG or PNG");
        bytes = await img.rotate().webp().toBuffer();
      }
      await sql(
        "insert into media values($1,$2,$3,$4,$5)",
        id,
        actor,
        kind,
        mime,
        bytes,
      );
      return send();
    }
    if (op === "prepare" || op === "confirm" || op === "cancel") {
      let a = b.action;
      if (op !== "prepare") {
        let [stored] = await sql(
          "delete from pending where actor=$1 and id=$2 and expires>now() returning action",
          actor,
          b.pending,
        );
        if (!stored) fail("Expired or already processed");
        if (op === "cancel") return send();
        a = stored.action;
      }
      let kind = z
          .enum([
            "Save",
            "Remove",
            "Alert",
            "Search",
            "Inquiry",
            "Visit",
            "Callback",
            "Review",
            "Ticket",
            "Profile",
            "Submit",
            "Archive",
            "Publish",
            "Reject",
            "Verify",
            "Role",
            "Respond",
            "Project",
            "Delete",
          ])
          .parse(a.kind),
        target = z
          .string()
          .max(100)
          .parse(a.target || ""),
        msg = z
          .string()
          .trim()
          .max(1500)
          .parse(a.message || "");
      let p = all.find((x) => x.id === target);
      if (kind === "Search" || kind === "Alert")
        a.filters = z
          .record(
            z.string().max(35),
            z.union([z.string().max(150), z.number()]),
          )
          .parse(a.filters || {});
      if (
        kind === "Visit" ||
        kind === "Inquiry" ||
        kind === "Callback" ||
        kind === "Review"
      )
        a.time = kind === "Visit" ? z.string().parse(a.time) : undefined;
      if (
        ["Save", "Inquiry", "Visit", "Callback", "Review"].includes(kind) &&
        p?.status !== "Published"
      )
        fail("Listing unavailable");
      if (
        ["Publish", "Reject", "Verify", "Role", "Project"].includes(kind) &&
        !admin
      )
        fail();
      if (
        ["Publish", "Reject", "Verify", "Archive"].includes(kind) &&
        (!p || (!admin && p.owner !== actor))
      )
        fail();
      if (
        ["Profile", "Ticket", "Review", "Inquiry", "Verify"].includes(kind) &&
        msg.length < 2
      )
        fail("Enter details");
      if (
        kind === "Visit" &&
        (!/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(a.time) ||
          !(Date.parse(a.time + ":00+05:00") > Date.now()))
      )
        fail("Choose a future time in Pakistan");
      if (kind === "Submit") {
        if (target && p?.owner !== actor) fail();
        a.info = schema.parse(a.info);
        if ((a.info.lat == null) !== (a.info.lng == null))
          fail("Supply both coordinates or neither");
        for (let k of ["photo", "document", "plan", "model"])
          if (
            a.info[k] &&
            !(
              await sql(
                "select id from media where actor=$1 and id=$2 and kind=$3",
                actor,
                a.info[k],
                k,
              )
            ).length
          )
            fail();
      }
      if (kind === "Project") {
        a.info = z
          .object({
            title: z.string(),
            developer: z.string(),
            city: z.string(),
            status: z.string(),
            progress: z.string(),
            completion: z.string(),
            plan: z.string(),
            amenities: z.string(),
            approval: z.string().optional(),
            possession: z.string(),
            units: z
              .array(
                z.object({
                  type: z.string(),
                  price: z.number().positive(),
                  beds: z.number(),
                  sqft: z.number(),
                  floor: z.string(),
                }),
              )
              .min(1),
            model: z.literal("sample").optional(),
            image: z.number().optional(),
          })
          .parse(a.info);
        if (!demo && (a.info.image != null || a.info.model)) fail();
      }
      if (kind === "Respond") {
        let [r] = await sql(
          "select * from records where id=$1 and kind in ('Visit','Inquiry','Callback','Ticket')",
          target,
        );
        if (
          !r ||
          (!admin && !all.some((x) => x.id === r.target && x.owner === actor))
        )
          fail();
        if (!["Accepted", "Declined", "Resolved"].includes(msg)) fail();
      }
      if (op === "prepare") {
        let summary = {
          ...a,
          snapshot: p ? hash(JSON.stringify(p)) : undefined,
          listing: p?.title,
          recipient: ["Visit", "Inquiry", "Callback"].includes(kind)
            ? p.agent
            : "MakanMap",
          email: user.email,
        };
        await sql(
          "insert into pending values($1,$2,$3,now()+interval '10 minutes')",
          id,
          actor,
          summary,
        );
        return send({ summary });
      }
      if (a.snapshot && (!p || hash(JSON.stringify(p)) !== a.snapshot))
        fail("Listing changed. Review again.");
      if (kind === "Remove")
        await sql(
          "delete from records where actor=$1 and target=$2 and kind='Save'",
          actor,
          target,
        );
      else if (kind === "Delete")
        await sql(
          "delete from records where actor=$1 and id=$2 and kind in ('Alert','Search','Review')",
          actor,
          target,
        );
      else if (kind === "Profile")
        await sql(
          "update accounts set name=$1 where id=$2",
          msg.slice(0, 80),
          actor,
        );
      else if (kind === "Role") {
        if (actor === target) fail();
        await sql(
          "update accounts set role=$1 where id=$2",
          z.enum(["user", "admin", "agent", "disabled"]).parse(msg),
          target,
        );
      } else if (kind === "Project")
        await sql(
          "insert into projects values($1,$2) on conflict(id) do update set info=excluded.info",
          target || id,
          a.info,
        );
      else if (kind === "Submit")
        await sql(
          "insert into listings(id,owner_id,status,info) values($1,$2,'Pending',$3) on conflict(id) do update set status='Pending',info=excluded.info,updated=current_date where listings.owner_id=$2",
          target || id,
          actor,
          a.info,
        );
      else if (kind === "Verify")
        await sql(
          "update listings set info=jsonb_set(info,'{verification}',to_jsonb($1::text)),updated=current_date where id=$2",
          msg,
          target,
        );
      else if (["Publish", "Reject", "Archive"].includes(kind))
        await sql(
          "update listings set status=$1,updated=current_date where id=$2",
          kind === "Publish"
            ? "Published"
            : kind === "Reject"
              ? "Rejected"
              : "Archived",
          target,
        );
      else if (kind === "Respond")
        await sql("update records set state=$1 where id=$2", msg, target);
      else {
        await log(
          kind,
          target,
          {
            email: user.email,
            message: msg,
            time: kind === "Visit" ? a.time : undefined,
            filters:
              kind === "Alert" || kind === "Search" ? a.filters : undefined,
          },
          id,
        );
        return send({ kind });
      }
      await log("Audit", target, { kind });
      return send({ kind });
    }
    return fail("Unknown request");
  } catch (e: any) {
    console.warn({ id, op, error: e.name });
    return NextResponse.json(
      {
        id,
        error:
          e instanceof z.ZodError
            ? "Check " +
              e.issues[0].path.join(" ") +
              " · " +
              e.issues[0].message
            : e.code === "23505"
              ? "Already recorded"
              : e.constructor === Error &&
                  !/sql|database|file|buffer|sharp/i.test(e.message)
                ? e.message.slice(0, 110)
                : "Request failed. Check input and service availability.",
      },
      { status: 400 },
    );
  }
}
