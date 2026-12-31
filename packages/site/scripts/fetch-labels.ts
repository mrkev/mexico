// Refreshes only the Spanish/English names in the cached Wikidata data, without
// re-running the slow, rate-limited WDQS queries.
//
// Run with bun:
//   bun scripts/fetch-labels.ts

import { readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { GuadalajaraData, PlaceData } from "../src/guadalajara";
import { Entity, LAYER_KEYS } from "../src/historia";
import { withLabels } from "./labels";

const DATA_DIR = resolve(
  dirname(fileURLToPath(import.meta.url)),
  "../src/data"
);

const read = async (name: string): Promise<unknown> =>
  JSON.parse(await readFile(resolve(DATA_DIR, name), "utf8"));
const write = (name: string, data: unknown) =>
  writeFile(resolve(DATA_DIR, name), JSON.stringify(data, null, 2) + "\n");

for (const key of LAYER_KEYS) {
  const entities = (await read(`${key}.json`)) as Entity[];
  await write(`${key}.json`, await withLabels(entities));
  console.log(`${key}.json: ${entities.length} labels`);
}

const cities = (await read("guadalajara.json")) as GuadalajaraData;
const labelled: Record<string, PlaceData[]> = {};
for (const [city, places] of Object.entries(cities)) {
  labelled[city] = await withLabels(places);
  console.log(`guadalajara.json, ${city}: ${places.length} labels`);
}
await write("guadalajara.json", labelled);
