import { dateOnly, estimateHarvestKg, todayIso } from "@farmer/shared";
import { PrismaClient, type Unit } from "@prisma/client";
import { loadConfig } from "../config.js";
import { reindexProducts } from "../lib/indexer.js";
import { importMandiCsv } from "../lib/mandi-import.js";
import { createSearch } from "../lib/search.js";
import { adviceSeed } from "./advice.js";
import { catalog } from "./catalog.js";
import { maharashtraMandiCsv } from "./mandis.js";

const prisma = new PrismaClient();
const config = loadConfig();

const users = [
  {
    phone: "9000000001",
    name: "Ramesh Patil",
    role: "farmer" as const,
    orgName: null,
    district: "Nashik",
    state: "Maharashtra",
  },
  {
    phone: "9000000002",
    name: "Priya Shah",
    role: "retailer" as const,
    orgName: "Priya Traders",
    district: "Pune",
    state: "Maharashtra",
  },
  {
    phone: "9000000003",
    name: "Anil Gupta",
    role: "wholesaler" as const,
    orgName: "Gupta Wholesale",
    district: "Indore",
    state: "Madhya Pradesh",
  },
  {
    phone: "9000000004",
    name: "Meera Iyer",
    role: "standards_body" as const,
    orgName: "Directorate of Marketing",
    district: "New Delhi",
    state: "Delhi",
  },
  {
    phone: "9000000005",
    name: "Suman Kulkarni",
    role: "farmer" as const,
    orgName: null,
    district: "Pune",
    state: "Maharashtra",
  },
];

function daysAgo(days: number) {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() - days);
  return dateOnly(date.toISOString().slice(0, 10));
}

function daysAhead(days: number) {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + days);
  return dateOnly(date.toISOString().slice(0, 10));
}

