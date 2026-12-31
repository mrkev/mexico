// Shared, dependency-free types + helpers for the Guadalajara map.
// The Wikidata query lives in guadalajara.sparql.ts and is run offline by
// scripts/fetch-guadalajara.ts; the client only reads src/data/guadalajara.json.

import type { Label } from "./lang";

/** Municipalities of the Guadalajara metro area we pull places from. */
export const CITIES = [
  { key: "guadalajara", qid: "Q9022" },
  { key: "zapopan", qid: "Q147402" },
  { key: "zapopan2", qid: "Q2143868" },
  { key: "tlaquepaque", qid: "Q155277" },
  { key: "tonala", qid: "Q2677554" },
  { key: "tlajomulco", qid: "Q20249211" },
] as const;

export type CityKey = (typeof CITIES)[number]["key"];

/** A place as cached in JSON. */
export type PlaceData = {
  /** Wikidata QID */
  id: string;
  label: Label;
  /** English labels of the item's P31 (instance of) classes */
  instanceOf: string[];
  /** [lat, lng] */
  coord: [number, number];
  esArticle?: string;
  enArticle?: string;
};

/** Cached places per city. Cities overlap, so the same id can appear twice. */
export type GuadalajaraData = Partial<Record<CityKey, PlaceData[]>>;

export type Place = Omit<PlaceData, "instanceOf"> & {
  instanceOf: Set<string>;
};

/** Merge every city's places into one map keyed (and de-duplicated) by QID. */
export function placesFromData(data: GuadalajaraData): Map<string, Place> {
  const places = new Map<string, Place>();
  for (const list of Object.values(data)) {
    for (const p of list ?? []) {
      if (!places.has(p.id)) {
        places.set(p.id, { ...p, instanceOf: new Set(p.instanceOf) });
      }
    }
  }
  return places;
}
