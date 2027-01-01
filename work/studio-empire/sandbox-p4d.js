// Phase 4D: Sandbox Expansion — 10 Independent Controls, Classic Film-Focused Mode & Custom World Builder
import { check, name, num, news, genres } from "./world.js";
import { initOwnership } from "./ownership.js";
import { initExecSuite, createCustomExecutive, EXEC_ROLE_IDS } from "./executives-p4c.js";
import { initCorporate } from "./corporate.js";
import { initArchives, recordArchiveEvent, publishBacklotEvent } from "./archives.js";
import { initProducers, PRODUCER_ROSTER } from "./production.js";

export const SANDBOX_CONTROLS = [
  { id: "corporateOwnership", label: "Corporate ownership & dilution", ruleOff: "noCorporateOwnership", description: "Enable equity dilution, shareholder cap tables, and ownership splits." },
  { id: "executiveCompPoaching", label: "Executive compensation & poaching", ruleOff: "noExecPoaching", description: "Enable C-suite salary negotiations, equity grants, and rival poaching." },
  { id: "acquisitionsMergers", label: "Acquisitions & mergers", ruleOff: "noAcquisitions", description: "Enable rival studio buyouts, IP catalog acquisitions, and M&A." },
  { id: "investorBehavior", label: "Investor behavior & pressure", ruleOff: "noInvestorPressure", description: "Enable investor patience, board pressure, and dilution guardrails." },
  { id: "publicMarkets", label: "Public markets & share price mechanics", ruleOff: "noPublicMarkets", description: "Enable IPO listings, live share price movements, and public float." },
  { id: "industryEventsShocks", label: "Industry events & economic shocks", ruleOff: "noIndustryEvents", description: "Enable recessions, labor strikes, breakthroughs, and market shocks." },
  { id: "productionInfrastructure", label: "Production infrastructure & real estate", ruleOff: "noRealEstateOverhead", description: "Enable soundstage ownership, studio real estate upkeep, and leasing." },
  { id: "televisionOperations", label: "Television & episodic operations", ruleOff: "noTvObligations", description: "Enable TV series production, episodic seasons, and Emmy awards." },
  { id: "licensingDistribution", label: "Licensing & distribution", ruleOff: "noLicensingComplexity", description: "Enable multi-category IP licensing, exclusivity, and distribution windows." },
  { id: "historicalTimeline", label: "Historical studio ownership & timeline", ruleOff: "noHistoricalTimeline", description: "Enable real-world historical studio ownership and film history timeline." },
];

export const SANDBOX_CONTROL_IDS = SANDBOX_CONTROLS.map((c) => c.id);

export const CLASSIC_FILM_DISABLED_CONTROLS = [
  "corporateOwnership",
  "investorBehavior",
  "publicMarkets",
  "productionInfrastructure",
  "televisionOperations",
];

function defaultControls() {
  const out = {};
  for (const c of SANDBOX_CONTROLS) out[c.id] = true;
  return out;
}

export function initSandboxExpansion(s) {
  if (!s) return s;
  if (!s.sandboxConfig) {
    s.sandboxConfig = {
      controls: defaultControls(),
      classicFilmMode: false,
      preClassicSnapshot: null,
    };
  }
  s.sandboxConfig.controls ??= defaultControls();
  for (const c of SANDBOX_CONTROLS) {
    if (typeof s.sandboxConfig.controls[c.id] !== "boolean") {
      s.sandboxConfig.controls[c.id] = true;
    }
  }
  s.sandboxConfig.classicFilmMode = Boolean(s.sandboxConfig.classicFilmMode);

  if (!s.sandboxWorld) {
    s.sandboxWorld = {
      customCompanies: [],
      customExecutives: [],
      customProducers: [],
      subsidiaryLinks: [],
      customHistory: [],
    };
  }
  s.sandboxWorld.customCompanies ??= [];
  s.sandboxWorld.customExecutives ??= [];
  s.sandboxWorld.customProducers ??= [];
  s.sandboxWorld.subsidiaryLinks ??= [];
  s.sandboxWorld.customHistory ??= [];
  return s;
}

function syncRulesFromControls(s) {
  initSandboxExpansion(s);
  if (!s.rules) return;
  for (const ctrl of SANDBOX_CONTROLS) {
    const enabled = s.sandboxConfig.controls[ctrl.id] !== false;
    s.rules[ctrl.ruleOff] = !enabled;
  }
  if (s.sandboxConfig.classicFilmMode) {
    s.rules.noOpex = true;
  }
}

