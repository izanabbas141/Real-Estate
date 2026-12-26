import { expect, test, type Page } from "@playwright/test";
const PW = "makanmap-demo-2026";
const ask = async (p: Page, t: string) => { const b = p.getByLabel("Message MakanMap AI"); await b.fill(t); await b.press("Enter"); await expect(p.getByLabel("Good reply").last()).toBeVisible({ timeout: 20000 }); await expect(p.getByText("Thinking")).toHaveCount(0); };
const login = async (p: Page, who: string, next = "/dashboard") => { await p.goto(`/login?next=${next}`); await p.getByLabel("Email").fill(`${who}@demo.makanmap.test`); await p.getByLabel("Password").fill(PW); await p.locator("main").getByRole("button", { name: "Sign in" }).click(); await p.waitForURL((u) => u.pathname === next); };

test("Roman Urdu search to a confirmed visit", async ({ page, browser }) => {
  const errors: string[] = []; page.on("pageerror", (e) => errors.push(e.message));
  await login(page, "buyer", "/buy");
  await page.getByRole("button", { name: "Open MakanMap AI" }).click();
  await ask(page, "Islamabad mein 2 crore tak 5 Marla ka ghar dikhao, 3 bedrooms ke saath");
  // Chat filters drive the page, URL, count and map together
  await expect(page).toHaveURL(/city=Islamabad/); await expect(page.getByTestId("count")).toHaveText("2 properties"); await expect(page.locator("main .leaflet-marker-icon")).not.toHaveCount(0);
  await ask(page, "In dono properties ko compare karo"); await expect(page.getByRole("dialog").getByRole("link", { name: "Full comparison" })).toBeVisible();
  await page.goto("/property/101"); await page.getByRole("button", { name: "Open MakanMap AI" }).click();
  await ask(page, "Take me to the kitchen");
  await expect(page.getByTestId("viewer")).toHaveAttribute("data-room", "kitchen"); await expect(page.getByText("Viewer confirmed")).toBeVisible();
  await ask(page, "Monthly rent 80,000 hai, rental yield calculate karo"); await expect(page.getByTestId("calc-result").last()).toContainText("4.8%");
  await ask(page, "Is property ki visit kal 5 baje"); const card = page.getByTestId("confirm").last(); await expect(card).toContainText("5:00 pm"); await expect(card).toContainText("Ayesha Demo");
  await card.getByRole("button", { name: "Confirm" }).click(); await expect(card).toContainText("not booked until");
  await page.goto("/dashboard"); await expect(page.locator("[data-request]").first()).toContainText("Waiting for the agent");
  const a = await (await browser.newContext()).newPage(); await login(a, "agent", "/agent"); await a.getByRole("button", { name: "Confirm visit" }).first().click(); await expect(a.locator("[data-request]").first()).toContainText("Confirmed");
  await page.reload(); await expect(page.locator("[data-request]").first()).toContainText("Confirmed by the agent"); expect(errors).toEqual([]);
});
test("the same journey without AI", async ({ page }) => {
  await page.goto("/"); await page.getByRole("combobox", { name: "City" }).selectOption("Lahore"); await page.getByRole("button", { name: "Search", exact: true }).click();
  await expect(page).toHaveURL(/\/buy\?city=Lahore/); const n = await page.getByTestId("count").innerText();
  await page.getByRole("button", { name: "Compare", exact: true }).first().click(); await page.getByRole("button", { name: "Compare", exact: true }).first().click();
  await page.getByRole("link", { name: "Stone and timber house, Phase 6" }).click(); await expect(page.getByRole("heading", { level: 1 })).toHaveText("Stone and timber house, Phase 6"); await page.goBack(); await expect(page.getByTestId("count")).toHaveText(n);
  await page.getByRole("complementary", { name: "Compare tray" }).getByRole("link", { name: "Compare" }).click(); await page.getByLabel("What matters most to you?").selectOption("Asking price"); await expect(page.getByText("On asking price alone")).toBeVisible();
  await page.goto("/property/104"); await page.getByLabel("Monthly rent (PKR)").fill("500,000"); await page.getByRole("button", { name: "Calculate" }).first().click(); await expect(page.getByTestId("calc-result")).toContainText("3.24%");
  await page.getByRole("button", { name: "Explore in 3D" }).click(); await page.getByRole("combobox", { name: "Floor" }).selectOption("first"); await page.getByRole("combobox", { name: "Room" }).selectOption("master"); await expect(page.getByTestId("viewer")).toHaveAttribute("data-room", "master");
  await page.getByRole("button", { name: "Request a visit" }).first().click(); await expect(page).toHaveURL(/login\?next=%2Fproperty%2F104/);
});
test("project viewer and layout switch", async ({ page }) => {
  await page.goto("/projects/prj-margalla-heights"); await page.getByRole("button", { name: "Open MakanMap AI" }).click();
  await ask(page, "Show me the 2-bedroom apartment"); await expect(page.getByTestId("viewer")).toHaveAttribute("data-model", "mh-two-bed"); await expect(page.locator("tr.bg-gold\\/20")).toContainText("Two-bedroom");
  await ask(page, "Show me the fifth floor"); await expect(page.getByText("Viewer did not change")).toBeVisible();
});
test("no matches, chips, clear all, missing coordinates and photos", async ({ page }) => {
  await page.goto("/buy?city=Peshawar&maximum_price=100"); await expect(page.getByText("No listing matches all of that")).toBeVisible(); await expect(page.getByText("Your filters are unchanged")).toBeVisible();
  await page.goto("/buy?city=Peshawar"); await expect(page.getByText("no published map location")).toBeVisible(); await page.getByRole("button", { name: "Clear all" }).click(); await expect(page).toHaveURL(/\/buy$/);
  await page.goto("/property/112"); await expect(page.getByText("No photos published yet")).toBeVisible(); await page.goto("/property/119"); await expect(page.getByText("no longer available", { exact: false })).toBeVisible(); expect((await page.goto("/property/120"))!.status()).toBe(404);
});
test("chat history survives reload and can be deleted", async ({ page }) => {
  await page.goto("/assistant"); await ask(page, "How do I request a visit?"); await page.reload(); await expect(page.getByTestId("reply")).toBeVisible(); page.on("dialog", (d) => d.accept()); await page.getByLabel("Delete chat history").click(); await expect(page.getByText("Assalam-o-Alaikum")).toBeVisible(); await page.reload(); await expect(page.getByTestId("reply")).toHaveCount(0);
});
test("API refuses cross-site, signed-out and oversized writes; open redirect is blocked", async ({ request, page, baseURL }) => {
  const post = (u: string, data: unknown, origin = baseURL!) => request.post(u, { data, headers: { origin } });
  expect((await post("/api/actions/save_property", { property_id: 101 }, "https://evil.test")).status()).toBe(403); expect((await post("/api/actions/save_property", { property_id: 101 })).status()).toBe(401); expect((await post("/api/ai/tools/save-property", { property_id: 101 })).status()).toBe(404); expect((await post("/api/ai/chat", { message: "x".repeat(70000), page: {} })).status()).toBe(400);
  expect(await (await post("/api/ai/tools/calculate-rental-yield", { purchase_price: 2e7, monthly_rent: 8e4 })).json()).toMatchObject({ ok: true });
  await page.goto("/login?next=//evil.test"); await page.getByLabel("Email").fill("other@demo.makanmap.test"); await page.getByLabel("Password").fill(PW); await page.locator("main").getByRole("button", { name: "Sign in" }).click(); await page.waitForURL("**/dashboard");
});
test("mobile map shows pins and exploded view clears the room", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 }); await page.goto("/buy?city=Islamabad"); await page.getByRole("button", { name: "Map", exact: true }).click(); await expect(page.locator(".pin").first()).toBeInViewport();
  await page.goto("/property/101"); await page.getByRole("button", { name: "Explore in 3D" }).click(); await page.getByRole("combobox", { name: "Room" }).selectOption("kitchen"); await page.getByRole("button", { name: "Exploded" }).click(); await expect(page.getByTestId("viewer")).toHaveAttribute("data-room", "");
});
for (const w of [360, 390, 768, 1024, 1440]) test(`no sideways overflow at ${w}px`, async ({ page }) => {
  await page.setViewportSize({ width: w, height: 800 }); const bad: string[] = [];
  for (const u of ["/", "/buy", "/rent", "/commercial", "/property/104", "/projects", "/projects/prj-margalla-heights", "/compare?ids=101,102", "/wishlist", "/calculators", "/assistant", "/login", "/agents", "/help", "/about"]) { const r = await page.goto(u, { waitUntil: "load" }); if (r!.status() !== 200) bad.push(`${u}: HTTP ${r!.status()}`); const o = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth); if (o > 0) bad.push(`${u}: ${o}`); }
  expect(bad).toEqual([]);
});
