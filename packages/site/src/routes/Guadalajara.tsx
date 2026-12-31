import { mSet, useLink } from "@mrkev/marked-subbable";
import L, { LatLngTuple } from "leaflet";
import { MinusIcon, PlusIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { MapContainer, Marker, Popup, TileLayer, ZoomControl } from "react-leaflet";
import { ButtonGroup } from "../components/ui/button-group";
import { Toggle } from "../components/ui/toggle";
import { Place, placesFromData, type GuadalajaraData } from "../guadalajara";
import { useLang } from "../i18n";
import { iconFor, MarkerKey, markers } from "../icons";

const position: LatLngTuple = [20.6752, -103.3473];

const state = { selected: mSet<string>(Object.keys(markers)) };

export function Guadalajara() {
  const { lang, t } = useLang();
  const mapDivRef = useRef<HTMLDivElement | null>(null);
  const [places, setPlaces] = useState(() => new Map<string, Place>());
  const sel = useLink(state.selected);

  // Cached by scripts/fetch-guadalajara.ts; lazy-loaded so it's its own chunk
  // and only downloaded when the map is shown.
  useEffect(() => {
    let cancelled = false;
    void import("../data/guadalajara.json").then(({ default: data }) => {
      if (!cancelled) {
        setPlaces(placesFromData(data as GuadalajaraData));
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const mapDiv = mapDivRef.current;
    if (!mapDiv) {
      return;
    }

    const map = L.map(mapDiv).setView([51.505, -0.09], 13);
    return () => {
      map.off();
      map.remove();
    };
  }, []);

  return (
    <>
      <div className="flex flex-col px-2 py-1 gap-6" style={{ width: 300 }}>
        Wiki-Guadalajara
        <ButtonGroup
          orientation="vertical"
          aria-label={t.guadalajara.categories}
          className="h-fit"
        >
          {Object.entries(markers).map(([id, marker]) => {
            return (
              <Toggle
                className="justify-start cursor-pointer"
                key={id}
                pressed={sel().has(id)}
                onPressedChange={(pressed) => {
                  if (!pressed) {
                    sel().delete(id);
                  } else {
                    sel().add(id);
                  }
                }}
                variant="outline"
                size="sm"
              >
                <img
                  className="bg-white border border-gray-500"
                  src={marker.icon.options.iconRetinaUrl}
                  width={marker.icon.options.iconSize.x}
                  height={marker.icon.options.iconSize.y}
                ></img>{" "}
                {t.guadalajara.markers[id as MarkerKey]}
              </Toggle>
            );
          })}

          <Toggle
            pressed={sel().has("events")}
            onPressedChange={(pressed) => {
              if (!pressed) {
                sel().delete("events");
              } else {
                sel().add("events");
              }
            }}
            variant="outline"
            size="sm"
          >
            <PlusIcon /> {t.guadalajara.otherEvents}
          </Toggle>
          <Toggle variant="outline" size="sm">
            <MinusIcon /> {t.guadalajara.showThat}
          </Toggle>
        </ButtonGroup>
      </div>

      <div className="grow" style={{ minWidth: 200 }}>
        <MapContainer
          className="h-full"
          center={position}
          // scrollWheelZoom={false}
          zoom={11}
          zoomControl={false}
          minZoom={10}
          maxBoundsViscosity={0.8}
          maxBounds={[
            [20.82, -103.53],
            [20.41, -103.09],
          ]}
        >
          {/* Leaflet reads the titles once, so remount per language. */}
          <ZoomControl
            key={lang}
            zoomInTitle={t.zoomIn}
            zoomOutTitle={t.zoomOut}
          />
          {[...places.entries()].map(([id, place]) => {
            return (
              <Marker
                key={id}
                position={place.coord as [number, number]}
                icon={iconFor(place.instanceOf)}
              >
                <Popup>
                  <div className="flex flex-row gap-1 items-center">
                    <b>{place.label[lang]}</b>
                    {place.esArticle && (
                      <a
                        href={place.esArticle}
                        target="_blank"
                        rel="noreferrer"
                      >
                        es
                      </a>
                    )}
                    {place.esArticle && place.enArticle && (
                      <div className="border-l border-gray-600 h-4 relative top-0.5"></div>
                    )}
                    {place.enArticle && (
                      <a
                        href={place.enArticle}
                        target="_blank"
                        rel="noreferrer"
                      >
                        en
                      </a>
                    )}
                  </div>

                  {window.location.hostname === "localhost" && (
                    <div>
                      <a
                        href="#"
                        onClick={() => console.log(place, place.instanceOf)}
                      >
                        debug
                      </a>
                      <a
                        href={`https://www.wikidata.org/wiki/${id}`}
                        target="_blank"
                        rel="noreferrer"
                      >
                        data
                      </a>
                    </div>
                  )}
                </Popup>
              </Marker>
            );
          })}
          <TileLayer
            attribution='&copy; <a href="http://osm.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          {/* <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      /> */}
          {/* <GeoJSON data={undefined} /> */}
        </MapContainer>
      </div>
    </>
  );
}
