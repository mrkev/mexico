import L, { LatLngTuple } from "leaflet";
import { useEffect, useState } from "react";
import { GeoJSON, MapContainer, TileLayer, ZoomControl } from "react-leaflet";
import { ButtonGroup } from "../components/ui/button-group";
import { Toggle } from "../components/ui/toggle";
import {
  Ageb,
  AgebProps,
  CensoData,
  classOf,
  INDICATORS,
  MUNICIPIOS,
  municipioCode,
  quantileBreaks,
  valueOf,
} from "../censo";
import { useLang } from "../i18n";

const position: LatLngTuple = [20.63, -103.36];

// Sequential blue, light → dark: one step per quintile.
const RAMP = ["#cce3fd", "#9dc8f7", "#519ced", "#2370cd", "#0e3d7e"];
const NO_DATA = "#a3a3a3";

const MUNICIPIO_LABELS = new Map<string, string>(
  MUNICIPIOS.map((m) => [m.code, m.label])
);

export function Censo() {
  const { lang, t } = useLang();
  const [data, setData] = useState<CensoData | null>(null);
  const [indicator, setIndicator] = useState(INDICATORS[0]);

  // Cached by scripts/fetch-censo.ts; lazy-loaded so it's its own chunk.
  useEffect(() => {
    let cancelled = false;
    void import("../data/censo.json").then(({ default: json }) => {
      if (!cancelled) {
        setData(json as unknown as CensoData);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const agebs = data?.features.map((f) => f.properties) ?? [];
  const values = agebs
    .map((p) => valueOf(indicator, [p]))
    .filter((v) => v != null);
  const breaks = quantileBreaks(values, RAMP.length);
  const hasNoData = values.length < agebs.length;

  const { label, description } = t.censo.indicators[indicator.key];
  const unit = indicator.unit === "%" ? "%" : ` ${t.censo.years}`;
  const format = (value: number | null) =>
    value == null ? t.censo.noData : value.toFixed(1) + unit;

  const colorOf = (p: AgebProps) => {
    const value = valueOf(indicator, [p]);
    return value == null ? NO_DATA : RAMP[classOf(value, breaks)];
  };

  const tooltip = (p: AgebProps) => {
    const place = MUNICIPIO_LABELS.get(municipioCode(p.cvegeo));
    const pop = p.pop == null ? t.censo.noData : p.pop.toLocaleString("en-US");
    return (
      `<b>${format(valueOf(indicator, [p]))}</b><br>` +
      `${label}<br>${place} · AGEB ${p.cvegeo.slice(-4)}<br>` +
      `${t.censo.population}: ${pop}`
    );
  };

  return (
    <>
      <div
        className="flex flex-col px-2 py-1 gap-4 shrink-0 overflow-y-auto"
        style={{ width: 300 }}
      >
        <div>
          {t.censo.title}
          <p className="text-xs text-muted-foreground">
            {t.censo.subtitle}
          </p>
        </div>

        <ButtonGroup
          orientation="vertical"
          aria-label={t.censo.indicator}
          className="h-fit w-full"
        >
          {INDICATORS.map((ind) => (
            <Toggle
              key={ind.key}
              className="justify-start cursor-pointer"
              pressed={ind.key === indicator.key}
              onPressedChange={() => setIndicator(ind)}
              variant="outline"
              size="sm"
            >
              {t.censo.indicators[ind.key].label}
            </Toggle>
          ))}
        </ButtonGroup>

        {data && (
          <>
            <section className="flex flex-col gap-1 text-sm">
              <p>{description}</p>
              <ul className="tabular-nums">
                {RAMP.map((color, i) => (
                  <li key={color} className="flex items-center gap-2">
                    <Swatch color={color} />
                    {i === 0
                      ? t.censo.under(format(breaks[0]))
                      : i === RAMP.length - 1
                        ? t.censo.orMore(format(breaks[i - 1]))
                        : `${breaks[i - 1].toFixed(1)} – ${format(breaks[i])}`}
                  </li>
                ))}
                {hasNoData && (
                  <li className="flex items-center gap-2">
                    <Swatch color={NO_DATA} />
                    {t.censo.noData}
                  </li>
                )}
              </ul>
              <p className="text-xs text-muted-foreground">
                {t.censo.legendNote}
              </p>
            </section>

            <table className="text-sm">
              <caption className="text-left text-xs text-muted-foreground">
                {t.censo.byMunicipality}
              </caption>
              <tbody>
                {MUNICIPIOS.map((m) => (
                  <tr key={m.code} className="border-b">
                    <th scope="row" className="text-left font-normal py-0.5">
                      {m.label}
                    </th>
                    <td className="text-right tabular-nums">
                      {format(
                        valueOf(
                          indicator,
                          agebs.filter(
                            (p) => municipioCode(p.cvegeo) === m.code
                          )
                        )
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
      </div>

      <div className="grow" style={{ minWidth: 200 }}>
        <MapContainer
          className="h-full"
          center={position}
          zoom={11}
          minZoom={10}
          // ~2,000 polygons: much cheaper on one canvas than as SVG nodes.
          preferCanvas
          zoomControl={false}
        >
          {/* Leaflet reads the titles once, so remount per language. */}
          <ZoomControl
            key={lang}
            zoomInTitle={t.zoomIn}
            zoomOutTitle={t.zoomOut}
          />
          <TileLayer
            attribution='&copy; <a href="http://osm.org/copyright">OpenStreetMap</a> contributors | <a href="https://www.inegi.org.mx/programas/ccpv/2020/">INEGI, Censo 2020</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          {data && (
            <GeoJSON
              // Remount per indicator and language: Leaflet binds tooltips once, on creation.
              key={`${indicator.key}-${lang}`}
              data={data}
              style={(f) => ({
                fillColor: colorOf((f as Ageb).properties),
                fillOpacity: 0.9,
                color: "#ffffff",
                weight: 0.5,
              })}
              onEachFeature={(f: Ageb, layer) => {
                layer.bindTooltip(() => tooltip(f.properties), {
                  sticky: true,
                });
                layer.on({
                  mouseover: () =>
                    (layer as L.Path)
                      .setStyle({ color: "#171717", weight: 2 })
                      .bringToFront(),
                  mouseout: () =>
                    (layer as L.Path).setStyle({
                      color: "#ffffff",
                      weight: 0.5,
                    }),
                });
              }}
            />
          )}
        </MapContainer>
      </div>
    </>
  );
}

function Swatch({ color }: { color: string }) {
  return (
    <span
      className="inline-block w-4 h-4 rounded-sm border"
      style={{ backgroundColor: color }}
    />
  );
}
