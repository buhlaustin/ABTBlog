// Phase 3B: 20 Real-World Studios, Parent/Subsidiary Consolidation,
// Historical Market Share (5 metrics), and Era-Accurate Studio Leadership.
import { studios, credits } from "./studios.js";
import { benchmarks } from "./benchmarks.js";
import { clamp, monthIndex, news, roll } from "./world.js";

export const STUDIO_PROFILES = [
  {
    label: "Walt Disney Pictures",
    focus: "Blockbusters",
    founded: 1923,
    cadence: 10,
    ownership: [{ parent: "The Walt Disney Company", fromYear: 1923 }],
    executives: [
      { name: "Dick Cook", title: "Chairman, Walt Disney Studios", startYear: 2002, endYear: 2009, age2026: 76, skill: 84, rep: 85, dualProducer: false },
      { name: "Rich Ross", title: "Chairman, Walt Disney Studios", startYear: 2009, endYear: 2012, age2026: 65, skill: 74, rep: 75, dualProducer: false },
      { name: "Alan Horn", title: "Chairman, Walt Disney Studios", startYear: 2012, endYear: 2021, age2026: 83, skill: 95, rep: 96, dualProducer: false },
      { name: "Sean Bailey", title: "President, Walt Disney Pictures", startYear: 2022, endYear: 2024, age2026: 56, skill: 85, rep: 85, dualProducer: true },
      { name: "David Greenbaum", title: "President, Disney Live Action & 20th Century", startYear: 2024, endYear: null, age2026: 48, skill: 88, rep: 89, dualProducer: false },
    ],
  },
  {
    label: "Marvel Studios",
    focus: "Franchises",
    founded: 1993,
    cadence: 14,
    ownership: [
      { parent: "Marvel Entertainment (Independent)", fromYear: 1993, toYear: 2009, toMonth: 12 },
      { parent: "The Walt Disney Company", fromYear: 2010, fromMonth: 1 },
    ],
    executives: [
      { name: "Avi Arad", title: "Chairman & CEO, Marvel Studios", startYear: 1998, endYear: 2006, age2026: 78, skill: 82, rep: 83, dualProducer: true },
      { name: "Kevin Feige", title: "President, Marvel Studios", startYear: 2007, endYear: null, age2026: 53, skill: 97, rep: 97, dualProducer: true },
    ],
  },
  {
    label: "Pixar Animation Studios",
    focus: "Prestige",
    founded: 1986,
    cadence: 22,
    ownership: [
      { parent: "Pixar (Independent)", fromYear: 1986, toYear: 2006, toMonth: 4 },
      { parent: "The Walt Disney Company", fromYear: 2006, fromMonth: 5 },
    ],
    executives: [
      { name: "Ed Catmull", title: "President, Pixar Animation Studios", startYear: 1986, endYear: 2018, age2026: 81, skill: 95, rep: 96, dualProducer: false },
      { name: "Jim Morris", title: "President, Pixar Animation Studios", startYear: 2018, endYear: null, age2026: 71, skill: 90, rep: 91, dualProducer: true },
    ],
  },
  {
    label: "Lucasfilm",
    focus: "Franchises",
    founded: 1971,
    cadence: 24,
    ownership: [
      { parent: "Lucasfilm Ltd. (Independent)", fromYear: 1971, toYear: 2012, toMonth: 12 },
      { parent: "The Walt Disney Company", fromYear: 2013, fromMonth: 1 },
    ],
    executives: [
      { name: "George Lucas", title: "Chairman & CEO, Lucasfilm", startYear: 1971, endYear: 2012, age2026: 82, skill: 94, rep: 97, dualProducer: true },
      { name: "Kathleen Kennedy", title: "President, Lucasfilm", startYear: 2012, endYear: null, age2026: 73, skill: 91, rep: 92, dualProducer: true },
    ],
  },
  {
    label: "20th Century Studios",
    focus: "Blockbusters",
    founded: 1935,
    cadence: 12,
    ownership: [
      { parent: "21st Century Fox", fromYear: 1935, toYear: 2019, toMonth: 2 },
      { parent: "The Walt Disney Company", fromYear: 2019, fromMonth: 3 },
    ],
    executives: [
      { name: "Jim Gianopulos", title: "Chairman & CEO, 20th Century Fox", startYear: 2000, endYear: 2016, age2026: 74, skill: 89, rep: 90, dualProducer: false },
      { name: "Stacey Snider", title: "Chairman & CEO, 20th Century Fox", startYear: 2016, endYear: 2019, age2026: 65, skill: 88, rep: 89, dualProducer: false },
      { name: "Steve Asbell", title: "President, 20th Century Studios", startYear: 2020, endYear: null, age2026: 54, skill: 85, rep: 85, dualProducer: false },
    ],
  },
  {
    label: "Searchlight Pictures",
    focus: "Prestige",
    founded: 1994,
    cadence: 18,
    ownership: [
      { parent: "21st Century Fox", fromYear: 1994, toYear: 2019, toMonth: 2 },
      { parent: "The Walt Disney Company", fromYear: 2019, fromMonth: 3 },
    ],
    executives: [
      { name: "Nancy Utley", title: "Co-Chairman, Searchlight Pictures", startYear: 2000, endYear: 2021, age2026: 71, skill: 92, rep: 94, dualProducer: false },
      { name: "Matthew Greenfield", title: "President, Searchlight Pictures", startYear: 2021, endYear: null, age2026: 57, skill: 90, rep: 91, dualProducer: false },
    ],
  },
  {
    label: "Universal Pictures",
    focus: "Blockbusters",
    founded: 1912,
    cadence: 9,
    ownership: [{ parent: "Comcast / NBCUniversal", fromYear: 1912 }],
    executives: [
      { name: "Ron Meyer", title: "President & COO, Universal Studios", startYear: 1995, endYear: 2013, age2026: 81, skill: 90, rep: 92, dualProducer: false },
      { name: "Donna Langley", title: "Chairman, NBCUniversal Studio Group", startYear: 2013, endYear: null, age2026: 58, skill: 95, rep: 96, dualProducer: false },
    ],
  },
  {
    label: "Illumination",
    focus: "Franchises",
    founded: 2007,
    cadence: 20,
    ownership: [{ parent: "Comcast / NBCUniversal", fromYear: 2007 }],
    executives: [
      { name: "Chris Meledandri", title: "Founder & CEO, Illumination", startYear: 2007, endYear: null, age2026: 67, skill: 94, rep: 93, dualProducer: true },
    ],
  },
  {
    label: "DreamWorks Animation",
    focus: "Franchises",
    founded: 1994,
    cadence: 18,
    ownership: [
      { parent: "DreamWorks Animation (Independent)", fromYear: 1994, toYear: 2016, toMonth: 7 },
      { parent: "Comcast / NBCUniversal", fromYear: 2016, fromMonth: 8 },
    ],
    executives: [
      { name: "Jeffrey Katzenberg", title: "CEO, DreamWorks Animation", startYear: 1994, endYear: 2016, age2026: 75, skill: 92, rep: 91, dualProducer: true },
      { name: "Margie Cohn", title: "President, DreamWorks Animation", startYear: 2016, endYear: null, age2026: 69, skill: 87, rep: 87, dualProducer: false },
    ],
  },
  {
    label: "Focus Features",
    focus: "Prestige",
    founded: 2002,
    cadence: 18,
    ownership: [{ parent: "Comcast / NBCUniversal", fromYear: 2002 }],
    executives: [
      { name: "James Schamus", title: "CEO, Focus Features", startYear: 2002, endYear: 2013, age2026: 66, skill: 90, rep: 92, dualProducer: true },
      { name: "Peter Schlessel", title: "CEO, Focus Features", startYear: 2014, endYear: 2016, age2026: 64, skill: 80, rep: 80, dualProducer: false },
      { name: "Peter Kujawski", title: "Chairman, Focus Features", startYear: 2016, endYear: null, age2026: 49, skill: 88, rep: 89, dualProducer: false },
    ],
  },
  {
    label: "Warner Bros. Pictures",
    focus: "Blockbusters",
    founded: 1923,
    cadence: 9,
    ownership: [
      { parent: "Time Warner", fromYear: 1923, toYear: 2017, toMonth: 12 },
      { parent: "WarnerMedia", fromYear: 2018, fromMonth: 1, toYear: 2021, toMonth: 12 },
      { parent: "Warner Bros. Discovery", fromYear: 2022, fromMonth: 1 },
    ],
    executives: [
      { name: "Barry Meyer", title: "Chairman & CEO, Warner Bros.", startYear: 1999, endYear: 2013, age2026: 82, skill: 91, rep: 93, dualProducer: false },
      { name: "Kevin Tsujihara", title: "Chairman & CEO, Warner Bros.", startYear: 2013, endYear: 2019, age2026: 61, skill: 80, rep: 78, dualProducer: false },
      { name: "Toby Emmerich", title: "Chairman, Warner Bros. Pictures Group", startYear: 2019, endYear: 2022, age2026: 63, skill: 86, rep: 86, dualProducer: false },
      { name: "Michael De Luca & Pam Abdy", title: "Co-Chairs & CEOs, Warner Bros. Motion Picture Group", startYear: 2022, endYear: null, age2026: 60, skill: 91, rep: 90, dualProducer: true },
    ],
  },
  {
    label: "New Line Cinema",
    focus: "Horror",
    founded: 1967,
    cadence: 16,
    ownership: [
      { parent: "Time Warner", fromYear: 1967, toYear: 2017, toMonth: 12 },
      { parent: "WarnerMedia", fromYear: 2018, fromMonth: 1, toYear: 2021, toMonth: 12 },
      { parent: "Warner Bros. Discovery", fromYear: 2022, fromMonth: 1 },
    ],
    executives: [
      { name: "Robert Shaye", title: "Co-Chairman & Co-CEO, New Line Cinema", startYear: 1967, endYear: 2008, age2026: 87, skill: 91, rep: 92, dualProducer: true },
      { name: "Toby Emmerich", title: "President & COO, New Line Cinema", startYear: 2008, endYear: 2018, age2026: 63, skill: 88, rep: 88, dualProducer: false },
      { name: "Richard Brener", title: "President & CCO, New Line Cinema", startYear: 2018, endYear: null, age2026: 54, skill: 87, rep: 87, dualProducer: false },
    ],
  },
  {
    label: "Columbia Pictures",
    focus: "Action",
    founded: 1924,
    cadence: 10,
    ownership: [{ parent: "Sony Corporation", fromYear: 1924 }],
    executives: [
      { name: "Amy Pascal", title: "Co-Chairman, Sony Pictures Entertainment", startYear: 2000, endYear: 2015, age2026: 68, skill: 90, rep: 90, dualProducer: true },
      { name: "Tom Rothman", title: "Chairman & CEO, Sony Pictures Motion Picture Group", startYear: 2015, endYear: null, age2026: 71, skill: 90, rep: 89, dualProducer: false },
    ],
  },
  {
    label: "Sony Pictures Animation",
    focus: "Franchises",
    founded: 2002,
    cadence: 20,
    ownership: [{ parent: "Sony Corporation", fromYear: 2002 }],
    executives: [
      { name: "Michelle Raimo Kouyate", title: "President of Production, Sony Pictures Animation", startYear: 2010, endYear: 2014, age2026: 59, skill: 80, rep: 80, dualProducer: true },
      { name: "Kristine Belson", title: "President, Sony Pictures Animation", startYear: 2015, endYear: null, age2026: 61, skill: 91, rep: 92, dualProducer: true },
    ],
  },
  {
    label: "Paramount Pictures",
    focus: "Variety",
    founded: 1912,
    cadence: 11,
    ownership: [
      { parent: "Viacom", fromYear: 1912, toYear: 2019, toMonth: 11 },
      { parent: "ViacomCBS", fromYear: 2019, fromMonth: 12, toYear: 2022, toMonth: 1 },
      { parent: "Paramount Global", fromYear: 2022, fromMonth: 2 },
    ],
    executives: [
      { name: "Brad Grey", title: "Chairman & CEO, Paramount Pictures", startYear: 2005, endYear: 2017, age2026: 68, skill: 86, rep: 86, dualProducer: true },
      { name: "Jim Gianopulos", title: "Chairman & CEO, Paramount Pictures", startYear: 2017, endYear: 2021, age2026: 74, skill: 90, rep: 91, dualProducer: false },
      { name: "Brian Robbins", title: "President & CEO, Paramount Pictures", startYear: 2021, endYear: null, age2026: 62, skill: 84, rep: 83, dualProducer: true },
    ],
  },
  {
    label: "Lionsgate",
    focus: "Action",
    founded: 1997,
    cadence: 13,
    ownership: [{ parent: "Lionsgate Entertainment", fromYear: 1997 }],
    executives: [
      { name: "Jon Feltheimer", title: "CEO, Lionsgate", startYear: 2000, endYear: 2018, age2026: 75, skill: 86, rep: 86, dualProducer: false },
      { name: "Joe Drake", title: "Chair, Lionsgate Motion Picture Group", startYear: 2018, endYear: 2023, age2026: 64, skill: 84, rep: 84, dualProducer: true },
      { name: "Adam Fogelson", title: "Chair, Lionsgate Motion Picture Group", startYear: 2024, endYear: null, age2026: 54, skill: 85, rep: 85, dualProducer: false },
    ],
  },
  {
    label: "A24",
    focus: "Prestige",
    founded: 2012,
    cadence: 16,
    ownership: [{ parent: "A24 (Independent)", fromYear: 2012 }],
    executives: [
      { name: "Daniel Katz & David Fenkel", title: "Co-Founders, A24", startYear: 2012, endYear: null, age2026: 48, skill: 93, rep: 96, dualProducer: false },
    ],
  },
  {
    label: "Metro-Goldwyn-Mayer",
    focus: "Action",
    founded: 1924,
    cadence: 16,
    ownership: [
      { parent: "MGM Holdings (Independent)", fromYear: 1924, toYear: 2022, toMonth: 2 },
      { parent: "Amazon MGM Studios", fromYear: 2022, fromMonth: 3 },
    ],
    executives: [
      { name: "Gary Barber", title: "Chairman & CEO, MGM", startYear: 2010, endYear: 2018, age2026: 69, skill: 84, rep: 84, dualProducer: true },
      { name: "Michael De Luca", title: "Chairman, MGM Film Group", startYear: 2020, endYear: 2022, age2026: 60, skill: 89, rep: 89, dualProducer: true },
      { name: "Courtenay Valenti", title: "Head of Film, Amazon MGM Studios", startYear: 2023, endYear: null, age2026: 57, skill: 88, rep: 88, dualProducer: false },
    ],
  },
  {
    label: "Blumhouse Productions",
    focus: "Horror",
    founded: 2000,
    cadence: 14,
    ownership: [{ parent: "Blumhouse (Independent)", fromYear: 2000 }],
    executives: [
      { name: "Jason Blum", title: "Founder & CEO, Blumhouse Productions", startYear: 2000, endYear: null, age2026: 57, skill: 94, rep: 93, dualProducer: true },
    ],
  },
  {
    label: "Neon",
    focus: "Prestige",
    founded: 2017,
    cadence: 18,
    ownership: [{ parent: "Neon (Independent)", fromYear: 2017 }],
    executives: [
      { name: "Tom Quinn", title: "Founder & CEO, Neon", startYear: 2017, endYear: null, age2026: 55, skill: 91, rep: 93, dualProducer: false },
    ],
  },
];

