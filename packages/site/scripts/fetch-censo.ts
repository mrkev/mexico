// Offline fetcher for the census map. Joins two INEGI sources by AGEB (census
// tract) and caches the result to src/data/censo.json, so the client never hits
// INEGI. Neither source needs an API token.
//
//  - Boundaries: Marco Geoestadístico web service (GeoJSON), one request per
//    municipality. https://www.inegi.org.mx/servicios/catalogounico.html
//  - Values: 2020 census open data, one zipped CSV for all of Jalisco (~16 MB).
//
// Run with bun (needs `unzip` on the PATH):
//   bun scripts/fetch-censo.ts

import { Command } from "commander";
import { execFile } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import {
  Ageb,
  AgebGeometry,
  AgebProps,
  Column,
  COLUMNS,
  MUNICIPIOS,
  municipioCode,
} from "../src/censo";

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT_FILE = resolve(HERE, "../src/data/censo.json");

const STATE = "14";
const CENSUS_URL = `https://www.inegi.org.mx/contenidos/programas/ccpv/2020/datosabiertos/ageb_manzana/ageb_mza_urbana_${STATE}_cpv2020_csv.zip`;
const boundariesUrl = (municipio: string) =>
  `https://gaia.inegi.org.mx/wscatgeo/v2/geo/agebu/${STATE}/${municipio}`;

new Command()
  .description("Fetch & cache INEGI 2020 census data by AGEB")
  .parse();

async function get(url: string): Promise<Response> {
  const res = await fetch(url, { signal: AbortSignal.timeout(120_000) });
  if (!res.ok) {
    throw new Error(`${url}: HTTP ${res.status}`);
  }
  return res;
}

function parseCsvLine(line: string): string[] {
  const cells: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '"') {
      if (quoted && line[i + 1] === '"') {
        cell += '"';
        i++;
      } else {
        quoted = !quoted;
      }
    } else if (c === "," && !quoted) {
      cells.push(cell);
      cell = "";
    } else {
      cell += c;
    }
  }
  cells.push(cell);
  return cells;
}

/** "*" (withheld for confidentiality) and "N/D" become null, never 0. */
function parseValue(raw: string): number | null {
  if (raw === "*" || raw === "N/D" || raw === "") {
    return null;
  }
  const n = Number(raw);
  if (!Number.isFinite(n)) {
    throw new Error(`Unexpected census value "${raw}"`);
  }
  return n;
}

async function fetchCensus(): Promise<Map<string, AgebProps>> {
  const dir = await mkdtemp(join(tmpdir(), "censo-"));
  let csv: string;
  try {
    const zip = join(dir, "censo.zip");
    await writeFile(
      zip,
      new Uint8Array(await (await get(CENSUS_URL)).arrayBuffer())
    );
    const { stdout } = await promisify(execFile)(
      "unzip",
      ["-p", zip, "*/conjunto_de_datos_ageb_urbana_*.csv"],
      { encoding: "buffer", maxBuffer: 512 * 1024 * 1024 }
    );
    // Unlike the data dictionary next to it, this file is Latin-1, not UTF-8.
    csv = new TextDecoder("latin1").decode(stdout);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }

  const lines = csv.split(/\r?\n/);
  const header = parseCsvLine(lines[0]);
  const col = (name: string) => {
    const i = header.indexOf(name);
    if (i === -1) {
      throw new Error(`Census CSV has no ${name} column`);
    }
    return i;
  };
  const [ent, mun, loc, ageb, mza] = ["ENTIDAD", "MUN", "LOC", "AGEB", "MZA"].map(col);
  const columns = Object.entries(COLUMNS).map(
    ([key, name]) => [key as Column, col(name)] as const
  );
  const wanted = new Set<string>(MUNICIPIOS.map((m) => m.code));

  const rows = new Map<string, AgebProps>();
  for (const line of lines.slice(1)) {
    if (line === "") {
      continue;
    }
    const cells = parseCsvLine(line);
    // The file mixes in totals (AGEB 0000) and individual blocks (MZA != 000);
    // MZA 000 is the AGEB's own total.
    if (
      !wanted.has(cells[mun]) ||
      cells[ageb] === "0000" ||
      cells[mza] !== "000"
    ) {
      continue;
    }
    const cvegeo = cells[ent] + cells[mun] + cells[loc] + cells[ageb];
    rows.set(cvegeo, {
      cvegeo,
      ...(Object.fromEntries(
        columns.map(([key, i]) => [key, parseValue(cells[i])])
      ) as Record<Column, number | null>),
    });
  }
  return rows;
}

type Coords = number | Coords[];

type Boundary = { properties: { cvegeo: string }; geometry: AgebGeometry };

/** 5 decimals is ~1 m; INEGI ships 12. */
const round = (c: Coords): Coords =>
  Array.isArray(c) ? c.map(round) : Math.round(c * 1e5) / 1e5;

async function fetchBoundaries(municipio: string): Promise<Boundary[]> {
  const data = (await (await get(boundariesUrl(municipio))).json()) as {
    features: Boundary[];
    totalReg: number;
  };
  if (data.features.length !== data.totalReg) {
    throw new Error(
      `${municipio}: got ${data.features.length} of ${data.totalReg} AGEBs`
    );
  }
  return data.features;
}

console.log("Fetching 2020 census and AGEB boundaries…");
const [census, ...boundaries] = await Promise.all([
  fetchCensus(),
  ...MUNICIPIOS.map((m) => fetchBoundaries(m.code)),
]);

const features: Ageb[] = [];
const matched = new Set<string>();
MUNICIPIOS.forEach((m, i) => {
  let missing = 0;
  for (const f of boundaries[i]) {
    const cvegeo = f.properties.cvegeo;
    const row = census.get(cvegeo);
    // Boundaries are newer than the census, so some AGEBs have no 2020 row.
    if (!row) {
      missing++;
      continue;
    }
    matched.add(cvegeo);
    const { type, coordinates } = f.geometry;
    features.push({
      type: "Feature",
      properties: row,
      geometry: { type, coordinates: round(coordinates) } as AgebGeometry,
    });
  }
  const unmapped = [...census.keys()].filter(
    (id) => municipioCode(id) === m.code && !matched.has(id)
  );
  console.log(
    `  ${m.label}: ${boundaries[i].length - missing} AGEBs` +
      ` (${missing} boundaries without census data, ${unmapped.length} census rows without a boundary)`
  );
});
features.sort((a, b) =>
  a.properties.cvegeo < b.properties.cvegeo ? -1 : 1
);

// One feature per line: compact, but diffs stay readable.
await writeFile(
  OUT_FILE,
  `{"type":"FeatureCollection","features":[\n${features
    .map((f) => JSON.stringify(f))
    .join(",\n")}\n]}\n`
);
console.log(`Wrote ${features.length} AGEBs → src/data/censo.json`);
