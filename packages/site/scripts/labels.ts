// Spanish + English names for Wikidata items, from the regular Wikidata API
// (not WDQS, so no 1 req/min limit: 50 items per request).

import type { Label } from "../src/lang";
import { sleep, USER_AGENT } from "./wdqs";

const BATCH = 50;
const RETRIES = 4;

// Names are mostly proper nouns, so when an item has no Spanish, English or
// language-neutral ("mul") label, another Latin-script one beats showing a QID.
const OTHER_LANGS = ["pt", "fr", "de", "ca", "sv"];

type WikidataItem = {
  labels?: Record<string, { value: string }>;
  sitelinks?: Record<string, { title: string }>;
};
type Response = {
  error?: { code: string; info: string };
  entities?: Record<string, WikidataItem>;
};

async function fetchItems(ids: string[]): Promise<Record<string, WikidataItem>> {
  const params = new URLSearchParams({
    action: "wbgetentities",
    ids: ids.join("|"),
    props: "labels|sitelinks",
    languages: ["es", "en", "mul", ...OTHER_LANGS].join("|"),
    sitefilter: "eswiki|enwiki",
    format: "json",
    maxlag: "5",
  });
  for (let attempt = 1; ; attempt++) {
    let status: string;
    try {
      const res = await fetch(`https://www.wikidata.org/w/api.php?${params}`, {
        headers: { "User-Agent": USER_AGENT },
        signal: AbortSignal.timeout(30_000),
      });
      const json = res.ok ? ((await res.json()) as Response) : undefined;
      if (json?.entities) {
        return json.entities;
      }
      status = json?.error?.info ?? `HTTP ${res.status}`;
    } catch (err) {
      status = err instanceof Error ? err.message : String(err);
    }
    if (attempt > RETRIES) {
      throw new Error(`Wikidata labels: ${status}`);
    }
    console.warn(`  labels: ${status} — retry ${attempt}/${RETRIES}`);
    await sleep(5000);
  }
}

function labelOf(id: string, item: WikidataItem | undefined): Label {
  const label = (lang: string) => item?.labels?.[lang]?.value;
  // Bot-made Swedish labels add a Swedish description: "Esperanza (fornlämning)"
  const other = OTHER_LANGS.map(label)
    .find((l) => l != null)
    ?.replace(/ \([^)]*\)$/, "");
  const es = label("es") ?? item?.sitelinks?.eswiki?.title;
  const en = label("en") ?? item?.sitelinks?.enwiki?.title;
  const neutral = label("mul");
  return {
    es: es ?? neutral ?? en ?? other ?? id,
    en: en ?? neutral ?? es ?? other ?? id,
  };
}

/** Replace each item's label with its Spanish and English names. */
export async function withLabels<T extends { id: string }>(
  items: readonly T[]
): Promise<(T & { label: Label })[]> {
  const ids = [...new Set(items.map((item) => item.id))];
  const found: Record<string, WikidataItem> = {};
  for (let i = 0; i < ids.length; i += BATCH) {
    Object.assign(found, await fetchItems(ids.slice(i, i + BATCH)));
  }
  return items.map((item) => ({ ...item, label: labelOf(item.id, found[item.id]) }));
}