const PROFILE_BY_LABEL = new Map(STUDIO_PROFILES.map((p) => [p.label, p]));

const SUCCESSOR_FIRST = [
  "Claire", "David", "Rachel", "Marcus", "Hannah", "Nathan", "Sophia", "Victor",
  "Lauren", "Daniel", "Olivia", "Adrian", "Maya", "Julian", "Rebecca", "Owen",
];
const SUCCESSOR_LAST = [
  "Whitmore", "Keller", "Prescott", "Delgado", "Sterling", "Bramwell", "Chambers",
  "Hartman", "Sinclair", "Alvarez", "Vance", "Mercer", "Donovan", "Kowalski",
];

export function simDate(s, week = s.week) {
  const year = s.year + Math.floor(week / 52);
  const month = monthIndex(week) + 1;
  return { year, month };
}

export function studioProfile(label) {
  return PROFILE_BY_LABEL.get(label) || null;
}

export function studioDisplayName(label, year, month = 1) {
  void month;
  if (label === "20th Century Studios") {
    return year < 2020 ? "20th Century Fox" : "20th Century Studios";
  }
  if (label === "Searchlight Pictures") {
    return year < 2020 ? "Fox Searchlight Pictures" : "Searchlight Pictures";
  }
  return label;
}

export function studioDisplayNameAt(s, label, week = s?.week ?? 0) {
  const { year, month } = simDate(s || { year: 2026, week: 0 }, week);
  return studioDisplayName(label, year, month);
}

