export default function sitemap() {
  return process.env.APP_URL
    ? [
        "",
        "buy",
        "rent",
        "projects",
        "cities",
        "agents",
        "about",
        "contact",
        "help",
        "insights",
        "calculators",
      ].map((p) => ({ url: process.env.APP_URL + "/" + p }))
    : [];
}
