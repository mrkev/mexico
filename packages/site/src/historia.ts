// Shared, dependency-free types for the Historia timeline.
// The actual Wikidata queries live in historia.sparql.ts and are run offline
// by scripts/fetch-historia.ts; the client only reads the cached src/data/*.json.

import type { Label } from "./lang";

export const LAYER_KEYS = ["peoples", "nations", "cities"] as const;

export type LayerKey = (typeof LAYER_KEYS)[number];

export type Entity = {
  id: string;
  label: Label;
  /** Year as a number; negative = BCE. null when Wikidata has no date. */
  start: number | null;
  end: number | null;
  instanceOf: string[];
};