// Historical valuation scaling (2026 = 1.0; earlier eras scaled down realistically)
export function historicalValuationScale(year = 2026) {
  const y = Number(year) || 2026;
  if (y < 2026) {
    return Math.max(0.25, Math.min(1.0, 1 / 1.045 ** (2026 - y)));
  }
  if (y > 2026) {
    return Math.min(1.6, 1.02 ** (y - 2026));
  }
  return 1.0;
}

export function parentAtDate(studioLabel, year, month = 1) {
  const profile = PROFILE_BY_LABEL.get(studioLabel);
  if (!profile) return studioLabel + " (Independent)";
  const ym = year * 12 + (month - 1);
  for (const seg of profile.ownership) {
    const start = seg.fromYear * 12 + ((seg.fromMonth || 1) - 1);
    const end = seg.toYear != null ? seg.toYear * 12 + ((seg.toMonth || 12) - 1) : Infinity;
    if (ym >= start && ym <= end) return seg.parent;
  }
  return profile.ownership[0].parent;
}

export function historicalExecutiveAtYear(studioLabel, year) {
  const profile = PROFILE_BY_LABEL.get(studioLabel);
  if (!profile || !profile.executives.length) return null;
  for (const ex of profile.executives) {
    const end = ex.endYear ?? Infinity;
    if (year >= ex.startYear && year <= end) return ex;
  }
  if (year < profile.executives[0].startYear) return profile.executives[0];
  return profile.executives.at(-1);
}