export function setSandboxControl(s, controlId, enabled) {
  initSandboxExpansion(s);
  check(s.mode === "Sandbox", "Sandbox controls require Sandbox mode");
  const spec = SANDBOX_CONTROLS.find((c) => c.id === controlId);
  check(Boolean(spec), "Unknown sandbox control: " + controlId);
  const val = enabled === true || enabled === "true" || enabled === "1" || enabled === 1 || enabled === "on";
  s.sandboxConfig.controls[controlId] = val;
  if (controlId === "historicalTimeline") {
    s.timeline = val ? (s.sandboxConfig.preferredTimeline || "historical") : "fictional";
  }
  syncRulesFromControls(s);
  return { controlId, enabled: val };
}

export function setTimelineMode(s, mode) {
  initSandboxExpansion(s);
  check(
    ["historical", "foundation", "fictional"].includes(mode),
    "Timeline mode must be historical, foundation, or fictional",
  );
  s.timeline = mode;
  if (mode !== "fictional") s.sandboxConfig.preferredTimeline = mode;
  s.sandboxConfig.controls.historicalTimeline = mode !== "fictional";
  syncRulesFromControls(s);
  return mode;
}

export function toggleClassicFilmMode(s, enabled) {
  initSandboxExpansion(s);
  const val = enabled === true || enabled === "true" || enabled === "1" || enabled === 1 || enabled === "on";
  if (val && !s.sandboxConfig.classicFilmMode) {
    s.sandboxConfig.preClassicSnapshot = {
      controls: { ...s.sandboxConfig.controls },
      noOpex: Boolean(s.rules?.noOpex),
    };
    s.sandboxConfig.classicFilmMode = true;
    for (const cid of CLASSIC_FILM_DISABLED_CONTROLS) {
      s.sandboxConfig.controls[cid] = false;
    }
    if (!s.rules) s.rules = {};
    s.rules.noOpex = true;
    syncRulesFromControls(s);
    news(s, "Classic Film-Focused Mode enabled — streamlined film-only studio management");
  } else if (!val && s.sandboxConfig.classicFilmMode) {
    s.sandboxConfig.classicFilmMode = false;
    const prev = s.sandboxConfig.preClassicSnapshot;
    s.sandboxConfig.controls = prev?.controls ? { ...defaultControls(), ...prev.controls } : defaultControls();
    if (s.rules) s.rules.noOpex = Boolean(prev?.noOpex);
    s.sandboxConfig.preClassicSnapshot = null;
    syncRulesFromControls(s);
    news(s, "Classic Film-Focused Mode disabled — full corporate & episodic systems restored");
  }
  return { classicFilmMode: s.sandboxConfig.classicFilmMode };
}

export function createCustomCompany(s, opts = {}) {
  initSandboxExpansion(s);
  initArchives(s);
  check(s.mode === "Sandbox", "Custom world builder requires Sandbox mode");
  const label = name(opts.companyName || opts.name || "");
  check(label.length >= 2, "Company name is required");
  check(
    !s.companies.some((c) => c.label.toLowerCase() === label.toLowerCase()) && label.toLowerCase() !== s.studio.toLowerCase(),
    "A studio with that name already exists",
  );
  const year = num(opts.foundingYear ?? s.year ?? 2026, 1900, 2200);
  const startCash = num(opts.cash ?? 25000, 0, 100000000);
  const focus = String(opts.specialty || "Prestige").trim() || "Prestige";
  const parent = String(opts.parentCompany || "").trim() || null;

  const idx = s.companies.length;
  const company = {
    label,
    focus,
    prestige: 40,
    reputation: 40,
    cash: startCash,
    founded: year,
    brands: [],
    acquired: parent != null && parent.toLowerCase() === s.studio.toLowerCase(),
    manual: true,
    custom: true,
    customParent: parent,
  };
  s.companies.push(company);

  const record = {
    id: "custom-co-" + (s.sandboxWorld.customCompanies.length + 1),
    companyIndex: idx,
    name: label,
    foundingYear: year,
    cash: startCash,
    specialty: focus,
    parentCompany: parent,
  };
  s.sandboxWorld.customCompanies.push(record);

  if (parent) {
    establishSubsidiaryLink(s, { parentName: parent, childName: label, ownershipPct: 100 });
  }

  recordArchiveEvent(s, {
    category: "Milestone",
    year,
    studio: label,
    title: label + " founded (" + focus + ")",
    detail: parent ? "Subsidiary of " + parent : "Independent studio with $" + startCash + "K starting capital",
  });
  news(s, "Sandbox World: Created custom studio " + label + " (" + focus + ")");
  return record;
}

