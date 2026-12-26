import { chromium } from "playwright";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || undefined,
  args: ["--no-sandbox", "--enable-unsafe-swiftshader", "--no-proxy-server"],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.on("pageerror", (e) => console.error(e.message));
const base = process.env.BASE || "http://127.0.0.1:3111";
page.setDefaultTimeout(8000);
let failures = [];
page.on("pageerror", (e) => failures.push(e.message));
await page.route("https://tile.openstreetmap.org/**", (r) => r.abort());
await page.emulateMedia({ reducedMotion: "reduce" });
try {
  await page.goto(base + "/login");
  await page.locator(".demo").waitFor({ state: "attached" });
  await page.locator("main [name=email]").fill("agent@example.test");
  await page.locator("[name=pass]").fill("MakanDemo!26");
  await page.getByText("Continue").click();
  await page.waitForURL("**/dashboard");
  const routes = [
    "",
    "buy",
    "rent",
    "commercial",
    "property/105",
    "projects",
    "project/p1",
    "cities",
    "map",
    "ai",
    "compare",
    "wishlist",
    "agents",
    "list",
    "about",
    "contact",
    "insights",
    "login",
    "dashboard",
    "agent-dashboard",
  ];
  for (let path of routes) {
    await page.goto(base + "/" + path, { waitUntil: "domcontentloaded" });
    await page.locator(".demo").waitFor({ state: "attached" });
    await page.evaluate(() => document.fonts.ready);
    for (let width of [1440, 1024, 768, 390, 360]) {
      await page.setViewportSize({ width, height: width === 1440 ? 900 : 816 });
      await page.waitForTimeout(70);
      let overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - innerWidth,
      );
      if (overflow > 1)
        failures.push(path + " " + width + " overflow " + overflow);
      if (path === "map" && width === 1440) {
        await page.locator(".marker").first().waitFor();
        const matched = await page.evaluate(() =>
          Array.from(document.querySelectorAll("[data-ids]"))
            .flatMap((el) => el.dataset.ids.split(","))
            .every((id) => document.getElementById("p" + id)),
        );
        if (!matched) failures.push("Marker mismatch");
      }
      if (
        [1440, 390].includes(width) &&
        ["", "property/105", "map", "ai", "dashboard"].includes(path)
      )
        await page.screenshot({
          path:
            (process.env.SHOTS || "/tmp") +
            "/" +
            (path.replace("/", "") || "home") +
            width +
            ".png",
        });
    }
    console.log(path, "checked");
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(base + "/property/105");
  await page.locator(".canvas canvas").waitFor();
  await page.locator(".launcher").click();
  page.once("dialog", (d) => d.accept());
  await page.locator(".chat").getByText("Clear", { exact: true }).click();
  await page.waitForTimeout(400);
  await page.locator(".chat input").fill("Take me to the kitchen");
  await page.locator(".chat input").press("Enter");
  await page.getByText("Viewer applied the selection.").last().waitFor();
  await page.screenshot({
    path: (process.env.SHOTS || "/tmp") + "/viewer.png",
  });
  await page.getByLabel("Close chat").click();
  await page.getByText("Request visit").click();
  await page.locator("dialog input").fill("2035-05-05T14:00");
  await page.locator("dialog").getByText("Review", { exact: true }).click();
  await page.locator("dialog").getByText("Confirm", { exact: true }).click();
  await page.getByText(/Visit requested/).waitFor();
  console.log("Flow passed", failures);
  if (failures.length) process.exitCode = 1;
} catch (e) {
  console.error(e, (await page.locator("body").innerText()).slice(-650));
  process.exitCode = 1;
} finally {
  await browser.close();
}