// Return all historical benchmark films strictly gated by the simulation timeline & date.
export function eligibleHistoricalFilms(s, week = s.week) {
  void week;
  if (s.timeline === "fictional") return [];
  // Strictly pre-start (< s.year): in historical mode, post-start films (>= s.year)
  // enter as live scheduled releases in s.competition with zero static duplicates.
  const maxYear = (s.year || 2026) - 1;
  const rows = [];
  for (let i = 0; i < benchmarks.length; i++) {
    const [title, year, gross, dom, reported, estimated] = benchmarks[i];
    if (year > maxYear) continue;
    rows.push({
      key: "hist:" + i,
      id: "history" + i,
      title,
      year,
      gross,
      dom,
      studio: credits[i],
      reported: reported || null,
      estimated: Boolean(estimated),
      historical: true,
    });
  }
  return rows;
}

// Initialize studio leadership roster for all active companies cleanly & idempotently.
export function initStudioLeadership(s) {
  if (!s) return s;
  s.studioExecutives ??= [];
  const byStudio = new Map(
    s.studioExecutives
      .filter((e) => !e.retired && e.currentStudio)
      .map((e) => [e.currentStudio, e]),
  );
  for (const c of s.companies || []) {
    const existing = byStudio.get(c.label);
    if (existing) {
      c.executiveId = existing.id;
      continue;
    }
    const hist = historicalExecutiveAtYear(c.label, s.year);
    const id = s.studioExecutives.length;
    const baseAge = hist ? Math.max(32, hist.age2026 - (2026 - s.year)) : 48;
    const exec = {
      id,
      name: hist ? hist.name : c.label + " Studio Chief",
      title: hist ? hist.title : "President, " + c.label,
      role: "Studio Executive",
      currentStudio: c.label,
      dualProducer: Boolean(hist?.dualProducer),
      age: baseAge,
      retireAt: Math.max(72, baseAge + 8),
      skill: hist ? hist.skill : 82,
      reputation: hist ? hist.rep : 82,
      retired: false,
      tenures: [
        {
          studio: c.label,
          title: hist ? hist.title : "President, " + c.label,
          startYear: hist ? Math.min(hist.startYear, s.year) : s.year,
          endYear: null,
        },
      ],
    };
    s.studioExecutives.push(exec);
    c.executiveId = id;
    byStudio.set(c.label, exec);
  }
  return s.studioExecutives;
}

export function studioExecutive(s, company) {
  if (!company) return null;
  initStudioLeadership(s);
  return (
    s.studioExecutives.find((e) => e.id === company.executiveId) ||
    s.studioExecutives.find((e) => e.currentStudio === company.label && !e.retired) ||
    null
  );
}

// Yearly executive aging, retirement, and succession (called on week % 52 === 0 when week > 0).
export function executiveWeek(s) {
  if (!s.week || s.week % 52 !== 0) return;
  initStudioLeadership(s);
  const { year } = simDate(s);
  for (const c of s.companies || []) {
    if (c.acquired) continue;
    const ex = studioExecutive(s, c);
    if (!ex || ex.retired) continue;
    ex.age = (ex.age || 50) + 1;
    if (s.rules?.noRetire || s.rules?.stableTeam) continue;
    const shouldRetire = ex.age >= (ex.retireAt || 74);
    const poorStepDown = ex.age >= 60 && (c.prestige || 50) < 35 && roll(s, 6) === 0;
    if (!shouldRetire && !poorStepDown) continue;
    ex.retired = true;
    ex.currentStudio = null;
    const lastTenure = ex.tenures?.at(-1);
    if (lastTenure && lastTenure.endYear == null) lastTenure.endYear = year;

    // Promote / appoint successor
    const first = SUCCESSOR_FIRST[roll(s, SUCCESSOR_FIRST.length)];
    const last = SUCCESSOR_LAST[roll(s, SUCCESSOR_LAST.length)];
    const newId = s.studioExecutives.length;
    const age = 41 + roll(s, 14);
    const successor = {
      id: newId,
      name: first + " " + last,
      title: "President, " + c.label,
      role: "Studio Executive",
      currentStudio: c.label,
      dualProducer: false,
      age,
      retireAt: Math.max(72, age + 14),
      skill: 76 + roll(s, 18),
      reputation: 74 + roll(s, 18),
      retired: false,
      tenures: [
        {
          studio: c.label,
          title: "President, " + c.label,
          startYear: year,
          endYear: null,
        },
      ],
    };
    s.studioExecutives.push(successor);
    c.executiveId = newId;
    news(
      s,
      "Executive succession · " +
        ex.name +
        (shouldRetire ? " retires from " : " steps down at ") +
        c.label +
        "; " +
        successor.name +
        " named President",
    );
  }
}

