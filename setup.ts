import { setup, sql, db, password, demo, uid } from "./lib/db";
async function main() {
  await setup();
  if (process.argv.includes("seed")) {
    if (!demo) throw Error("Use MM_MODE=demo without DATABASE_URL");
    for (let role of ["agent", "admin", "user"])
      await sql(
        "insert into accounts(id,email,pass,name,role,verified) values($1,$2,$3,$4,$1,true) on conflict do nothing",
        role,
        role + "@example.test",
        password("MakanDemo!26", role),
        role === "agent" ? "Sara Khan" : role,
      );
    for (let [
      i,
      [title, city, area, type, deal, price, size, beds, lat, lng, image],
    ] of (
      [
        [
          "Margalla Garden House",
          "Islamabad",
          "F-7",
          "House",
          "Buy",
          20000000,
          5,
          3,
          33.722,
          73.055,
          0,
        ],
        [
          "Cedar House",
          "Islamabad",
          "F-7",
          "House",
          "Buy",
          18500000,
          5,
          3,
          33.715,
          73.049,
          1,
        ],
        [
          "The Courtyard Villa",
          "Lahore",
          "DHA Phase 6",
          "House",
          "Buy",
          38500000,
          10,
          4,
          31.469,
          74.456,
          4,
        ],
        [
          "Sea View Penthouse",
          "Karachi",
          "DHA",
          "Penthouse",
          "Rent",
          245000,
          8,
          3,
          24.79,
          67.06,
          2,
        ],
        [
          "Garden Residences",
          "Rawalpindi",
          "Bahria Town",
          "Apartment",
          "Buy",
          11800000,
          5,
          3,
          33.532,
          73.104,
          3,
        ],
        [
          "Gulgasht House",
          "Multan",
          "Gulgasht",
          "House",
          "Rent",
          85000,
          7,
          3,
          30.22,
          71.47,
          1,
        ],
        [
          "Canal Office",
          "Faisalabad",
          "Canal Road",
          "Office",
          "Rent",
          100000,
          4,
          0,
          31.42,
          73.12,
          3,
        ],
        [
          "Hayatabad Villa",
          "Peshawar",
          "Hayatabad",
          "Villa",
          "Buy",
          42000000,
          12,
          5,
          33.98,
          71.44,
          4,
        ],
        [
          "Park Apartment",
          "Islamabad",
          "F-11",
          "Apartment",
          "Buy",
          14000000,
          5,
          3,
          33.68,
          72.99,
          2,
        ],
        [
          "The Terrace",
          "Islamabad",
          "F-10",
          "Apartment",
          "Buy",
          12800000,
          4,
          3,
          33.69,
          73.01,
          3,
        ],
        [
          "Market Shop",
          "Lahore",
          "Gulberg",
          "Shop",
          "Buy",
          9500000,
          2,
          0,
          null,
          null,
          null,
        ],
        [
          "Archived Home",
          "Lahore",
          "DHA",
          "House",
          "Buy",
          9000000,
          5,
          2,
          null,
          null,
          null,
        ],
      ] as any[][]
    ).entries()) {
      await sql(
        "insert into listings values($1,'agent',$2,$3,current_date) on conflict do nothing",
        String(105 + i),
        i === 11 ? "Archived" : "Published",
        {
          title,
          city,
          area,
          type,
          deal,
          price,
          sqft: size * 225,
          beds,
          baths: beds + 1,
          lat,
          lng,
          image,
          model: i < 3 ? "sample" : null,
          verification: i % 2 === 0 ? "Sample floor area reviewed" : "",
          furnished: i % 2 ? "Yes" : "No",
          possession: "Ready",
          amenities: "Parking, terrace",
          nearby: "Local market and park",
          description:
            "An illustrative " +
            size +
            " Marla " +
            type.toLowerCase() +
            " with a shaded terrace overlooking the neighbourhood.",
        },
      );
    }
    await sql(
      "insert into projects values($1,$2) on conflict do nothing",
      "p1",
      {
        title: "Margalla Heights",
        city: "Islamabad",
        developer: "Example Developments",
        status: "Under construction",
        possession: "Planned",
        progress: "60% · Dec 2026",
        completion: "Q4 2027",
        plan: "20% reservation, 60% during construction, 20% at handover",
        amenities: "Lobby, parking",
        model: "sample",
        image: 3,
        units: [
          {
            type: "Studio",
            beds: 0,
            sqft: 560,
            price: 6500000,
            floor: "Ground",
          },
          {
            type: "2-bedroom",
            beds: 2,
            sqft: 1125,
            price: 13000000,
            floor: "First",
          },
        ],
      },
    );
  }
  if (process.argv[2] === "admin" && process.argv[3])
    await sql(
      "update accounts set role='admin' where verified and email=$1",
      process.argv[3],
    );
  await (db().close?.() ?? db().end?.());
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
