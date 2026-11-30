import { MeiliSearch } from "meilisearch";

export type ProductDoc = {
  id: string;
  slug: string;
  nameEn: string;
  nameHi: string;
  category: string;
  defaultUnit: string;
  aliases: string[];
  localLabels: string[];
};

const INDEX = "products";

export type SearchService = {
  ensureSettings: () => Promise<void>;
  replaceAll: (docs: ProductDoc[]) => Promise<void>;
  search: (query: string, category?: string) => Promise<string[]>;
};

async function wait(client: MeiliSearch, taskUid: number) {
  const task = await client.tasks.waitForTask(taskUid, { timeOutMs: 60_000 });
  if (task.status === "failed") {
    throw new Error(task.error?.message ?? "Search index task failed");
  }
}

export function createSearch(host: string, apiKey: string): SearchService {
  const client = new MeiliSearch({ host, apiKey });
  const index = () => client.index<ProductDoc>(INDEX);

  return {
    async ensureSettings() {
      try {
        await client.getIndex(INDEX);
      } catch {
        const created = await client.createIndex(INDEX, { primaryKey: "id" });
        await wait(client, created.taskUid);
      }
      const settings = await index().updateSettings({
        searchableAttributes: ["nameEn", "nameHi", "localLabels", "aliases"],
        filterableAttributes: ["category"],
        typoTolerance: {
          enabled: true,
          minWordSizeForTypos: { oneTypo: 4, twoTypos: 8 },
        },
        rankingRules: ["exactness", "words", "typo", "proximity", "attribute", "sort"],
      });
      await wait(client, settings.taskUid);
    },
    async replaceAll(docs) {
      const cleared = await index().deleteAllDocuments();
      await wait(client, cleared.taskUid);
      if (docs.length === 0) return;
      const added = await index().addDocuments(docs);
      await wait(client, added.taskUid);
    },
    async search(query, category) {
      const result = await index().search(query, {
        limit: 20,
        matchingStrategy: "last",
        filter: category ? `category = "${category}"` : undefined,
      });
      return result.hits.map((hit) => hit.id);
    },
  };
}