// Compute all 5 distinct financial/market metrics for every studio (plus player studio)
// with ZERO double-counting of subsidiaries or co-productions.
export function computeStudioMetrics(s) {
  const { year: simYear, month: simMonth } = simDate(s);
  const histFilms = eligibleHistoricalFilms(s);
  const trailingYear = s.year - 1;
  // Prorate trailing historical year smoothly across the first 52 simulated weeks
  const histWeight = s.timeline === "fictional" ? 0 : Math.max(0, (52 - s.week) / 52);

  // Build map of studio buckets
  const buckets = new Map();
  const ensure = (label, opts = {}) => {
    if (!buckets.has(label)) {
      buckets.set(label, {
        label,
        displayName: opts.isPlayer ? label : studioDisplayName(label, simYear, simMonth),
        isPlayer: Boolean(opts.isPlayer),
        companyIndex: opts.companyIndex ?? null,
        acquired: Boolean(opts.acquired),
        parent: opts.parent ?? parentAtDate(label, simYear, simMonth),
        lifetimeBoxOffice: 0,
        annualGross: 0,
        rolling52WeekGross: 0,
        studioRevenue: 0, // simulated studio net receipts ONLY
        historicalRecords: { count: 0, lifetimeGross: 0, lastYearGross: 0, films: [] },
        simulatedFilms: [],
        filmKeys: new Set(),
      });
    }
    return buckets.get(label);
  };

  ensure(s.studio, { isPlayer: true, parent: s.studio });
  (s.companies || []).forEach((c, idx) => {
    const parent = c.acquired ? s.studio : parentAtDate(c.label, simYear, simMonth);
    ensure(c.label, { companyIndex: idx, acquired: c.acquired, parent });
  });

  // Track unique industry-wide film keys so totals NEVER double-count
  const industryAnnualSeen = new Set();
  const industryRollingSeen = new Set();
  let industryAnnualTotal = 0;
  let industryRollingTotal = 0;

  // 1. Historical pre-start films (NEVER credited to studioRevenue or cash!)
  for (const h of histFilms) {
    const b = ensure(h.studio, { parent: parentAtDate(h.studio, simYear, simMonth) });
    if (b.filmKeys.has(h.key)) continue;
    b.filmKeys.add(h.key);
    b.lifetimeBoxOffice += h.gross;
    b.historicalRecords.count += 1;
    b.historicalRecords.lifetimeGross += h.gross;
    b.historicalRecords.films.push(h);

    if (h.year === trailingYear) {
      b.historicalRecords.lastYearGross += h.gross;
      if (histWeight > 0) {
        const weighted = Math.round(h.gross * histWeight);
        b.rolling52WeekGross += weighted;
        if (!industryRollingSeen.has(h.key)) {
          industryRollingSeen.add(h.key);
          industryRollingTotal += weighted;
        }
      }
    }
    if (h.year === simYear) {
      b.annualGross += h.gross;
      if (!industryAnnualSeen.has(h.key)) {
        industryAnnualSeen.add(h.key);
        industryAnnualTotal += h.gross;
      }
    }
  }

  // 2. Simulated player films (co-productions counted ONCE for WW gross!)
  for (const f of s.films || []) {
    if (f.release == null || f.release > s.week || f.stage === "Cancelled") continue;
    const ww = (f.dom || 0) + (f.int || 0);
    const key = "sim:" + f.id;
    const b = ensure(s.studio, { isPlayer: true, parent: s.studio });
    if (b.filmKeys.has(key)) continue;
    b.filmKeys.add(key);
    b.lifetimeBoxOffice += ww;
    b.studioRevenue += f.revenue || 0;
    const fYear = s.year + Math.floor(f.release / 52);
    b.simulatedFilms.push({
      key,
      id: f.id,
      title: f.title,
      year: fYear,
      gross: ww,
      dom: f.dom || 0,
      revenue: f.revenue || 0,
      coProduction: Boolean(f.coProduction),
      historical: false,
    });
    if (fYear === simYear) {
      b.annualGross += ww;
      if (!industryAnnualSeen.has(key)) {
        industryAnnualSeen.add(key);
        industryAnnualTotal += ww;
      }
    }
    if (f.release >= s.week - 51 && f.release <= s.week) {
      b.rolling52WeekGross += ww;
      if (!industryRollingSeen.has(key)) {
        industryRollingSeen.add(key);
        industryRollingTotal += ww;
      }
    }
    // Attribute theatrical re-releases occurring in later years / rolling window without double-counting.
    // Multi-week re-releases attribute each week's gross to the year / window that week fell in;
    // legacy one-week entries (no weekly breakdown) attribute their total to the launch week.
    for (const [rIdx, rr] of (f.reReleases || []).entries()) {
      const rrKey = key + ":rr:" + rIdx;
      const startWeek = rr.startWeek ?? rr.week ?? 0;
      const slices =
        Array.isArray(rr.weekly) && rr.weekly.length
          ? rr.weekly.map((w) => ({ week: w.week ?? startWeek, total: w.total || 0 }))
          : [{ week: startWeek, total: rr.total || 0, year: rr.year }];
      let annualAdd = 0;
      let rollingAdd = 0;
      for (const sl of slices) {
        const slYear = sl.year ?? s.year + Math.floor(sl.week / 52);
        if (fYear !== simYear && slYear === simYear) annualAdd += sl.total;
        if (
          !(f.release >= s.week - 51 && f.release <= s.week) &&
          sl.week >= s.week - 51 &&
          sl.week <= s.week
        )
          rollingAdd += sl.total;
      }
      if (annualAdd) {
        b.annualGross += annualAdd;
        if (!industryAnnualSeen.has(rrKey)) {
          industryAnnualSeen.add(rrKey);
          industryAnnualTotal += annualAdd;
        }
      }
      if (rollingAdd) {
        b.rolling52WeekGross += rollingAdd;
        if (!industryRollingSeen.has(rrKey)) {
          industryRollingSeen.add(rrKey);
          industryRollingTotal += rollingAdd;
        }
      }
    }
  }

  // 3. Simulated rival films
  for (const x of s.competition || []) {
    if (x.release == null || x.release > s.week) continue;
    const comp = s.companies?.[x.company];
    if (!comp) continue;
    const ww = (x.dom || 0) + (x.int || 0);
    const key = "sim:" + x.id;
    const b = ensure(comp.label, {
      companyIndex: x.company,
      acquired: comp.acquired,
      parent: comp.acquired ? s.studio : parentAtDate(comp.label, simYear, simMonth),
    });
    if (b.filmKeys.has(key)) continue;
    b.filmKeys.add(key);
    b.lifetimeBoxOffice += ww;
    b.studioRevenue += x.revenue || 0;
    const fYear = s.year + Math.floor(x.release / 52);
    b.simulatedFilms.push({
      key,
      id: x.id,
      title: x.title,
      year: fYear,
      gross: ww,
      dom: x.dom || 0,
      revenue: x.revenue || 0,
      historical: false,
    });
    if (fYear === simYear) {
      b.annualGross += ww;
      if (!industryAnnualSeen.has(key)) {
        industryAnnualSeen.add(key);
        industryAnnualTotal += ww;
      }
    }
    if (x.release >= s.week - 51 && x.release <= s.week) {
      b.rolling52WeekGross += ww;
      if (!industryRollingSeen.has(key)) {
        industryRollingSeen.add(key);
        industryRollingTotal += ww;
      }
    }
  }

  // On Day 1 before any simYear films release, fall back annualShare reference to trailingYear if available
  const useTrailingForAnnual = industryAnnualTotal === 0 && histWeight > 0;

  const rows = [];
  for (const b of buckets.values()) {
    const annualNum = useTrailingForAnnual ? b.historicalRecords.lastYearGross : b.annualGross;
    const annualDen = useTrailingForAnnual
      ? Math.max(1, [...buckets.values()].reduce((n, x) => n + x.historicalRecords.lastYearGross, 0))
      : Math.max(1, industryAnnualTotal);
    const rollingDen = Math.max(1, industryRollingTotal);
    const company = b.companyIndex != null ? s.companies[b.companyIndex] : null;
    const exec = company ? studioExecutive(s, company) : null;
    rows.push({
      label: b.label,
      displayName: b.displayName || (b.isPlayer ? b.label : studioDisplayName(b.label, simYear, simMonth)),
      isPlayer: b.isPlayer,
      companyIndex: b.companyIndex,
      acquired: b.acquired,
      parent: b.parent,
      executive: exec,
      prestige: b.isPlayer ? (s.prestige ?? s.rep ?? 0) : (company?.prestige ?? 30),
      reputation: b.isPlayer ? (s.rep ?? 0) : (company?.reputation ?? company?.prestige ?? 30),
      industryInfluence: company?.industryInfluence ?? (b.isPlayer ? (s.rep ?? 0) : 30),
      lifetimeBoxOffice: b.lifetimeBoxOffice,
      annualGross: annualNum,
      annualMarketShare: annualDen > 0 ? Number(((100 * annualNum) / annualDen).toFixed(2)) : 0,
      rolling52WeekGross: b.rolling52WeekGross,
      rolling52WeekMarketShare: industryRollingTotal > 0 ? Number(((100 * b.rolling52WeekGross) / rollingDen).toFixed(2)) : 0,
      studioRevenue: b.studioRevenue,
      historicalRecords: b.historicalRecords,
      simulatedFilms: b.simulatedFilms,
      filmKeys: b.filmKeys,
    });
  }

  rows.sort((a, b) => b.rolling52WeekGross - a.rolling52WeekGross || b.lifetimeBoxOffice - a.lifetimeBoxOffice);
  return {
    simYear,
    simMonth,
    industryAnnualTotal: useTrailingForAnnual
      ? rows.reduce((n, r) => n + r.annualGross, 0)
      : industryAnnualTotal,
    industryRollingTotal,
    rows,
  };
}