export function createCustomProducer(s, opts = {}) {
  initSandboxExpansion(s);
  initProducers(s);
  initArchives(s);
  check(s.mode === "Sandbox", "Custom world builder requires Sandbox mode");
  const producerName = name(opts.producerName || opts.name || "");
  check(producerName.length >= 2, "Producer name is required");
  const taken = [
    ...(s.producers || []).map((p) => p.name),
    ...PRODUCER_ROSTER.map((p) => p.name),
  ];
  check(
    !taken.some((n) => String(n).toLowerCase() === producerName.toLowerCase()),
    "A producer with that name already exists",
  );
  const genre = String(opts.genre || "Drama").trim();
  const secondary = String(opts.secondary || "Thriller").trim();
  check(genres.includes(genre), "Choose a valid primary genre");
  check(genres.includes(secondary), "Choose a valid secondary genre");
  const skill = num(opts.skill ?? 88, 1, 99);
  const budgetControl = num(opts.budgetControl ?? 85, 1, 99);
  const fee = num(opts.fee ?? 1200, 0, 10000);
  const rep = num(opts.rep ?? 85, 1, 99);
  const studioAffiliation = String(opts.studioAffiliation || "").trim() || "Independent";
  const bio = String(opts.bio || "").trim().slice(0, 150);
  const ids = [
    999,
    ...PRODUCER_ROSTER.map((p) => Number(p.id) || 0),
    ...(s.producers || []).map((p) => Number(p.id) || 0),
    ...(s.sandboxWorld.customProducers || []).map((p) => Number(p.id) || 0),
  ];
  const id = Math.max(...ids) + 1;
  const producer = {
    id,
    name: producerName,
    genre,
    secondary,
    skill,
    budgetControl,
    fee,
    rep,
    bio: bio || producerName + " is a custom sandbox producer.",
    studioAffiliation,
    dualExecutive: false,
    executiveRole: null,
    until: 0,
    job: null,
    credits: [],
    awards: [],
    milestones: [],
    custom: true,
  };
  s.producers.push(producer);
  const record = {
    id,
    name: producerName,
    genre,
    secondary,
    skill,
    budgetControl,
    fee,
    rep,
    bio: producer.bio,
    studioAffiliation,
    custom: true,
  };
  s.sandboxWorld.customProducers.push(record);
  recordArchiveEvent(s, {
    category: "Milestone",
    studio: studioAffiliation,
    title: producerName + " joins the producer roster",
    detail: genre + " / " + secondary + " · Skill " + skill + " · Fee $" + fee + "K",
  });
  news(s, "Sandbox World: Created custom producer " + producerName);
  return record;
}

export function assignCustomExecutive(s, opts = {}) {
  initSandboxExpansion(s);
  initExecSuite(s);
  initArchives(s);
  check(s.mode === "Sandbox", "Custom world builder requires Sandbox mode");
  const st = String(opts.studioName || s.studio).trim();
  const personName = name(opts.execName || "");
  check(personName.length >= 2, "Executive name is required");
  const sk = num(opts.skill ?? 85, 40, 100);
  const sal = num(opts.salary ?? 600, 50, 50000);
  const role = String(opts.role || "President").trim();

  const entry = {
    id: "custom-exec-" + (s.sandboxWorld.customExecutives.length + 1),
    studioName: st,
    execName: personName,
    role,
    skill: sk,
    salary: sal,
    assignedWeek: s.week,
  };
  s.sandboxWorld.customExecutives.push(entry);

  if (st.toLowerCase() === s.studio.toLowerCase()) {
    const slotRole = EXEC_ROLE_IDS.find((r) => r !== "President" && r.toLowerCase() === role.toLowerCase());
    if (slotRole) {
      createCustomExecutive(s, {
        name: personName,
        role: slotRole,
        skill: Math.min(99, sk),
        experience: Number(opts.experience ?? 12),
        baseSalary: sal,
        equityPct: Number(opts.equityPct ?? 0.5),
        specialty: opts.specialty || "Studio Leadership",
        formerStudio: opts.formerStudio || "Independent",
        mode: opts.mode === "pool" ? "pool" : "appoint",
      });
    }
  } else {
    const company = s.companies.find((c) => c.label.toLowerCase() === st.toLowerCase());
    check(Boolean(company), "Studio not found: " + st);
    s.studioExecutives ??= [];
    const newId = s.studioExecutives.length;
    s.studioExecutives.push({
      id: newId,
      name: personName,
      title: role + ", " + company.label,
      skill: sk,
      rep: sk,
      age: 45,
      history: [{ studio: company.label, title: role + 
 + company.label, startYear: s.year + Math.floor(s.week / 52), endYear: null }],
      custom: true,
    });
    company.executiveId = newId;
  }

  recordArchiveEvent(s, {
    category: "Executive",
    studio: st,
    title: personName + " named " + role + " at " + st,
    detail: "Skill " + sk + ", Base $" + sal + "K/yr",
  });
  publishBacklotEvent(s, {
    section: "Business",
    topic: "Executive Leadership",
    angle: "exec-appointment",
    score: 74,
    headline: personName + " appointed " + role + " at " + st,
    body: [st + " has installed " + personName + " as " + role + "."],
  });
  return entry;
}