async function main() {
  for (const item of catalog) {
    await prisma.product.upsert({
      where: { slug: item.slug },
      create: {
        slug: item.slug,
        nameEn: item.nameEn,
        nameHi: item.nameHi,
        category: item.category,
        defaultUnit: item.defaultUnit,
        aliases: item.aliases,
        localNames: { create: item.localNames },
      },
      update: {
        nameEn: item.nameEn,
        nameHi: item.nameHi,
        category: item.category,
        defaultUnit: item.defaultUnit,
        aliases: item.aliases,
        localNames: { deleteMany: {}, create: item.localNames },
      },
    });
  }

  const production = process.env.NODE_ENV === "production";
  if (!production) {
    for (const user of users) {
      await prisma.user.upsert({
        where: { phone: user.phone },
        create: user,
        update: {
          name: user.name,
          role: user.role,
          orgName: user.orgName,
          district: user.district,
          state: user.state,
        },
      });
    }
  }
  const publisherPhone = production ? "0000000099" : "9000000004";
  if (production) {
    await prisma.user.upsert({
      where: { phone: publisherPhone },
      create: {
        phone: publisherPhone,
        name: "Reference desk",
        role: "standards_body",
        orgName: "Farmer market",
        district: "New Delhi",
        state: "Delhi",
      },
      update: { role: "standards_body" },
    });
  }

  for (const card of adviceSeed) {
    await prisma.advice.upsert({
      where: { slug: card.slug },
      create: {
        slug: card.slug,
        titleEn: card.titleEn,
        titleHi: card.titleHi,
        bodyEn: card.bodyEn,
        bodyHi: card.bodyHi,
        topic: card.topic,
        category: card.category,
        scales: [...card.scales],
        states: [...card.states],
      },
      update: {
        titleEn: card.titleEn,
        titleHi: card.titleHi,
        bodyEn: card.bodyEn,
        bodyHi: card.bodyHi,
        topic: card.topic,
        category: card.category,
        scales: [...card.scales],
        states: [...card.states],
      },
    });
  }

  const onion = await prisma.product.findUniqueOrThrow({ where: { slug: "onion" } });
  const wheat = await prisma.product.findUniqueOrThrow({ where: { slug: "wheat" } });
  if (!production) {
  const ramesh = await prisma.user.findUniqueOrThrow({ where: { phone: "9000000001" } });
  const suman = await prisma.user.findUniqueOrThrow({ where: { phone: "9000000005" } });
  const holdings = [
    { farmerId: ramesh.id, product: onion, areaHectare: 1.2 },
    { farmerId: suman.id, product: wheat, areaHectare: 12 },
  ];
  for (const holding of holdings) {
    const estimatedKg = estimateHarvestKg(holding.product.slug, holding.product.category, holding.areaHectare);
    await prisma.farmerCrop.upsert({
      where: { farmerId_productId: { farmerId: holding.farmerId, productId: holding.product.id } },
      create: {
        farmerId: holding.farmerId,
        productId: holding.product.id,
        areaHectare: holding.areaHectare,
        estimatedKg,
      },
      update: { areaHectare: holding.areaHectare, estimatedKg },
    });
  }
  }

  const standards = await prisma.user.findUniqueOrThrow({ where: { phone: publisherPhone } });
  const products = await prisma.product.findMany();
  for (const product of products) {
    const count = await prisma.referencePrice.count({ where: { productId: product.id } });
    if (count > 0) continue;
    const seeded = catalog.find((item) => item.slug === product.slug);
    if (!seeded) continue;
    const rows: { price: number; unit: Unit; state: string | null; effectiveFrom: Date }[] = [
      {
        price: seeded.price,
        unit: seeded.defaultUnit,
        state: null,
        effectiveFrom: daysAgo(7),
      },
    ];
    if (product.slug === "onion") {
      rows.unshift({
        price: 26,
        unit: "kg",
        state: null,
        effectiveFrom: daysAgo(60),
      });
      rows.push({
        price: 34,
        unit: "kg",
        state: "Maharashtra",
        effectiveFrom: daysAgo(1),
      });
    }
    await prisma.referencePrice.createMany({
      data: rows.map((row) => ({
        productId: product.id,
        price: row.price,
        unit: row.unit,
        currency: "INR",
        state: row.state,
        effectiveFrom: row.effectiveFrom,
        setById: standards.id,
      })),
    });
  }

  if (!production) {
  const demandCount = await prisma.demand.count();
  if (demandCount === 0) {
    const retailer = await prisma.user.findUniqueOrThrow({ where: { phone: "9000000002" } });
    const wholesaler = await prisma.user.findUniqueOrThrow({ where: { phone: "9000000003" } });
    const wheat = await prisma.product.findUniqueOrThrow({ where: { slug: "wheat" } });
    await prisma.demand.createMany({
      data: [
        {
          buyerId: retailer.id,
          productId: onion.id,
          quantity: 500,
          unit: "kg",
          neededBy: daysAhead(14),
          deliveryDistrict: "Pune",
          deliveryState: "Maharashtra",
          note: "Red onions, sorted",
          variety: "Red",
          grade: "A",
          offeredPrice: 32,
        },
        {
          buyerId: wholesaler.id,
          productId: wheat.id,
          quantity: 20,
          unit: "tonne",
          neededBy: daysAhead(40),
          deliveryDistrict: "Indore",
          deliveryState: "Madhya Pradesh",
          note: "Fair average quality",
          variety: "Lokwan",
          grade: "B",
          offeredPrice: 2300,
        },
      ],
    });
  }

  await prisma.demand.updateMany({
    where: { note: "Red onions, sorted" },
    data: { variety: "Red", grade: "A", offeredPrice: 32 },
  });
  await prisma.demand.updateMany({
    where: { note: "Fair average quality" },
    data: { variety: "Lokwan", grade: "B", offeredPrice: 2300 },
  });

  const retailer = await prisma.user.findUniqueOrThrow({ where: { phone: "9000000002" } });
  const wholesaler = await prisma.user.findUniqueOrThrow({ where: { phone: "9000000003" } });
  const buyerOffers: {
    slug: string;
    buyerId: string;
    quantity: number;
    unit: Unit;
    district: string;
    state: string;
    price: number;
    note: string;
    days: number;
  }[] = [
    { slug: "country-egg", buyerId: retailer.id, quantity: 500, unit: "piece", district: "Pune", state: "Maharashtra", price: 10.5, note: "Country eggs, same day", days: 2 },
    { slug: "white-egg", buyerId: retailer.id, quantity: 300, unit: "piece", district: "Pune", state: "Maharashtra", price: 6, note: "White eggs for the shop", days: 2 },
    { slug: "cow-milk", buyerId: retailer.id, quantity: 40, unit: "kg", district: "Pune", state: "Maharashtra", price: 45, note: "Morning cow milk", days: 1 },
    { slug: "broiler", buyerId: retailer.id, quantity: 25, unit: "kg", district: "Pune", state: "Maharashtra", price: 120, note: "Live broiler, this week", days: 3 },
    { slug: "white-egg", buyerId: wholesaler.id, quantity: 5000, unit: "piece", district: "Indore", state: "Madhya Pradesh", price: 6.2, note: "White layer eggs, wholesale", days: 4 },
    { slug: "country-egg", buyerId: wholesaler.id, quantity: 2000, unit: "piece", district: "Indore", state: "Madhya Pradesh", price: 11, note: "Country eggs, wholesale", days: 4 },
    { slug: "broiler", buyerId: wholesaler.id, quantity: 400, unit: "kg", district: "Indore", state: "Madhya Pradesh", price: 118, note: "Live broiler, wholesale", days: 5 },
    { slug: "pork", buyerId: wholesaler.id, quantity: 150, unit: "kg", district: "Indore", state: "Madhya Pradesh", price: 255, note: "Dressed pork", days: 3 },
    { slug: "rohu", buyerId: wholesaler.id, quantity: 500, unit: "kg", district: "Indore", state: "Madhya Pradesh", price: 160, note: "Fresh rohu on ice", days: 2 },
    { slug: "crab", buyerId: wholesaler.id, quantity: 80, unit: "kg", district: "Indore", state: "Madhya Pradesh", price: 310, note: "Live crab", days: 2 },
    { slug: "mutton", buyerId: wholesaler.id, quantity: 100, unit: "kg", district: "Indore", state: "Madhya Pradesh", price: 630, note: "Fresh mutton", days: 2 },
    { slug: "chicken-meat", buyerId: wholesaler.id, quantity: 300, unit: "kg", district: "Indore", state: "Madhya Pradesh", price: 180, note: "Dressed chicken", days: 2 },
  ];
  for (const offer of buyerOffers) {
    const product = await prisma.product.findUnique({ where: { slug: offer.slug } });
    if (!product) continue;
    const existing = await prisma.demand.findFirst({
      where: { productId: product.id, buyerId: offer.buyerId, note: offer.note },
    });
    if (existing) continue;
    await prisma.demand.create({
      data: {
        buyerId: offer.buyerId,
        productId: product.id,
        quantity: offer.quantity,
        unit: offer.unit,
        neededBy: daysAhead(offer.days),
        deliveryDistrict: offer.district,
        deliveryState: offer.state,
        note: offer.note,
        offeredPrice: offer.price,
      },
    });
  }
  }

  const previous = new Date();
  previous.setUTCDate(previous.getUTCDate() - 14);
  const imported = await importMandiCsv(
    prisma,
    maharashtraMandiCsv(todayIso(), previous.toISOString().slice(0, 10)),
  );
  if (imported.errors.length > 0) throw new Error(`Mandi seed failed: ${JSON.stringify(imported.errors)}`);

  const search = createSearch(config.meiliHost, config.meiliKey);
  const indexed = await reindexProducts(prisma, search);
  console.log(`Seeded catalog and indexed ${indexed} crops.`);
  console.log("Demo OTP is", config.devOtp ?? "(random, see API log)");
  console.log("Farmer 9000000001 · Large farmer 9000000005 · Retailer 9000000002 · Wholesaler 9000000003 · Standards 9000000004");
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