// Parent-company consolidated performance across subsidiaries owned at current simDate.
// Strictly deduplicates by film key so subsidiaries and co-productions are NEVER double-counted.
export function computeParentRollups(s) {
  const { simYear, simMonth, industryAnnualTotal, industryRollingTotal, rows } = computeStudioMetrics(s);
  const parents = new Map();

  for (const r of rows) {
    // Only include player studio and the 20 tracked studios in the parent directory
    if (!r.isPlayer && r.companyIndex == null && !PROFILE_BY_LABEL.has(r.label)) continue;
    const pName = r.parent;
    if (!parents.has(pName)) {
      parents.set(pName, {
        parent: pName,
        isPlayerGroup: pName === s.studio,
        subsidiaries: [],
        lifetimeBoxOffice: 0,
        annualGross: 0,
        rolling52WeekGross: 0,
        studioRevenue: 0,
        historicalCount: 0,
        historicalGross: 0,
        seenKeys: new Set(),
      });
    }
    const g = parents.get(pName);
    g.subsidiaries.push(r.label);
    // Deduplicate every film by unique key across all subsidiaries of this parent
    for (const h of r.historicalRecords.films) {
      if (g.seenKeys.has(h.key)) continue;
      g.seenKeys.add(h.key);
      g.lifetimeBoxOffice += h.gross;
      g.historicalCount += 1;
      g.historicalGross += h.gross;
    }
    for (const sf of r.simulatedFilms) {
      if (g.seenKeys.has(sf.key)) continue;
      g.seenKeys.add(sf.key);
      g.lifetimeBoxOffice += sf.gross;
      g.studioRevenue += sf.revenue || 0;
    }
    // Annual & rolling gross already deduplicated per studio; sum across distinct subsidiaries
    g.annualGross += r.annualGross;
    g.rolling52WeekGross += r.rolling52WeekGross;
  }

  const list = [...parents.values()].map((g) => ({
    parent: g.parent,
    isPlayerGroup: g.isPlayerGroup,
    subsidiaries: g.subsidiaries,
    subsidiaryCount: g.subsidiaries.length,
    lifetimeBoxOffice: g.lifetimeBoxOffice,
    annualGross: g.annualGross,
    annualMarketShare: industryAnnualTotal > 0 ? Number(((100 * g.annualGross) / industryAnnualTotal).toFixed(2)) : 0,
    rolling52WeekGross: g.rolling52WeekGross,
    rolling52WeekMarketShare: industryRollingTotal > 0 ? Number(((100 * g.rolling52WeekGross) / industryRollingTotal).toFixed(2)) : 0,
    studioRevenue: g.studioRevenue,
    historicalRecords: { count: g.historicalCount, lifetimeGross: g.historicalGross },
  }));

  list.sort((a, b) => b.rolling52WeekGross - a.rolling52WeekGross || b.lifetimeBoxOffice - a.lifetimeBoxOffice);
  return { simYear, simMonth, industryAnnualTotal, industryRollingTotal, parents: list };
}

