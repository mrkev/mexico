// Wikidata query + parsing for the Guadalajara map. Used offline only, by
// scripts/fetch-guadalajara.ts; the client reads the cached JSON instead.

import { wktToGeoJSON } from "betterknown";
import { simplifySparqlResults } from "wikibase-sdk";
import wdk from "wikibase-sdk/wikidata.org";
import type { PlaceData } from "./guadalajara";

/**
 * Every item located (transitively, P131*) in the given city that has
 * coordinates and at least one en/es Wikipedia article.
 */
const CITY_ADMIN_QUERY = (cityid: string) => `
SELECT DISTINCT
  ?item
  ?itemLabel
  (GROUP_CONCAT(DISTINCT ?instanceOfLabel; separator="$$") AS ?instanceOfLabels)
  ?coord
  ?enArticle
  ?esArticle
WHERE {
  VALUES ?city { wd:${cityid} }

  ?item wdt:P625 ?coord ;
        wdt:P131* ?city .

  OPTIONAL {
    ?enArticle schema:about ?item ;
               schema:inLanguage "en" ;
               schema:isPartOf <https://en.wikipedia.org/> .
  }
  OPTIONAL {
    ?esArticle schema:about ?item ;
               schema:inLanguage "es" ;
               schema:isPartOf <https://es.wikipedia.org/> .
  }

  FILTER(BOUND(?enArticle) || BOUND(?esArticle))

  OPTIONAL {
    ?item wdt:P31 ?instanceOf .
    ?instanceOf rdfs:label ?instanceOfLabel .
    FILTER(LANG(?instanceOfLabel) = "en")
  }

  SERVICE wikibase:label {
    bd:serviceParam wikibase:language "es,en" .
    ?item rdfs:label ?itemLabel .
  }
}
GROUP BY ?item ?itemLabel ?coord ?enArticle ?esArticle
ORDER BY ?itemLabel
`;

/** GET URL for a city's SPARQL query against the Wikidata endpoint. */
export function sparqlUrl(cityQid: string): string {
  return wdk.sparqlQuery(CITY_ADMIN_QUERY(cityQid));
}

/**
 * Turn a raw SPARQL JSON response into PlaceData[]. Items with several
 * coordinates/articles come back as several rows; the first one wins. Rows
 * whose coordinate isn't a WKT point are skipped. Labels are left out
 * (scripts/labels.ts adds those).
 */
export function placesFromSparql(
  json: unknown
): Omit<PlaceData, "label">[] {
  const rows = simplifySparqlResults(
    json as Parameters<typeof simplifySparqlResults>[0]
  );
  const places = new Map<string, Omit<PlaceData, "label">>();
  for (const {
    item: { value },
    coord,
    instanceOfLabels,
    esArticle,
    enArticle,
  } of rows) {
    const id = String(value);
    if (places.has(id)) {
      continue;
    }
    const geo = wktToGeoJSON(String(coord));
    if (geo?.type !== "Point") {
      console.warn(`  skipping ${id}: not a point (${String(coord)})`);
      continue;
    }
    // GeoJSON is [lng, lat]; Leaflet wants [lat, lng].
    const [lng, lat] = geo.coordinates as [number, number];
    places.set(id, {
      id,
      instanceOf: String(instanceOfLabels ?? "")
        .split("$$")
        .filter((x) => x !== ""),
      coord: [lat, lng],
      esArticle: esArticle ? String(esArticle) : undefined,
      enArticle: enArticle ? String(enArticle) : undefined,
    });
  }
  return [...places.values()];
}