export function establishSubsidiaryLink(s, opts = {}) {
  initSandboxExpansion(s);
  initCorporate(s);
  initArchives(s);
  check(s.mode === "Sandbox", "Custom world builder requires Sandbox mode");
  const parent = String(opts.parentName || "").trim();
  const child = String(opts.childName || "").trim();
  check(parent.length >= 2 && child.length >= 2, "Parent and child studio names required");
  check(parent.toLowerCase() !== child.toLowerCase(), "A studio cannot be its own subsidiary");
  const pct = num(opts.ownershipPct ?? 100, 1, 100);

  const existing = s.sandboxWorld.subsidiaryLinks.find((l) => l.childName.toLowerCase() === child.toLowerCase());
  if (existing) {
    existing.parentName = parent;
    existing.ownershipPct = pct;
  } else {
    s.sandboxWorld.subsidiaryLinks.push({
      id: "sub-link-" + (s.sandboxWorld.subsidiaryLinks.length + 1),
      parentName: parent,
      childName: child,
      ownershipPct: pct,
      week: s.week,
    });
  }

  const childCo = s.companies.find((c) => c.label.toLowerCase() === child.toLowerCase());
  if (childCo) {
    childCo.customParent = parent;
    if (parent.toLowerCase() === s.studio.toLowerCase()) childCo.acquired = true;
  }

  if (parent.toLowerCase() === s.studio.toLowerCase()) {
    s.corporate.subsidiaries ??= [];
    const childKey = child.toLowerCase();
    const alreadyOwned = s.corporate.subsidiaries.some((sub) => {
      if (String(sub.name || "").toLowerCase() === childKey) return true;
      return (sub.nameHistory || []).some(
        (row) => String(row?.from || "").toLowerCase() === childKey || String(row?.to || "").toLowerCase() === childKey,
      );
    });
    if (!alreadyOwned) {
      s.corporate.subsidiaries.push({
        id: "sub-" + (s.corporate.subsidiaries.length + 1),
        name: child,
        kind: "Sandbox Subsidiary",
        foundedWeek: s.week,
        ownershipPct: pct,
        revenue: 0,
        costs: 0,
        custom: true,
        nameHistory: [],
      });
    }
  }

  recordArchiveEvent(s, {
    category: "M&A",
    studio: parent,
    title: parent + " establishes " + pct + "% subsidiary link with " + child,
    detail: "Parent-subsidiary ownership configured in Sandbox",
  });
  return { parentName: parent, childName: child, ownershipPct: pct };
}

export function configureCustomOwnership(s, opts = {}) {
  initSandboxExpansion(s);
  initOwnership(s);
  check(s.mode === "Sandbox", "Custom world builder requires Sandbox mode");
  const list = Array.isArray(opts.holders) ? opts.holders : [];
  check(list.length >= 1, "Provide at least one shareholder");

  const totalPct = list.reduce((sum, h) => sum + Number(h.pct || 0), 0);
  check(Math.abs(totalPct - 100) <= 0.5, "Ownership percentages must total 100% (got " + totalPct.toFixed(2) + "%)");

  const totalShares = s.ownership.totalShares || 10000000;
  s.ownership.shareholders = list.map((h, i) => {
    const pct = Number(h.pct);
    return {
      id: "sh-custom-" + (i + 1),
      name: String(h.name || "Shareholder " + (i + 1)).trim(),
      category: String(h.category || (i === 0 ? "Founder" : "Institutional")),
      shares: Math.round((totalShares * pct) / 100),
      invested: Number(h.invested || 0),
      round: "Sandbox Custom Split",
    };
  });
  s.ownership.totalShares = s.ownership.shareholders.reduce((sum, sh) => sum + sh.shares, 0);
  news(s, "Sandbox World: Updated custom ownership cap table");
  return s.ownership.shareholders;
}