// Idempotently initialize historical studio reputation, prestige, franchise recognition,
// market share & leadership for the chosen start year. NEVER credits historical box office to cash!

export const STUDIO_GROUNDING_MAP = {
  "Walt Disney Pictures": {
    focus: "Family / Blockbusters",
    tier: "Major",
    baseValuationK: 4200000,
    franchises: ["The Lion King", "Frozen", "Pirates of the Caribbean", "Zootopia", "Aladdin", "Beauty and the Beast", "Maleficent"],
  },
  "Marvel Studios": {
    focus: "Superheroes / Blockbusters",
    tier: "Major Subsidiary",
    baseValuationK: 6500000,
    franchises: ["The Avengers", "Iron Man", "Captain America", "Thor", "Guardians of the Galaxy", "Black Panther", "Doctor Strange"],
  },
  "Pixar Animation Studios": {
    focus: "Animation / Family",
    tier: "Major Subsidiary",
    baseValuationK: 4800000,
    franchises: ["Toy Story", "The Incredibles", "Finding Nemo", "Inside Out", "Monsters, Inc.", "Cars", "Coco"],
  },
  "Lucasfilm": {
    focus: "Sci-Fi / Franchises",
    tier: "Major Subsidiary",
    baseValuationK: 5200000,
    franchises: ["Star Wars", "Indiana Jones", "Willow"],
  },
  "20th Century Studios": {
    focus: "Sci-Fi / Blockbusters",
    tier: "Major Subsidiary",
    baseValuationK: 3600000,
    franchises: ["Avatar", "Planet of the Apes", "Alien", "Predator", "X-Men", "Deadpool", "Ice Age"],
  },
  "Searchlight Pictures": {
    focus: "Indie / Prestige",
    tier: "Boutique Subsidiary",
    baseValuationK: 260000,
    franchises: ["Searchlight Prestige Library"],
  },
  "Universal Pictures": {
    focus: "Blockbusters / Franchises",
    tier: "Major",
    baseValuationK: 5800000,
    franchises: ["Jurassic Park", "Fast & Furious", "Jason Bourne", "Jaws", "Back to the Future"],
  },
  "Illumination": {
    focus: "Animation / Family",
    tier: "Major Subsidiary",
    baseValuationK: 2400000,
    franchises: ["Despicable Me / Minions", "The Secret Life of Pets", "Sing", "Super Mario Bros."],
  },
  "DreamWorks Animation": {
    focus: "Animation / Family",
    tier: "Major Subsidiary",
    baseValuationK: 2100000,
    franchises: ["Shrek", "Kung Fu Panda", "How to Train Your Dragon", "Madagascar", "Trolls"],
  },
  "Focus Features": {
    focus: "Indie / Prestige",
    tier: "Boutique Subsidiary",
    baseValuationK: 220000,
    franchises: ["Downton Abbey"],
  },
  "Warner Bros. Pictures": {
    focus: "Blockbusters / Franchises",
    tier: "Major",
    baseValuationK: 6000000,
    franchises: ["Harry Potter", "DC / Batman", "The Matrix", "Dune", "Mad Max", "MonsterVerse"],
  },
  "New Line Cinema": {
    focus: "Fantasy / Horror",
    tier: "Mid-Major Subsidiary",
    baseValuationK: 1400000,
    franchises: ["The Lord of the Rings", "The Hobbit", "The Conjuring", "It", "A Nightmare on Elm Street"],
  },
  "Columbia Pictures": {
    focus: "Action / Franchises",
    tier: "Major",
    baseValuationK: 4900000,
    franchises: ["Spider-Man", "Jumanji", "Ghostbusters", "Men in Black", "Bad Boys"],
  },
  "Sony Pictures Animation": {
    focus: "Animation / Family",
    tier: "Mid-Major Subsidiary",
    baseValuationK: 950000,
    franchises: ["Spider-Verse", "Hotel Transylvania", "Cloudy with a Chance of Meatballs"],
  },
  "Paramount Pictures": {
    focus: "Blockbusters / Action",
    tier: "Major",
    baseValuationK: 4100000,
    franchises: ["Mission: Impossible", "Top Gun", "Transformers", "Star Trek", "A Quiet Place", "Scream"],
  },
  "Lionsgate": {
    focus: "Action / Young Adult",
    tier: "Mid-Major",
    baseValuationK: 850000,
    franchises: ["The Hunger Games", "John Wick", "Twilight", "Saw", "Now You See Me"],
  },
  "A24": {
    focus: "Indie / Prestige",
    tier: "Indie",
    baseValuationK: 240000,
    franchises: ["Everything Everywhere", "Hereditary / Midsommar", "X / Pearl"],
  },
  "Metro-Goldwyn-Mayer": {
    focus: "Action / Legacy Franchises",
    tier: "Mid-Major Subsidiary",
    baseValuationK: 1600000,
    franchises: ["James Bond", "Rocky / Creed", "Legally Blonde", "RoboCop"],
  },
  "Blumhouse Productions": {
    focus: "Horror / Thriller",
    tier: "Indie",
    baseValuationK: 180000,
    franchises: ["Insidious", "The Purge", "Paranormal Activity", "Five Nights at Freddy's"],
  },
  "Neon": {
    focus: "Indie / Prestige",
    tier: "Indie",
    baseValuationK: 75000,
    franchises: ["Neon Prestige Slate"],
  },
};

