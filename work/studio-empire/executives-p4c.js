import { check, clamp, num, news, sum } from "./world.js";
import { grantEquityShares, initOwnership } from "./ownership.js";
import { recordPersonalEarning } from "./career.js";
import { money } from "./currency.js";

const clampNum = (v, lo, hi) => Math.max(lo, Math.min(hi, Number(v) || 0));
const floatNum = (x, lo, hi) => {
  const n = Number(x);
  check(Number.isFinite(n) && n >= lo && n <= hi, "Enter a number from " + lo + " to " + hi);
  return n;
};

// President is ALWAYS the top executive role (= named startup founder). NO separate CEO seat.
export const EXEC_ROLES = [
  { id: "President", label: "President", department: "Executive", marketSalary: 0, impactArea: "Overall leadership & vision" },
  { id: "CFO", label: "CFO", department: "Finance & Accounting", marketSalary: 1400, impactArea: "OpEx efficiency, compliance & capital allocation" },
  { id: "COO", label: "COO", department: "Corporate Admin", marketSalary: 1300, impactArea: "Departmental efficiency & restructuring" },
  { id: "CCO", label: "CCO", department: "Production", marketSalary: 1350, impactArea: "Slate creative quality & talent morale" },
  { id: "CMO", label: "CMO", department: "Marketing", marketSalary: 1150, impactArea: "Marketing efficiency & release awareness" },
  { id: "CTO", label: "CTO", department: "Tech Operations", marketSalary: 1250, impactArea: "Novux R&D, automation & tech infra efficiency" },
  { id: "Studio President", label: "Studio President", department: "Production", marketSalary: 1200, impactArea: "Film division slate execution" },
  { id: "Head of Production", label: "Head of Production", department: "Production", marketSalary: 950, impactArea: "Physical production & schedule discipline" },
  { id: "Head of Acquisitions", label: "Head of Acquisitions", department: "Legal & Compliance", marketSalary: 900, impactArea: "IP acquisitions & licensing deal terms" },
  { id: "Head of Distribution", label: "Head of Distribution", department: "Distribution", marketSalary: 950, impactArea: "Theatrical & streaming distribution ops" },
  { id: "Head of Casting", label: "Head of Casting", department: "Casting", marketSalary: 850, impactArea: "Casting costs & talent relationships" },
  { id: "Head of Streaming", label: "Head of Streaming", department: "Streaming", marketSalary: 1000, impactArea: "Streaming signups & retention" },
];

export const EXEC_ROLE_IDS = EXEC_ROLES.map((r) => r.id);
export const EXEC_ROLE_MAP = Object.fromEntries(EXEC_ROLES.map((r) => [r.id, r]));

const EXEC_FIRST_NAMES = [
  "Elena", "Marcus", "Claire", "David", "Priya", "Julian", "Hannah", "Victor",
  "Sophia", "Arthur", "Naomi", "Devon", "Rachel", "Owen", "Camille", "Grant",
  "Tessa", "Nolan", "Maya", "Graham", "Lydia", "Caleb", "Iris", "Malcolm",
];
const EXEC_LAST_NAMES = [
  "Vance", "Sterling", "Kowalski", "Patel", "Mercer", "Sinclair", "Chen", "Hargrove",
  "Delgado", "Whitman", "Keller", "Okafor", "Benson", "Caldwell", "Takahashi", "Rowe",
  "Alvarez", "Preston", "Lindqvist", "Morales", "Sutton", "Hayes", "Galloway", "Park",
];

