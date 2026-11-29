import type { AirburstHeight, BurstType } from "@/types";
import type { ScenarioPreset } from "@/types";

/**
 * Curated real-world nuclear weapon designs with unclassified yield estimates.
 * Yields are fixed nominal values (kt TNT) for simulation; ranges are documented in notes.
 * Sources: Nuclear Weapon Archive (nuclearweaponarchive.org), SIPRI Yearbook (2021 Ch.10),
 * LANL TM-23-7 (Hiroshima/Nagasaki yields), Wikipedia “Nuclear weapon yield” (cited primary lit).
 */

export type WeaponCategory =
  | "historical"
  | "us-stockpile"
  | "uk-stockpile"
  | "russia"
  | "france"
  | "landmark-test"
  | "contemporary-test";

export interface RealWeaponPreset extends ScenarioPreset {
  category: WeaponCategory;
  /** DOE/MOD designator or historical codename */
  designator: string;
  nation: string;
  /** First combat use, IOC, or emblematic test year */
  year?: number;
  yieldRangeKt?: readonly [number, number];
  yieldSource: string;
  defaultAirburstHeight: AirburstHeight;
  deliverySystem?: string;
  references: readonly string[];
}

export const REAL_WEAPON_PRESETS: readonly RealWeaponPreset[] = [
  {
    id: "little-boy",
    label: "Little Boy",
    designator: "Mk-1 (gun assembly)",
    nation: "United States",
    year: 1945,
    yieldKt: 15,
    yieldRangeKt: [12, 18],
    yieldSource: "LANL reassessment; commonly cited ~15 kt",
    burst: "air",
    defaultAirburstHeight: "optimal",
    deliverySystem: "B-29 gravity bomb (combat use, Hiroshima)",
    category: "historical",
    note: "Uranium-235 gun-type; first nuclear weapon used in warfare.",
    references: [
      "https://nuclearweaponarchive.org/Usa/Med/LittleBoy.html",
      "https://www.lanl.gov/media/publications/actinide-nexus/2020-august/hiroshima-nagasaki.php",
    ],
  },
  {
    id: "fat-man",
    label: "Fat Man",
    designator: "Mk-3 (implosion)",
    nation: "United States",
    year: 1945,
    yieldKt: 21,
    yieldRangeKt: [18, 23],
    yieldSource: "LANL/NAS dosimetry reassessments",
    burst: "air",
    defaultAirburstHeight: "optimal",
    deliverySystem: "B-29 gravity bomb (combat use, Nagasaki)",
    category: "historical",
    note: "Plutonium implosion; second combat use.",
    references: [
      "https://nuclearweaponarchive.org/Usa/Med/FatMan.html",
      "https://en.wikipedia.org/wiki/Nuclear_weapon_yield",
    ],
  },
  {
    id: "w76-2",
    label: "W76-2",
    designator: "W76 Mod 2",
    nation: "United States",
    year: 2019,
    yieldKt: 8,
    yieldRangeKt: [5, 8],
    yieldSource: "NNSA / CRS: primary-only, ~few kt",
    burst: "air",
    defaultAirburstHeight: "optimal",
    deliverySystem: "Trident II D5 (Mk4A RV)",
    category: "us-stockpile",
    note: "Low-yield submarine-launched option; small portion of W76 stockpile.",
    references: [
      "https://www.congress.gov/crs-product/IF11143",
      "https://nuclearweaponarchive.org/Usa/Weapons/W76.html",
    ],
  },
  {
    id: "w76-1",
    label: "W76-1",
    designator: "W76 Mod 1",
    nation: "United States",
    year: 2008,
    yieldKt: 90,
    yieldRangeKt: [90, 100],
    yieldSource: "SIPRI 2021; ~90 kt post-LEP",
    burst: "air",
    defaultAirburstHeight: "optimal",
    deliverySystem: "Trident II D5 (Mk4A RV)",
    category: "us-stockpile",
    note: "Life-extension variant of the Trident workhorse warhead.",
    references: [
      "https://www.sipri.org/sites/default/files/2021-06/yb21_10_wnf_210613.pdf",
      "https://nuclearweaponarchive.org/Usa/Weapons/Allbombs.html",
    ],
  },
  {
    id: "w88",
    label: "W88",
    designator: "W88",
    nation: "United States",
    year: 1990,
    yieldKt: 475,
    yieldRangeKt: [455, 475],
    yieldSource: "DOE/NWA stockpile tables",
    burst: "air",
    defaultAirburstHeight: "optimal",
    deliverySystem: "Trident II D5 (Mk5 RV)",
    category: "us-stockpile",
    note: "Higher-yield Trident option; thermonuclear.",
    references: [
      "https://nuclearweaponarchive.org/Usa/Weapons/Allbombs.html",
      "https://en.wikipedia.org/wiki/Nuclear_weapon_yield",
    ],
  },
  {
    id: "w78",
    label: "W78",
    designator: "W78",
    nation: "United States",
    year: 1979,
    yieldKt: 335,
    yieldSource: "SIPRI / public ICBM fact sheets",
    burst: "air",
    defaultAirburstHeight: "optimal",
    deliverySystem: "Minuteman III (Mk12A RV)",
    category: "us-stockpile",
    note: "ICBM warhead; MIRV-capable bus designs historically.",
    references: ["https://www.sipri.org/sites/default/files/2021-06/yb21_10_wnf_210613.pdf"],
  },
  {
    id: "w87",
    label: "W87",
    designator: "W87",
    nation: "United States",
    year: 2006,
    yieldKt: 300,
    yieldSource: "SIPRI Minuteman Mk21 SERV",
    burst: "air",
    defaultAirburstHeight: "optimal",
    deliverySystem: "Minuteman III (Mk21 RV)",
    category: "us-stockpile",
    note: "Hardened ICBM warhead.",
    references: ["https://www.sipri.org/sites/default/files/2021-06/yb21_10_wnf_210613.pdf"],
  },
  {
    id: "b61-12",
    label: "B61-12",
    designator: "B61 Mod 12",
    nation: "United States",
    year: 2022,
    yieldKt: 50,
    yieldRangeKt: [0.3, 50],
    yieldSource: "Public dial-a-yield up to ~50 kt",
    burst: "air",
    defaultAirburstHeight: "optimal",
    deliverySystem: "Dual-capable aircraft (F-15E, F-16, B-2, etc.)",
    category: "us-stockpile",
    note: "Modern guided bomb; simulation uses upper public yield setting.",
    references: [
      "https://fas.org/publication/b61-12_nuclear_bomb/",
      "https://nuclearweaponarchive.org/Usa/Weapons/B61.html",
    ],
  },
  {
    id: "b83-1",
    label: "B83-1",
    designator: "B83 Mod 1",
    nation: "United States",
    year: 1983,
    yieldKt: 1200,
    yieldRangeKt: [100, 1200],
    yieldSource: "Variable yield; max ~1.2 Mt in unclassified sources",
    burst: "air",
    defaultAirburstHeight: "optimal",
    deliverySystem: "Strategic bomber / fighter (retirement planned)",
    category: "us-stockpile",
    note: "Highest-yield bomb in recent US inventory; variable yield weapon.",
    references: [
      "https://nuclearweaponarchive.org/Usa/Weapons/Allbombs.html",
      "https://en.wikipedia.org/wiki/Nuclear_weapon_yield",
    ],
  },
  {
    id: "uk-trident-holbrook",
    label: "Holbrook (UK Trident)",
    designator: "UK Trident RV",
    nation: "United Kingdom",
    year: 1994,
    yieldKt: 100,
    yieldSource: "UK Trident ~100 kt class (unclassified)",
    burst: "air",
    defaultAirburstHeight: "optimal",
    deliverySystem: "Trident II D5 (Vanguard SSBN)",
    category: "uk-stockpile",
    note: "UK stockpile uses Trident with warhead in the W76 yield class.",
    references: ["https://www.sipri.org/sites/default/files/2021-06/yb21_10_wnf_210613.pdf"],
  },
  {
    id: "rds-220-tsar-bomba",
    label: "Tsar Bomba (RDS-220)",
    designator: "AN602 / RDS-220",
    nation: "Soviet Union",
    year: 1961,
    yieldKt: 50_000,
    yieldRangeKt: [50_000, 57_000],
    yieldSource: "Test yield; ~50 Mt actual, ~100 Mt design with U-238 tamper",
    burst: "air",
    defaultAirburstHeight: "high",
    deliverySystem: "Tu-95 drop; parachute-retarded airburst ~4 km",
    category: "russia",
    note: "Largest single nuclear detonation; reduced from 100 Mt design.",
    references: [
      "https://en.wikipedia.org/wiki/Nuclear_weapon_yield",
      "https://en.wikipedia.org/wiki/Tsar_Bomba",
    ],
  },
  {
    id: "rds-1",
    label: "RDS-1 (Joe-1)",
    designator: "RDS-1",
    nation: "Soviet Union",
    year: 1949,
    yieldKt: 22,
    yieldRangeKt: [20, 25],
    yieldSource: "Semipalatinsk first Soviet test",
    burst: "air",
    defaultAirburstHeight: "optimal",
    deliverySystem: "Tower/airdrop test (first USSR device)",
    category: "russia",
    note: "First Soviet nuclear test; Fat Man analogue.",
    references: ["https://en.wikipedia.org/wiki/Nuclear_weapon_yield"],
  },
  {
    id: "tn-75-fr",
    label: "TN 75",
    designator: "TN 75",
    nation: "France",
    year: 1985,
    yieldKt: 300,
    yieldSource: "~300 kt class public estimates for MSBS/Triomphant",
    burst: "air",
    defaultAirburstHeight: "optimal",
    deliverySystem: "SLBM (M45 / M51 lineage)",
    category: "france",
    note: "Representative French strategic warhead yield class.",
    references: ["https://en.wikipedia.org/wiki/Nuclear_weapon_yield"],
  },
  {
    id: "ivy-mike",
    label: "Ivy Mike",
    designator: "Sausage device",
    nation: "United States",
    year: 1952,
    yieldKt: 10_400,
    yieldSource: "10.4 Mt first US thermonuclear test",
    burst: "surface",
    defaultAirburstHeight: "optimal",
    deliverySystem: "Enewetak surface structure (first Teller–Ulam device)",
    category: "landmark-test",
    note: "Surface burst; enormous local fallout — educational contrast to airburst stockpile.",
    references: ["https://en.wikipedia.org/wiki/Nuclear_weapon_yield"],
  },
  {
    id: "castle-bravo",
    label: "Castle Bravo",
    designator: "SHRIMP",
    nation: "United States",
    year: 1954,
    yieldKt: 15_000,
    yieldRangeKt: [15_000, 15_000],
    yieldSource: "15 Mt actual vs 6 Mt predicted",
    burst: "surface",
    defaultAirburstHeight: "optimal",
    deliverySystem: "Bikini Atoll surface test",
    category: "landmark-test",
    note: "Largest US test; severe fallout (Li-7 cross section).",
    references: ["https://en.wikipedia.org/wiki/Nuclear_weapon_yield"],
  },
  {
    id: "dprk-2017",
    label: "DPRK-2017 (est.)",
    designator: "6th nuclear test",
    nation: "North Korea",
    year: 2017,
    yieldKt: 150,
    yieldRangeKt: [100, 250],
    yieldSource: "Seismic yield estimates (uncertain)",
    burst: "surface",
    defaultAirburstHeight: "optimal",
    deliverySystem: "Underground / mountain test (modeled as surface for effects)",
    category: "contemporary-test",
    note: "Order-of-magnitude scenario only; yield highly uncertain.",
    references: ["https://en.wikipedia.org/wiki/Nuclear_weapon_yield"],
  },
] as const;

