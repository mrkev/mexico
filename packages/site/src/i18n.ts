// UI language: state, detection and every translated string.
// Names that come from data (places, peoples…) carry their own { es, en }
// label; see scripts/labels.ts.

import { mValue, useLink } from "@mrkev/marked-subbable";
import type { IndicatorKey } from "./censo";
import type { LayerKey } from "./historia";
import type { MarkerKey } from "./icons";
import type { Lang } from "./lang";

type Strings = {
  nav: { guadalajara: string; censo: string; historia: string };
  zoomIn: string;
  zoomOut: string;
  guadalajara: {
    categories: string;
    markers: Record<MarkerKey, string>;
    otherEvents: string;
    showThat: string;
  };
  censo: {
    title: string;
    subtitle: string;
    indicator: string;
    indicators: Record<IndicatorKey, { label: string; description: string }>;
    years: string;
    noData: string;
    under: (value: string) => string;
    orMore: (value: string) => string;
    legendNote: string;
    byMunicipality: string;
    population: string;
  };
  historia: {
    title: string;
    layers: Record<LayerKey, string>;
    timeline: string;
    noDates: string;
    /** Negative years are BCE. */
    year: (year: number) => string;
  };
};

const en: Strings = {
  nav: { guadalajara: "Guadalajara", censo: "Census", historia: "History" },
  zoomIn: "Zoom in",
  zoomOut: "Zoom out",
  guadalajara: {
    categories: "Categories",
    markers: {
      disaster: "Disasters",
      temple: "Churches",
      stadium: "Stadiums",
      event: "Events",
      school: "Schools",
      trainStation: "Train stations",
      museum: "Museums",
      park: "Parks",
      market: "Markets",
      monument: "Monuments",
      library: "Libraries",
      radioStation: "Radio stations",
      archaeologicalSite: "Archaeological sites",
      busStation: "Bus stations",
    },
    otherEvents: "Events, disasters, etc",
    showThat: "Show That",
  },
  censo: {
    title: "2020 Census",
    subtitle: "By AGEB (census tract), urban areas only",
    indicator: "Indicator",
    indicators: {
      schooling: {
        label: "Years of schooling",
        description: "Average years of school completed, people 15 and older",
      },
      internet: {
        label: "Internet at home",
        description: "Share of occupied homes with internet",
      },
      computer: {
        label: "Computer at home",
        description: "Share of occupied homes with a computer, laptop or tablet",
      },
      car: {
        label: "Car at home",
        description: "Share of occupied homes with a car or pickup truck",
      },
      noHealthcare: {
        label: "No health coverage",
        description:
          "Share of people not affiliated with any public or private health service",
      },
      children: {
        label: "Children (0–14)",
        description: "Share of people aged 0 to 14",
      },
      seniors: {
        label: "Seniors (65+)",
        description: "Share of people aged 65 and older",
      },
      vacant: {
        label: "Vacant homes",
        description:
          "Share of private homes that are unoccupied (excludes temporary-use homes)",
      },
    },
    years: "years",
    noData: "No data",
    under: (value) => `Under ${value}`,
    orMore: (value) => `${value} or more`,
    legendNote: "Each color covers a fifth of the AGEBs.",
    byMunicipality: "Overall, by municipality",
    population: "Population",
  },
  historia: {
    title: "History",
    layers: {
      peoples: "Peoples",
      nations: "Nations & empires",
      cities: "Cities",
    },
    timeline: "Timeline",
    noDates: "no dates yet",
    year: (year) => (year < 0 ? `${-year} BCE` : `${year} CE`),
  },
};

const es: Strings = {
  nav: { guadalajara: "Guadalajara", censo: "Censo", historia: "Historia" },
  zoomIn: "Acercar",
  zoomOut: "Alejar",
  guadalajara: {
    categories: "Categorías",
    markers: {
      disaster: "Desastres",
      temple: "Templos",
      stadium: "Estadios",
      event: "Eventos",
      school: "Escuelas",
      trainStation: "Estaciones de tren",
      museum: "Museos",
      park: "Parques",
      market: "Mercados",
      monument: "Monumentos",
      library: "Bibliotecas",
      radioStation: "Estaciones de radio",
      archaeologicalSite: "Zonas arqueológicas",
      busStation: "Centrales de autobuses",
    },
    otherEvents: "Eventos, desastres, etc.",
    showThat: "Mostrar eso",
  },
  censo: {
    title: "Censo 2020",
    subtitle: "Por AGEB, solo zonas urbanas",
    indicator: "Indicador",
    indicators: {
      schooling: {
        label: "Años de escolaridad",
        description:
          "Promedio de años de escuela aprobados, personas de 15 años y más",
      },
      internet: {
        label: "Internet en casa",
        description: "Porcentaje de viviendas habitadas con internet",
      },
      computer: {
        label: "Computadora en casa",
        description:
          "Porcentaje de viviendas habitadas con computadora, laptop o tablet",
      },
      car: {
        label: "Automóvil en casa",
        description:
          "Porcentaje de viviendas habitadas con automóvil o camioneta",
      },
      noHealthcare: {
        label: "Sin servicios de salud",
        description:
          "Porcentaje de personas sin afiliación a servicios de salud, públicos o privados",
      },
      children: {
        label: "Niñas y niños (0–14)",
        description: "Porcentaje de personas de 0 a 14 años",
      },
      seniors: {
        label: "Personas mayores (65+)",
        description: "Porcentaje de personas de 65 años y más",
      },
      vacant: {
        label: "Viviendas deshabitadas",
        description:
          "Porcentaje de viviendas particulares deshabitadas (no incluye las de uso temporal)",
      },
    },
    years: "años",
    noData: "Sin datos",
    under: (value) => `Menos de ${value}`,
    orMore: (value) => `${value} o más`,
    legendNote: "Cada color abarca una quinta parte de las AGEB.",
    byMunicipality: "En general, por municipio",
    population: "Población",
  },
  historia: {
    title: "Historia",
    layers: {
      peoples: "Pueblos",
      nations: "Naciones e imperios",
      cities: "Ciudades",
    },
    timeline: "Línea del tiempo",
    noDates: "aún sin fechas",
    year: (year) => (year < 0 ? `${-year} a. C.` : `${year} d. C.`),
  },
};

const STRINGS: Record<Lang, Strings> = { en, es };

const STORAGE_KEY = "mexico-lang";

/** The saved choice, else Spanish if the browser prefers it, else English. */
function initialLang(): Lang {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === "es" || saved === "en") {
      return saved;
    }
  } catch {
    // storage blocked
  }
  return navigator.language.toLowerCase().startsWith("es") ? "es" : "en";
}

const langState = mValue<Lang>(initialLang());
document.documentElement.lang = langState.get();

export function setLang(lang: Lang) {
  langState.set(lang);
  document.documentElement.lang = lang;
  try {
    localStorage.setItem(STORAGE_KEY, lang);
  } catch {
    // storage blocked: the choice just won't be remembered
  }
}

export function useLang(): { lang: Lang; t: Strings } {
  const lang = useLink(langState)().get();
  return { lang, t: STRINGS[lang] };
}