function detRand(seed, idx) {
  let x = (seed ^ (idx * 2654435761)) >>> 0;
  x = Math.imul(x ^ (x >>> 15), 2246822519) >>> 0;
  x = Math.imul(x ^ (x >>> 13), 3266489917) >>> 0;
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

function makeCandidate(seed, seq, roleId) {
  const spec = EXEC_ROLE_MAP[roleId] || EXEC_ROLES[1];
  const fn = EXEC_FIRST_NAMES[Math.floor(detRand(seed, seq * 3 + 1) * EXEC_FIRST_NAMES.length)];
  const ln = EXEC_LAST_NAMES[Math.floor(detRand(seed, seq * 3 + 2) * EXEC_LAST_NAMES.length)];
  const skill = Math.round(58 + detRand(seed, seq * 3 + 3) * 38); // 58..96
  const experience = Math.round(4 + detRand(seed, seq * 3 + 4) * 22);
  const age = Math.min(62, 30 + experience + Math.round(detRand(seed, seq * 3 + 5) * 6));
  const askSalary = Math.round((spec.marketSalary || 1000) * (0.7 + (skill / 100) * 0.7));
  return {
    id: seq,
    name: fn + " " + ln,
    role: roleId,
    skill,
    experience,
    age,
    askSalary,
    askSigningBonus: Math.round(askSalary * 0.15),
    askEquityPct: Math.round((0.25 + (skill - 55) * 0.03) * 100) / 100,
    currentEmployer: "Free Agent",
  };
}

export function initExecSuite(s) {
  if (!s.execSuite) {
    const seed = s.seed || 1337;
    let seq = 0;
    const seats = {};
    for (const r of EXEC_ROLES) {
      if (r.id === "President") {
        // Migrate any legacy corporate CEO salary cleanly into President seat
        const legacySal = s.corporate?.execComp?.ceoSalary || 0;
        seats[r.id] = {
          role: "President",
          holderType: "player",
          name: s.producer || "Founder",
          skill: 80,
          experience: 5,
          age: 34,
          baseSalary: legacySal,
          deferredComp: false,
          deferredAccrued: 0,
          signingBonus: 0,
          performanceBonusPct: s.corporate?.execComp?.bonusPoolPct ?? 5,
          profitParticipationPct: 0,
          equityPct: 0,
          contractStart: 0,
          contractYears: 99,
          severanceMonths: 0,
          satisfaction: 90,
          effectiveness: 82,
          status: "Active",
        };
      } else {
        seats[r.id] = null;
      }
    }

    const candidates = [];
    for (const r of EXEC_ROLES) {
      if (r.id === "President") continue;
      for (let i = 0; i < 2; i++) {
        candidates.push(makeCandidate(seed, ++seq, r.id));
      }
    }

    s.execSuite = {
      seq,
      seats,
      candidates,
      history: [],
      rivalMoves: [],
      playerExtraRoles: [],
    };
  }
  const ex = s.execSuite;
  if (!ex.seats) ex.seats = {};
  if (!ex.seats.President) {
    ex.seats.President = {
      role: "President",
      holderType: "player",
      name: s.producer || "Founder",
      skill: 80,
      experience: 5,
      age: 34,
      baseSalary: 0,
      deferredComp: false,
      deferredAccrued: 0,
      signingBonus: 0,
      performanceBonusPct: 5,
      profitParticipationPct: 0,
      equityPct: 0,
      contractStart: 0,
      contractYears: 99,
      severanceMonths: 0,
      satisfaction: 90,
      effectiveness: 82,
      status: "Active",
    };
  }
  // Ensure NO separate CEO key ever exists
  delete ex.seats.CEO;
  if (!Array.isArray(ex.candidates)) ex.candidates = [];
  if (!Array.isArray(ex.history)) ex.history = [];
  if (!Array.isArray(ex.rivalMoves)) ex.rivalMoves = [];
  if (!Array.isArray(ex.playerExtraRoles)) ex.playerExtraRoles = [];
  if (!ex.reconciling) {
    ex.reconciling = true;
    try {
      reconcileExecutiveRoster(s);
    } finally {
      delete ex.reconciling;
    }
  }
  return ex;
}

export function computeExecEffectiveness(s, exec) {
  if (!exec) return 0;
  const spec = EXEC_ROLE_MAP[exec.role] || EXEC_ROLES[1];
  const market = spec.marketSalary || 1000;
  const compRatio =
    exec.holderType === "player"
      ? 1.0
      : clampNum((exec.baseSalary || 0) / Math.max(100, market), 0.4, 1.5);
  const compSat =
    exec.holderType === "player"
      ? 90
      : clampNum(Math.round(50 + (compRatio - 0.85) * 60 + (exec.equityPct || 0) * 6 + (exec.performanceBonusPct || 0) * 0.8), 20, 100);

  const repBonus = clampNum(((s.rep || 0) - 30) * 0.15, -6, 10);
  const expBonus = clampNum((exec.experience || 0) * 0.7, 0, 14);
  const extraLoadPenalty =
    exec.holderType === "player"
      ? Math.max(0, ((s.execSuite?.playerExtraRoles?.length || 0) - 1) * 4)
      : 0;

  exec.satisfaction = Math.round(clampNum(compSat + repBonus * 0.5, 15, 100));
  const eff = Math.round(
    clampNum(
      (exec.skill || 65) * 0.55 +
        exec.satisfaction * 0.3 +
        expBonus +
        repBonus -
        extraLoadPenalty,
      20,
      100,
    ),
  );
  exec.effectiveness = eff;
  return eff;
}

export function activeExecutives(s) {
  const ex = initExecSuite(s);
  return EXEC_ROLE_IDS.map((id) => ex.seats[id]).filter(Boolean);
}

// Weekly base salary sum for hired C-Suite execs (charged ONLY in opex.js -> zero double-counting)
export function execSuiteWeeklyBaseSalary(s) {
  const ex = initExecSuite(s);
  let total = 0;
  for (const roleId of EXEC_ROLE_IDS) {
    const seat = ex.seats[roleId];
    if (!seat || seat.status !== "Active") continue;
    if (seat.payroll === "empire") continue; // department head paid once via studio payroll
    if (seat.deferredComp) continue;
    if ((seat.baseSalary || 0) > 0) {
      total += Math.max(1, Math.round(seat.baseSalary / 52));
    }
  }
  return total;
}

// Efficiency modifiers fed directly into opex.js & operations
export function execEfficiencyModifiers(s) {
  const ex = initExecSuite(s);
  const cfo = ex.seats.CFO;
  const coo = ex.seats.COO;
  const cto = ex.seats.CTO;
  const cmo = ex.seats.CMO;
  const hop = ex.seats["Head of Production"];
  const hod = ex.seats["Head of Distribution"];

  const eff = (e) => (e && e.status === "Active" ? computeExecEffectiveness(s, e) : 0);
  const cfoEff = eff(cfo);
  const cooEff = eff(coo);
  const ctoEff = eff(cto);
  const cmoEff = eff(cmo);
  const hopEff = eff(hop);
  const hodEff = eff(hod);

  // Measurable overhead waste reduction driven by CFO, COO, CTO
  const financeOverheadDiscount = cfoEff > 0 ? clampNum(((cfoEff - 30) / 70) * 0.24, 0.03, 0.24) : 0;
  const adminOverheadDiscount = cooEff > 0 ? clampNum(((cooEff - 30) / 70) * 0.18, 0.02, 0.18) : 0;
  const techOverheadDiscount = ctoEff > 0 ? clampNum(((ctoEff - 30) / 70) * 0.18, 0.02, 0.18) : 0;
  const marketingEfficiency = cmoEff > 0 ? clampNum(((cmoEff - 30) / 70) * 0.14, 0.02, 0.14) : 0;
  const productionEfficiency = hopEff > 0 ? clampNum(((hopEff - 30) / 70) * 0.14, 0.02, 0.14) : 0;
  const distributionEfficiency = hodEff > 0 ? clampNum(((hodEff - 30) / 70) * 0.14, 0.02, 0.14) : 0;
  const globalOpexDiscount = clampNum(
    financeOverheadDiscount * 0.55 + adminOverheadDiscount * 0.45 + techOverheadDiscount * 0.25,
    0,
    0.35,
  );
  const restructuringDiscount = clampNum(financeOverheadDiscount * 0.6 + adminOverheadDiscount * 0.5, 0, 0.3);

  return {
    cfoEff,
    cooEff,
    ctoEff,
    cmoEff,
    hopEff,
    hodEff,
    financeOverheadDiscount,
    adminOverheadDiscount,
    techOverheadDiscount,
    marketingEfficiency,
    productionEfficiency,
    distributionEfficiency,
    globalOpexDiscount,
    restructuringDiscount,
  };
}

export function hireExecutive(s, d, pay, availableCash) {
  const ex = initExecSuite(s);
  const cand = ex.candidates.find((c) => c.id === Number(d.candidateId));
  check(cand, "Select a valid executive candidate");
  const roleId = d.role || cand.role;
  check(EXEC_ROLE_MAP[roleId] && roleId !== "President", "Choose a valid non-President executive role");
  const prevSeat = ex.seats[roleId];
  check(
    !prevSeat || prevSeat.source === "department",
    roleId + " seat is already filled — terminate or promote first",
  );

  const baseSalary = d.baseSalary != null && d.baseSalary !== "" ? num(d.baseSalary, 100, 25000) : cand.askSalary;
  const signingBonus = d.signingBonus != null && d.signingBonus !== "" ? num(d.signingBonus, 0, 10000) : cand.askSigningBonus;
  const performanceBonusPct = num(d.performanceBonusPct ?? 10, 0, 50);
  const profitParticipationPct = floatNum(d.profitParticipationPct ?? 0, 0, 10);
  const equityPct = d.equityPct != null && d.equityPct !== "" ? floatNum(d.equityPct, 0, 10) : cand.askEquityPct;
  const contractYears = num(d.contractYears ?? 3, 1, 7);
  const severanceMonths = num(d.severanceMonths ?? 6, 0, 24);

  // Acceptance check unless Sandbox accept
  if (!s.rules?.accept) {
    const offerScore = baseSalary / Math.max(100, cand.askSalary) + (equityPct >= cand.askEquityPct ? 0.15 : 0);
    check(offerScore >= 0.85, cand.name + " declined — compensation package too far below ask (" + money(cand.askSalary) + "/yr)");
  }
  if (signingBonus > 0 && !s.rules?.unlimited) {
    check(signingBonus <= (availableCash ?? s.cash), "Insufficient cash for executive signing bonus");
  }
  if (signingBonus > 0) {
    pay(s, null, "Executive Signing Bonus · " + cand.name + " (" + roleId + ")", -signingBonus);
  }

  let grantedPct = 0;
  if (equityPct > 0) {
    const res = grantEquityShares(s, {
      name: cand.name,
      category: "Executive",
      targetPct: equityPct,
      role: roleId,
    });
    grantedPct = res.postPct;
  }

  const seat = {
    id: cand.id,
    role: roleId,
    holderType: "hired",
    name: cand.name,
    skill: cand.skill,
    experience: cand.experience,
    age: cand.age,
    baseSalary,
    deferredComp: false,
    deferredAccrued: 0,
    signingBonus,
    performanceBonusPct,
    profitParticipationPct,
    equityPct: grantedPct,
    contractStart: s.week || 0,
    contractYears,
    severanceMonths,
    satisfaction: 82,
    effectiveness: 75,
    status: "Active",
  };
  seat.source = "csuite";
  seat.payroll = "opex";
  computeExecEffectiveness(s, seat);
  if (prevSeat && prevSeat.source === "department") {
    const dept = EXEC_ROLE_TO_DEPARTMENT[roleId];
    const head = dept && s.empire?.staff?.find((x) => x.id === prevSeat.staffId);
    if (head) {
      head.hired = false;
      delete head.started;
    }
    ex.history.push({ week: s.week || 0, type: "Replaced", name: prevSeat.name, role: roleId });
  }
  ex.seats[roleId] = seat;
  ex.candidates = ex.candidates.filter((c) => c.id !== cand.id);
  ex.candidates.push(makeCandidate(s.seed || 1337, ++ex.seq, roleId));
  ex.history.push({ week: s.week || 0, type: "Hired", name: cand.name, role: roleId, baseSalary, equityPct: grantedPct });
  news(s, s.studio + " hired " + cand.name + " as " + roleId + " (" + money(baseSalary) + "/yr)");
  return seat;
}

export function appointPlayerExecutive(s, { role }) {
  const ex = initExecSuite(s);
  check(EXEC_ROLE_MAP[role] && role !== "President", "Choose a valid executive role to assume");
  const prevSeat = ex.seats[role];
  check(
    !prevSeat || prevSeat.source === "department",
    role + " seat is currently occupied — vacate it first",
  );
  if (prevSeat && prevSeat.source === "department") {
    const dept = EXEC_ROLE_TO_DEPARTMENT[role];
    const head = dept && s.empire?.staff?.find((x) => x.id === prevSeat.staffId);
    if (head) {
      head.hired = false;
      delete head.started;
    }
  }
  const seat = {
    role,
    holderType: "player",
    name: s.producer || "Founder",
    skill: 76,
    experience: Math.max(4, Math.floor((s.week || 0) / 52) + 3),
    age: 34 + Math.floor((s.week || 0) / 52),
    baseSalary: 0,
    deferredComp: false,
    deferredAccrued: 0,
    signingBonus: 0,
    performanceBonusPct: 0,
    profitParticipationPct: 0,
    equityPct: 0,
    contractStart: s.week || 0,
    contractYears: 99,
    severanceMonths: 0,
    satisfaction: 88,
    effectiveness: 75,
    status: "Active",
  };
  seat.source = "csuite";
  seat.payroll = "none";
  ex.seats[role] = seat;
  if (!ex.playerExtraRoles.includes(role)) ex.playerExtraRoles.push(role);
  computeExecEffectiveness(s, seat);
  ex.history.push({ week: s.week || 0, type: "Self-Appointed", name: seat.name, role });
  news(s, seat.name + " (President) assumed the role of " + role);
  return seat;
}

export function renegotiateExecutive(s, d, pay) {
  const ex = initExecSuite(s);
  const roleId = d.role || "President";
  const seat = ex.seats[roleId];
  check(seat, "No active executive in " + roleId);

  if (d.baseSalary != null && d.baseSalary !== "") {
    seat.baseSalary = num(d.baseSalary, 0, 50000);
  }
  if (d.deferredComp != null) {
    seat.deferredComp = d.deferredComp === true || d.deferredComp === "1" || d.deferredComp === "true";
  }
  if (d.performanceBonusPct != null && d.performanceBonusPct !== "") {
    seat.performanceBonusPct = num(d.performanceBonusPct, 0, 50);
  }
  if (d.profitParticipationPct != null && d.profitParticipationPct !== "") {
    seat.profitParticipationPct = floatNum(d.profitParticipationPct, 0, 15);
  }
  if (d.contractYears != null && d.contractYears !== "") {
    seat.contractYears = num(d.contractYears, 1, 7);
    seat.contractStart = s.week || 0;
  }
  if (d.equityGrantPct != null && Number(d.equityGrantPct) > 0 && seat.holderType !== "player") {
    const res = grantEquityShares(s, {
      name: seat.name,
      category: "Executive",
      targetPct: floatNum(d.equityGrantPct, 0.1, 5),
      role: roleId,
    });
    seat.equityPct = Math.round(((seat.equityPct || 0) + res.postPct) * 100) / 100;
  }
  if (roleId === "President" && s.corporate?.execComp) {
    s.corporate.execComp.ceoSalary = seat.baseSalary;
    s.corporate.execComp.bonusPoolPct = seat.performanceBonusPct;
  }
  computeExecEffectiveness(s, seat);
  ex.history.push({ week: s.week || 0, type: "Renegotiated", name: seat.name, role: roleId, baseSalary: seat.baseSalary });
  news(s, "Renegotiated " + roleId + " (" + seat.name + ") compensation: " + money(seat.baseSalary) + "/yr");
  return seat;
}

export function promoteExecutive(s, { fromRole, toRole, baseSalaryRaise = 150 }) {
  const ex = initExecSuite(s);
  check(fromRole !== "President" && toRole !== "President", "President seat belongs to the founder");
  const seat = ex.seats[fromRole];
  check(seat && seat.holderType === "hired", "No hired executive in " + fromRole);
  check(EXEC_ROLE_MAP[toRole] && !ex.seats[toRole], toRole + " must be an open executive role");

  ex.seats[fromRole] = null;
  if (seat.source === "department") {
    const head = s.empire?.staff?.find((x) => x.id === seat.staffId);
    if (head) {
      head.hired = false;
      delete head.started;
    }
    seat.source = "csuite";
    seat.payroll = "opex";
    delete seat.staffId;
  }
  seat.role = toRole;
  seat.baseSalary = Math.round(seat.baseSalary + num(baseSalaryRaise, 0, 5000));
  seat.skill = clampNum(seat.skill + 2, 1, 100);
  seat.satisfaction = clampNum(seat.satisfaction + 12, 1, 100);
  ex.seats[toRole] = seat;
  computeExecEffectiveness(s, seat);
  ex.history.push({ week: s.week || 0, type: "Promoted", name: seat.name, fromRole, role: toRole });
  news(s, seat.name + " promoted from " + fromRole + " to " + toRole);
  return seat;
}

export function terminateExecutive(s, { role }, pay) {
  const ex = initExecSuite(s);
  check(role !== "President", "Cannot terminate the studio President");
  const seat = ex.seats[role];
  check(seat, "No executive in " + role);

  let severance = 0;
  if (seat.holderType === "hired" && (seat.severanceMonths || 0) > 0 && (seat.baseSalary || 0) > 0) {
    const effMod = execEfficiencyModifiers(s);
    const rawSev = Math.round((seat.baseSalary * seat.severanceMonths) / 12);
    severance = Math.max(1, Math.round(rawSev * (1 - effMod.restructuringDiscount * 0.35)));
    pay(s, null, "Executive Severance · " + seat.name + " (" + role + ")", -severance, true);
  }
  if (seat.source === "department") {
    const head = s.empire?.staff?.find((x) => x.id === seat.staffId);
    if (head) {
      head.hired = false;
      delete head.started;
    }
  }
  ex.seats[role] = null;
  ex.playerExtraRoles = ex.playerExtraRoles.filter((r) => r !== role);
  ex.history.push({ week: s.week || 0, type: "Departed", name: seat.name, role, severance });
  news(
    s,
    seat.name +
      " stepped down as " +
      role +
      (severance > 0 ? " (severance: " + money(severance) + ")" : ""),
  );
  return { name: seat.name, role, severance };
}

export function execSuiteWeek(s, pay) {
  const ex = initExecSuite(s);
  initOwnership(s);

  // President deferred comp tracking (accrues without cash drain while deferred)
  const pres = ex.seats.President;
  if (pres && pres.deferredComp) {
    pres.deferredAccrued = (pres.deferredAccrued || 0) + 4; // $4K/wk deferred founder accrual
  }

  for (const roleId of EXEC_ROLE_IDS) {
    const seat = ex.seats[roleId];
    if (!seat) continue;
    computeExecEffectiveness(s, seat);
  }

  // Annual executive lifecycle: aging, retirement, contract expiry, resignations, rival poaching, bonuses
  if ((s.week || 0) > 0 && (s.week || 0) % 52 === 0) {
    const yearNet = sum(
      (s.ledger || []).filter((x) => x[0] > s.week - 52),
      (x) => x[2],
    );

    for (const roleId of EXEC_ROLE_IDS) {
      const seat = ex.seats[roleId];
      if (!seat) continue;
      seat.age = (seat.age || 40) + 1;
      seat.experience = (seat.experience || 1) + 1;

      if (seat.holderType !== "hired") continue;

      // Annual profit participation & performance bonus if studio had positive net year
      if (yearNet > 0 && (seat.profitParticipationPct || 0) > 0) {
        const pp = Math.min(Math.round(yearNet * 0.1), Math.round((yearNet * seat.profitParticipationPct) / 100));
        if (pp > 0) {
          pay(s, null, "Executive Profit Participation · " + seat.name, -pp, true);
        }
      }

      // Retirement
      if (!s.rules?.stableTeam && !s.rules?.noRetire && seat.age >= 68) {
        ex.seats[roleId] = null;
        ex.history.push({ week: s.week, type: "Retired", name: seat.name, role: roleId });
        news(s, seat.name + " retired as " + roleId + " of " + s.studio);
        continue;
      }

      // Low satisfaction resignation or rival poaching
      const yearsServed = Math.floor((s.week - (seat.contractStart || 0)) / 52);
      const rollVal = detRand((s.seed || 1) + s.week, seat.id || 1);
      if (!s.rules?.noExit && !s.rules?.stableTeam) {
        if (seat.satisfaction < 42 && rollVal < 0.45) {
          const rivals = (s.companies || []).filter((c) => !c.acquired);
          const dest = rivals.length ? rivals[Math.floor(rollVal * 100) % rivals.length].label : "a rival studio";
          ex.seats[roleId] = null;
          ex.history.push({ week: s.week, type: "Poached", name: seat.name, role: roleId, destination: dest });
          ex.rivalMoves.push({ week: s.week, name: seat.name, role: roleId, from: s.studio, to: dest });
          news(s, dest + " poached " + seat.name + " from " + s.studio + " (" + roleId + ")");
          continue;
        }
        if (yearsServed >= (seat.contractYears || 3) && rollVal < 0.35) {
          ex.seats[roleId] = null;
          ex.history.push({ week: s.week, type: "Contract Expired", name: seat.name, role: roleId });
          news(s, seat.name + "'s contract as " + roleId + " expired");
        }
      }
    }

    // Track President personal salary credit into career if paid
    if (pres && !pres.deferredComp && (pres.baseSalary || 0) > 0) {
      recordPersonalEarning(s, {
        amount: pres.baseSalary,
        role: "Producer",
        source: "President Annual Salary",
      });
    }
  }
}

export function execSuiteAction(s, a, d, pay, availableCash) {
  switch (a) {
    case "hireExecutive":
      hireExecutive(s, d, pay, availableCash);
      return true;
    case "appointPlayerExecutive":
      appointPlayerExecutive(s, d);
      return true;
    case "renegotiateExecutive":
      renegotiateExecutive(s, d, pay);
      return true;
    case "promoteExecutive":
      promoteExecutive(s, d);
      return true;
    case "terminateExecutive":
      terminateExecutive(s, d, pay);
      return true;
    case "refreshExecutiveCandidates":
      refreshExecutiveCandidates(s, d);
      return true;
    default:
      return false;
  }
}

// ---------------------------------------------------------------------------
// Unified authoritative executive roster.
// s.execSuite.seats is the single source of truth for every leadership seat.
// Legacy department heads (s.empire.staff hired entries) are migrated into the
// mapped seat and kept in sync; they remain the applicant pool for their
// department. Department-head seats are paid by empire payroll (payroll:
// "empire"); C-Suite hires are paid by OpEx (payroll: "opex"). Never both.
// ---------------------------------------------------------------------------
export const DEPARTMENT_TO_EXEC_ROLE = {
  Finance: "CFO",
  Production: "Head of Production",
  Marketing: "CMO",
  Casting: "Head of Casting",
  Creative: "CCO",
  Distribution: "Head of Distribution",
  Acquisitions: "Head of Acquisitions",
  Streaming: "Head of Streaming",
};
export const EXEC_ROLE_TO_DEPARTMENT = Object.fromEntries(
  Object.entries(DEPARTMENT_TO_EXEC_ROLE).map(([d, r]) => [r, d]),
);
export const DEEP_POOL_PER_ROLE = 10;

function legacyHead(s, dept) {
  return s.empire?.staff?.find((x) => x.role === dept && x.hired) || null;
}
function releaseLegacyHead(s, dept, seat) {
  const p = legacyHead(s, dept);
  if (!p) return;
  if (seat && seat.source === "department" && seat.staffId === p.id) return;
  p.hired = false;
  delete p.started;
}
function seatFromDepartmentHead(p, roleId, s) {
  return {
    id: "staff-" + p.id,
    staffId: p.id,
    source: "department",
    payroll: "empire",
    role: roleId,
    holderType: "hired",
    name: p.name,
    skill: p.skill,
    experience: p.experience,
    age: p.age,
    baseSalary: p.salary,
    deferredComp: false,
    deferredAccrued: 0,
    signingBonus: 0,
    performanceBonusPct: 0,
    profitParticipationPct: 0,
    equityPct: 0,
    contractStart: p.started ?? s.week ?? 0,
    contractYears: 99,
    severanceMonths: 0,
    satisfaction: 85,
    effectiveness: 75,
    status: "Active",
  };
}
function ensureDeepPool(s, ex) {
  for (const r of EXEC_ROLES) {
    if (r.id === "President") continue;
    let count = ex.candidates.filter((c) => c.role === r.id).length;
    while (count < DEEP_POOL_PER_ROLE) {
      const c = makeCandidate(s.seed || 1337, ++ex.seq, r.id);
      c.specialty = r.impactArea;
      ex.candidates.push(c);
      count++;
    }
  }
}
export function reconcileExecutiveRoster(s) {
  const ex = s.execSuite;
  if (!ex) return;
  for (const id of EXEC_ROLE_IDS) if (!(id in ex.seats)) ex.seats[id] = null;
  ensureDeepPool(s, ex);
  if (!Array.isArray(s.empire?.staff)) return;
  for (const [dept, roleId] of Object.entries(DEPARTMENT_TO_EXEC_ROLE)) {
    const head = legacyHead(s, dept);
    const seat = ex.seats[roleId];
    if (seat && seat.source === "department") {
      if (head && head.id === seat.staffId) {
        seat.name = head.name;
        seat.skill = head.skill;
        seat.baseSalary = head.salary;
        seat.age = head.age;
        seat.experience = head.experience;
      } else if (head) {
        ex.seats[roleId] = seatFromDepartmentHead(head, roleId, s);
      } else {
        ex.seats[roleId] = null;
      }
      continue;
    }
    if (!head) continue;
    if (!seat) {
      ex.seats[roleId] = seatFromDepartmentHead(head, roleId, s);
    } else {
      // Old save with both a C-Suite occupant and a department head: the
      // authoritative C-Suite seat wins; release the duplicate department head.
      head.hired = false;
      delete head.started;
    }
  }
}
// Called by legacy appoint: the department head takes the mapped seat.
export function claimSeatForDepartmentHead(s, p) {
  const roleId = DEPARTMENT_TO_EXEC_ROLE[p.role];
  if (!roleId) return;
  const ex = initExecSuite(s);
  const prev = ex.seats[roleId];
  if (prev && prev.source !== "department") {
    ex.playerExtraRoles = ex.playerExtraRoles.filter((r) => r !== roleId);
    ex.history.push({ week: s.week || 0, type: "Replaced", name: prev.name, role: roleId });
  }
  ex.seats[roleId] = seatFromDepartmentHead(p, roleId, s);
}
export function releaseSeatForDepartmentHead(s, p) {
  const roleId = DEPARTMENT_TO_EXEC_ROLE[p.role];
  if (!roleId || !s.execSuite) return;
  const seat = s.execSuite.seats[roleId];
  if (seat && seat.source === "department" && seat.staffId === p.id)
    s.execSuite.seats[roleId] = null;
}
// Authoritative holder for a legacy department (returns seat or null).
export function unifiedChief(s, dept) {
  const roleId = DEPARTMENT_TO_EXEC_ROLE[dept];
  if (!roleId) return undefined;
  const ex = initExecSuite(s);
  const seat = ex.seats[roleId];
  if (!seat || seat.status === "Departed") return null;
  if (seat.source === "department") {
    const p = s.empire?.staff?.find((x) => x.id === seat.staffId);
    return p || seat;
  }
  return seat;
}
export function refreshExecutiveCandidates(s, { role } = {}) {
  const ex = initExecSuite(s);
  const rolesToRefresh = role && role !== "All" ? [role] : EXEC_ROLE_IDS.filter((r) => r !== "President");
  for (const r of rolesToRefresh) {
    check(EXEC_ROLE_MAP[r] && r !== "President", "Choose a valid executive role");
    ex.candidates = ex.candidates.filter((c) => c.role !== r);
    for (let i = 0; i < DEEP_POOL_PER_ROLE; i++) {
      const c = makeCandidate((s.seed || 1337) + (s.week || 0) * 7 + 1, ++ex.seq, r);
      c.specialty = EXEC_ROLE_MAP[r].impactArea;
      ex.candidates.push(c);
    }
  }
  return ex.candidates.length;
}
