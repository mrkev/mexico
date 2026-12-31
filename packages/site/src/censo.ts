// Shared, dependency-free types + helpers for the census map (/censo).
// The data comes from INEGI and is fetched offline by scripts/fetch-censo.ts;
// the client only reads src/data/censo.json.

/** Metro-area municipalities, by INEGI municipality code (state 14, Jalisco). */
export const MUNICIPIOS = [
  { code: "039", key: "guadalajara", label: "Guadalajara" },
  { code: "120", key: "zapopan", label: "Zapopan" },
  { code: "098", key: "tlaquepaque", label: "Tlaquepaque" },
  { code: "101", key: "tonala", label: "Tonalá" },
  { code: "097", key: "tlajomulco", label: "Tlajomulco" },
] as const;

/**
 * Census columns we keep, as `our name: INEGI column`. Definitions are in the
 * diccionario_de_datos CSV inside the census zip.
 */
export const COLUMNS = {
  pop: "POBTOT",
  pop0to14: "POB0_14",
  pop15plus: "P_15YMAS",
  pop65plus: "POB65_MAS",
  noHealthcare: "PSINDER",
  schooling: "GRAPROES",
  /** Private homes: occupied + vacant + temporary use */
  homes: "TVIVPAR",
  homesVacant: "VIVPAR_DES",
  /** Occupied homes whose characteristics were recorded: base for the VPH_* counts */
  homesSurveyed: "VIVPARH_CV",
  homesInternet: "VPH_INTER",
  homesComputer: "VPH_PC",
  homesCar: "VPH_AUTOM",
} as const;

export type Column = keyof typeof COLUMNS;

/** null = INEGI withheld the value (confidentiality) or there is no data. */
export type AgebProps = {
  /** state(2) + municipality(3) + locality(4) + AGEB(4) */
  cvegeo: string;
} & Record<Column, number | null>;

// GeoJSON shapes, spelled out because the scripts' tsconfig has no global
// GeoJSON namespace.
export type AgebGeometry =
  | { type: "Polygon"; coordinates: number[][][] }
  | { type: "MultiPolygon"; coordinates: number[][][][] };
export type Ageb = {
  type: "Feature";
  properties: AgebProps;
  geometry: AgebGeometry;
};
export type CensoData = { type: "FeatureCollection"; features: Ageb[] };

export const municipioCode = (cvegeo: string) => cvegeo.slice(2, 5);

export type IndicatorKey =
  | "schooling"
  | "internet"
  | "computer"
  | "car"
  | "noHealthcare"
  | "children"
  | "seniors"
  | "vacant";

/** Labels and descriptions are in i18n.ts. */
export type Indicator = {
  key: IndicatorKey;
  /** Value is scale * numerator / denominator, so areas can be aggregated. */
  num: (p: AgebProps) => number | null;
  den: Column;
  unit: "%" | "years";
};

const share = (key: IndicatorKey, num: Column, den: Column): Indicator => ({
  key,
  num: (p) => p[num],
  den,
  unit: "%",
});

export const INDICATORS: readonly Indicator[] = [
  {
    key: "schooling",
    // INEGI publishes the average; undo it so averages can be re-weighted.
    num: (p) =>
      p.schooling == null || p.pop15plus == null
        ? null
        : p.schooling * p.pop15plus,
    den: "pop15plus",
    unit: "years",
  },
  share("internet", "homesInternet", "homesSurveyed"),
  share("computer", "homesComputer", "homesSurveyed"),
  share("car", "homesCar", "homesSurveyed"),
  share("noHealthcare", "noHealthcare", "pop"),
  share("children", "pop0to14", "pop"),
  share("seniors", "pop65plus", "pop"),
  share("vacant", "homesVacant", "homes"),
];

/**
 * An indicator's value over one or more AGEBs, weighted by its denominator.
 * AGEBs with a withheld numerator or denominator are left out of both sides.
 */
export function valueOf(
  indicator: Indicator,
  agebs: readonly AgebProps[]
): number | null {
  let num = 0;
  let den = 0;
  for (const p of agebs) {
    const n = indicator.num(p);
    const d = p[indicator.den];
    if (n != null && d != null && d > 0) {
      num += n;
      den += d;
    }
  }
  if (den === 0) {
    return null;
  }
  return (indicator.unit === "%" ? 100 : 1) * (num / den);
}

/** Upper bounds splitting `values` into `n` equally-sized classes (n - 1 of them). */
export function quantileBreaks(values: readonly number[], n: number): number[] {
  const sorted = [...values].sort((a, b) => a - b);
  if (sorted.length === 0) {
    return [];
  }
  return Array.from(
    { length: n - 1 },
    (_, i) => sorted[Math.floor(((i + 1) * sorted.length) / n)]
  );
}

/** Index of the class `value` falls in; a value equal to a break goes above it. */
export function classOf(value: number, breaks: readonly number[]): number {
  return breaks.filter((b) => value >= b).length;
}