export const REAL_WEAPON_BY_ID: ReadonlyMap<string, RealWeaponPreset> = new Map(
  REAL_WEAPON_PRESETS.map((w) => [w.id, w])
);

export const ALL_WEAPON_YIELD_KT: readonly number[] = [
  ...new Set(REAL_WEAPON_PRESETS.map((w) => w.yieldKt)),
];

/** @deprecated Generic demos — prefer {@link REAL_WEAPON_PRESETS}. */
export const HYPOTHETICAL_PRESETS: ScenarioPreset[] = [
  {
    id: "demo-15kt-air",
    label: "Generic · 15 kt airburst",
    yieldKt: 15,
    burst: "air",
    note: "Quick Hiroshima-scale comparison without naming a device.",
  },
];

export const WEAPON_CATEGORY_LABELS: Record<WeaponCategory, string> = {
  historical: "Historical combat use",
  "us-stockpile": "United States (stockpile)",
  "uk-stockpile": "United Kingdom",
  russia: "Russia / USSR",
  france: "France",
  "landmark-test": "Landmark tests",
  "contemporary-test": "Recent tests (uncertain)",
};

export function weaponsInCategory(category: WeaponCategory): RealWeaponPreset[] {
  return REAL_WEAPON_PRESETS.filter((w) => w.category === category);
}

export function findWeaponPreset(id: string | undefined): RealWeaponPreset | undefined {
  if (!id) return undefined;
  return REAL_WEAPON_BY_ID.get(id);
}

export function weaponYieldLabel(w: RealWeaponPreset): string {
  if (w.yieldRangeKt) {
    const [lo, hi] = w.yieldRangeKt;
    if (lo !== hi) return `${lo}–${hi} kt (nominal ${w.yieldKt} kt)`;
  }
  return `${w.yieldKt} kt`;
}

/** Burst type and HOB defaults tuned to how the device was used or is deployed. */
export function weaponScenarioDefaults(w: RealWeaponPreset): {
  yieldKt: number;
  burst: BurstType;
  airburstHeight: AirburstHeight;
} {
  return {
    yieldKt: w.yieldKt,
    burst: w.burst,
    airburstHeight: w.defaultAirburstHeight,
  };
}