export function addFictionalHistoryEntry(s, opts = {}) {
  initSandboxExpansion(s);
  initArchives(s);
  check(s.mode === "Sandbox", "Custom world builder requires Sandbox mode");
  const y = num(opts.year ?? s.year ?? 2026, 1900, 2200);
  const t = name(opts.title || "");
  check(t.length >= 2, "History entry title is required");
  const validCat = ["Film", "Milestone", "Acquisition", "Award"].includes(opts.category) ? opts.category : "Milestone";
  const st = String(opts.studio || s.studio).trim() || s.studio;
  const bo = Math.max(0, Number(opts.boxOffice) || 0);

  const entry = {
    id: "hist-custom-" + (s.sandboxWorld.customHistory.length + 1),
    year: y,
    category: validCat,
    title: t,
    studio: st,
    detail: String(opts.detail || "").slice(0, 400),
    boxOffice: bo,
  };
  s.sandboxWorld.customHistory.push(entry);
  if (s.archives?.years?.[y]) delete s.archives.years[y];

  recordArchiveEvent(s, {
    category: validCat === "Acquisition" ? "M&A" : "Milestone",
    year: y,
    studio: st,
    title: t,
    detail: entry.detail || (bo ? "Box Office: $" + bo + "K" : ""),
  });
  publishBacklotEvent(s, {
    section: validCat === "Award" ? "Awards" : validCat === "Acquisition" ? "Business" : "Analysis",
    topic: validCat === "Acquisition" ? "Corporate & M&A" : validCat === "Award" ? "Awards & Festivals" : "Box Office & Releases",
    angle: "custom-history",
    score: 70,
    headline: "[Archive " + y + "] " + t,
    body: [entry.detail || "Recorded in custom industry history for " + st + "."],
  });
  return entry;
}

export function sandboxP4dAction(s, action, d) {
  initSandboxExpansion(s);
  if (action === "toggleSandboxControl") {
    setSandboxControl(s, d.controlId, d.enabled);
    return true;
  }
  if (action === "toggleClassicFilmMode") {
    toggleClassicFilmMode(s, d.enabled);
    return true;
  }
  if (action === "sbCreateCompany") {
    createCustomCompany(s, {
      companyName: d.companyName || d.name,
      foundingYear: d.foundingYear,
      cash: d.cash,
      specialty: d.specialty,
      parentCompany: d.parentCompany,
    });
    return true;
  }
  if (action === "sbCreateCustomExecutive") {
    createCustomExecutive(s, d);
    return true;
  }
  if (action === "sbCreateCustomProducer") {
    createCustomProducer(s, {
      producerName: d.producerName || d.name,
      genre: d.genre,
      secondary: d.secondary,
      skill: d.skill,
      budgetControl: d.budgetControl,
      fee: d.fee,
      rep: d.rep,
      studioAffiliation: d.studioAffiliation,
      bio: d.bio,
    });
    return true;
  }
  if (action === "sbAssignExec") {
    assignCustomExecutive(s, {
      studioName: d.studioName,
      execName: d.execName,
      role: d.role,
      skill: d.skill,
      salary: d.salary,
    });
    return true;
  }
  if (action === "sbLinkSubsidiary") {
    establishSubsidiaryLink(s, {
      parentName: d.parentName,
      childName: d.childName,
      ownershipPct: d.ownershipPct,
    });
    return true;
  }
  if (action === "sbCustomOwnership") {
    let holders = d.holders;
    if (!Array.isArray(holders)) {
      const founderPct = Number(d.founderPct ?? 60);
      const investorPct = Number(d.investorPct ?? 30);
      const publicPct = Math.max(0, 100 - founderPct - investorPct);
      holders = [
        { name: s.producer + " (Founder)", category: "Founder", pct: founderPct },
        ...(investorPct > 0 ? [{ name: d.investorName || "Lead Venture Partners", category: "Venture Capital", pct: investorPct }] : []),
        ...(publicPct > 0 ? [{ name: "Public / Strategic Pool", category: "Public Float", pct: publicPct }] : []),
      ];
    }
    configureCustomOwnership(s, { holders });
    return true;
  }
  if (action === "sbAddHistory") {
    addFictionalHistoryEntry(s, {
      year: d.year,
      category: d.category,
      title: d.title,
      studio: d.studio,
      detail: d.detail,
      boxOffice: d.boxOffice,
    });
    return true;
  }
  return false;
}
