import type { PrismaClient } from "@prisma/client";
import type { SearchService } from "./search.js";

export async function reindexProducts(prisma: PrismaClient, search: SearchService) {
  const products = await prisma.product.findMany({ include: { localNames: true } });
  await search.ensureSettings();
  await search.replaceAll(
    products.map((product) => ({
      id: product.id,
      slug: product.slug,
      nameEn: product.nameEn,
      nameHi: product.nameHi,
      category: product.category,
      defaultUnit: product.defaultUnit,
      aliases: product.aliases,
      localLabels: product.localNames.map((name) => name.label),
    })),
  );
  return products.length;
}
