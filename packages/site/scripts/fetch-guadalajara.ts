// Offline fetcher for the Guadalajara map data. Runs the Wikidata SPARQL query
// for each metro-area city and caches the parsed places to
// src/data/guadalajara.json, so the client never hits the WDQS endpoint.
//
// Run with bun:
//   bun scripts/fetch-guadalajara.ts                 # all cities
//   bun scripts/fetch-guadalajara.ts --city zapopan  # refresh one city
//   bun scripts/fetch-guadalajara.ts --delay 90      # space requests further apart

import { Command } from "commander";
import { readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { CITIES, CityKey, GuadalajaraData } from "../src/guadalajara";
import { placesFromSparql, sparqlUrl } from "../src/guadalajara.sparql";
import { withLabels } from "./labels";
import { fetchSparql, sleep } from "./wdqs";

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT_FILE = resolve(HERE, "../src/data/guadalajara.json");

const CITY_KEYS = CITIES.map((c) => c.key);

const program = new Command();
program
  .description("Fetch & cache Guadalajara map data from Wikidata")
  .option("-c, --city <key>", `only fetch one city (${CITY_KEYS.join(", ")})`)
  .option(
    "-d, --delay <seconds>",
    "delay between cities (WDQS rate-limits ~1 req/min)",
    "65"
  )
  .option("-r, --retries <n>", "retries per city on failure", "3")
  .option("--retry-delay <seconds>", "delay between retries", "65")
  .parse();

const opts = program.opts<{
  city?: string;
  delay: string;
  retries: string;
  retryDelay: string;
}>();

if (opts.city && !CITY_KEYS.includes(opts.city as CityKey)) {
  console.error(
    `Unknown city "${opts.city}". Choose one of: ${CITY_KEYS.join(", ")}`
  );
  process.exit(1);
}

const cities = opts.city
  ? CITIES.filter((c) => c.key === opts.city)
  : [...CITIES];
const delayMs = Number(opts.delay) * 1000;
const fetchOpts = {
  retries: Number(opts.retries),
  retryDelayMs: Number(opts.retryDelay) * 1000,
};

// Start from the existing cache so --city only replaces that city's entry.
let data: GuadalajaraData = {};
try {
  data = JSON.parse(await readFile(OUT_FILE, "utf8"));
} catch {
  // no cache yet
}

for (let i = 0; i < cities.length; i++) {
  const { key, qid } = cities[i];
  console.log(`Fetching ${key} (${qid})…`);
  const places = await withLabels(
    placesFromSparql(await fetchSparql(sparqlUrl(qid), key, fetchOpts))
  );
  data[key] = places;
  // Write after every city so a later failure doesn't lose earlier results.
  // Keys in CITIES order for stable diffs.
  const ordered = Object.fromEntries(
    CITY_KEYS.filter((k) => data[k]).map((k) => [k, data[k]])
  );
  await writeFile(OUT_FILE, JSON.stringify(ordered, null, 2) + "\n");
  console.log(`  wrote ${places.length} places → src/data/guadalajara.json`);
  if (i < cities.length - 1) {
    await sleep(delayMs);
  }
}

console.log("Done.");