export const FRANCHISE_DEBUT_YEAR = {
  "Spider-Verse": 2018,
  "Everything Everywhere": 2022,
  "Hereditary / Midsommar": 2018,
  "X / Pearl": 2022,
  "Five Nights at Freddy's": 2023,
  "A Quiet Place": 2018,
  "Coco": 2017,
  "Super Mario Bros.": 2023,
  "Dune": 2021,
  "It": 2017,
  "Black Panther": 2018,
  "Downton Abbey": 2019,
  "Sing": 2017,
  "Trolls": 2017,
  "The Secret Life of Pets": 2017,
  "Zootopia": 2017,
  "Deadpool": 2017,
  "Doctor Strange": 2017,
  "Neon Prestige Slate": 2017,
};

export function studioFranchisesAtYear(studioLabel, year, timeline = "historical") {
  if (timeline === "fictional") return [];
  const g = STUDIO_GROUNDING_MAP[studioLabel];
  if (!g || !Array.isArray(g.franchises)) return [];
  return g.franchises.filter((fn) => {
    const since = FRANCHISE_DEBUT_YEAR[fn];
    return since == null || year >= since;
  });
}

export function studioGrounding(label) {
  return STUDIO_GROUNDING_MAP[label] || null;
}

export function historicalStudioLibrary(s, studioLabel) {
  const { year } = simDate(s || { year: 2026, week: 0 });
  const hist = eligibleHistoricalFilms(s).filter((f) => f.studio === studioLabel);
  const lifetimeGross = hist.reduce((acc, f) => acc + (f.gross || 0), 0);
  const g = studioGrounding(studioLabel);
  return {
    count: hist.length,
    lifetimeGross,
    franchises: studioFranchisesAtYear(studioLabel, year, s?.timeline),
    focus: g?.focus || studioProfile(studioLabel)?.focus || "General",
    tier: g?.tier || "Mid-Major",
    baseValuationK: Math.round((g?.baseValuationK || 120000) * historicalValuationScale(year)),
  };
}

export function initHistoricalStudios(s) {
  if (!s) return s;
  // Normalize legacy studio names on existing saves without overwriting manual names
  const legacyMap = {
    "Walt Disney Studios": "Walt Disney Pictures",
    "Warner Bros.": "Warner Bros. Pictures",
    "Sony Pictures": "Columbia Pictures",
    "DreamWorks": "DreamWorks Animation",
  };
  for (const c of s.companies || []) {
    if (!c.manual && legacyMap[c.label]) c.label = legacyMap[c.label];
    const prof = studioProfile(c.label);
    const ground = studioGrounding(c.label);
    if (!c.manual) {
      if (ground?.focus) c.focus = ground.focus;
      else if (prof?.focus) c.focus = prof.focus;
    }
    if (prof && !c.cadence) c.cadence = prof.cadence;
  }

  initStudioLeadership(s);

  if (s.historyInitVersion >= 1) return s;

  // Compute historical standing strictly from films before s.year (without advancing s.seed or touching cash!)
  const { rows } = computeStudioMetrics({ ...s, week: 0, films: [], competition: [] });
  const byLabel = new Map(rows.map((r) => [r.label, r]));
  const maxLifetime = Math.max(1, ...rows.map((r) => r.lifetimeBoxOffice));

  for (const c of s.companies || []) {
    const m = byLabel.get(c.label);
    const prof = studioProfile(c.label);
    const share = m ? m.rolling52WeekMarketShare : 0;
    const lifeRatio = m ? Math.log10(1 + m.lifetimeBoxOffice / 100000) / Math.log10(1 + maxLifetime / 100000) : 0;
    const basePrestige = Math.round(35 + lifeRatio * 42 + Math.min(18, share * 1.1));
    c.historicalMarketShare = share;
    c.prestige = clamp(Math.max(c.prestige || 30, basePrestige));
    c.reputation = clamp(Math.round(32 + lifeRatio * 45 + Math.min(18, share * 1.1)));
    c.franchiseRecognition = clamp(
      Math.round(
        (prof?.focus === "Franchises" || prof?.focus === "Blockbusters" ? 25 : 10) +
          lifeRatio * 55 +
          Math.min(15, share),
      ),
    );
    c.industryInfluence = clamp(Math.round((c.prestige + c.reputation + c.franchiseRecognition) / 3));
  }
  s.historyInitVersion = 1;
  return s;
}

export { studios };
