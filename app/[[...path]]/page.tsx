import Site from "../site";
export async function generateMetadata({ params }: any) {
  let p = (await params).path || [];
  return {
    title: (p.join(" · ") || "Exceptional homes") + " | MakanMap Pakistan",
    robots: {
      index: ![
        "dashboard",
        "admin",
        "agent-dashboard",
        "login",
        "wishlist",
        "ai",
        "list",
      ].includes(p[0]),
    },
    alternates: process.env.APP_URL
      ? { canonical: process.env.APP_URL + "/" + p.join("/") }
      : undefined,
  };
}
export default function Page() {
  return <Site />;
}
