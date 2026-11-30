import { dateOnly, parseMandiCsv, type MandiCsvError } from "@farmer/shared";
import type { PrismaClient } from "@prisma/client";

export async function importMandiCsv(
  prisma: PrismaClient,
  csv: string,
): Promise<{ imported: number; errors: MandiCsvError[] }> {
  const parsed = parseMandiCsv(csv);
  if (parsed.headerError) return { imported: 0, errors: parsed.errors };

  const slugs = [...new Set(parsed.rows.map((row) => row.crop))];
  const products =
    slugs.length === 0
      ? []
      : await prisma.product.findMany({ where: { slug: { in: slugs } }, select: { id: true, slug: true } });
  const productId = new Map(products.map((product) => [product.slug, product.id]));
  const errors = [...parsed.errors];
  let imported = 0;

  for (const row of parsed.rows) {
    const cropId = productId.get(row.crop);
    if (!cropId) {
      errors.push({ line: row.line, message: `Unknown crop ${row.crop}` });
      continue;
    }
    const mandi = await prisma.mandi.upsert({
      where: { name_district_state: { name: row.market, district: row.district, state: row.state } },
      create: {
        name: row.market,
        district: row.district,
        state: row.state,
        latitude: row.latitude,
        longitude: row.longitude,
      },
      update: { latitude: row.latitude, longitude: row.longitude },
    });
    const quotedOn = dateOnly(row.quotedOn);
    await prisma.mandiQuote.upsert({
      where: { mandiId_productId_quotedOn: { mandiId: mandi.id, productId: cropId, quotedOn } },
      create: {
        mandiId: mandi.id,
        productId: cropId,
        minPrice: row.min,
        modalPrice: row.modal,
        maxPrice: row.max,
        unit: row.unit,
        quotedOn,
        source: "agmarknet",
      },
      update: {
        minPrice: row.min,
        modalPrice: row.modal,
        maxPrice: row.max,
        unit: row.unit,
        source: "agmarknet",
      },
    });
    imported += 1;
  }

  errors.sort((a, b) => a.line - b.line);
  return { imported, errors };
}
