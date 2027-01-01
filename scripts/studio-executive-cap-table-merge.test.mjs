import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import { initExecSuite } from "../work/studio-empire/executives-p4c.js";
import { capTable, grantEquityShares, initOwnership } from "../work/studio-empire/ownership.js";

const sandbox = (seed = 4242) =>
  create(
    {
      studio: "Merge Test Studio",
      producer: "Pat Founder",
      year: 2026,
      level: 1,
      cash: 1000000,
      mode: "Sandbox",
      unlimited: true,
      accept: true,
      rivals: 4,
    },
    seed,
  );

function executiveRows(s) {
  return capTable(s).rows.filter((r) => r.category === "Executive");
}

function rawShareSum(s) {
  return (s.ownership.shareholders || []).reduce((n, h) => n + (h.shares || 0), 0);
}

function rawOwnershipSum(s) {
  const total = rawShareSum(s) || 1;
  return (s.ownership.shareholders || []).reduce((n, h) => n + (h.shares || 0) / total, 0);
}

function snapshotHolders(s) {
  return (s.ownership.shareholders || []).map((h) => ({
    id: h.id,
    name: h.name,
    category: h.category,
    shares: h.shares,
    investedAmount: h.investedAmount || 0,
    dividendsPaid: h.dividendsPaid || 0,
    role: h.role || null,
  }));
}

test("a re-grant to the same executive adds shares to one cap-table row", () => {
  let s = sandbox(1101);
  initExecSuite(s);
  const cand = s.execSuite.candidates.find((c) => c.role === "CFO");
  assert.ok(cand);
  s = command(s, "hireExecutive", {
    candidateId: cand.id,
    role: "CFO",
    signingBonus: 0,
    equityPct: 1,
  });
  const firstRows = executiveRows(s).filter((r) => r.name === cand.name);
  assert.equal(firstRows.length, 1);
  const sharesAfterHire = firstRows[0].shares;
  const totalAfterHire = capTable(s).totalShares;

  s = command(s, "renegotiateExecutive", {
    role: "CFO",
    equityGrantPct: 0.5,
  });

  const rows = executiveRows(s).filter((r) => r.name === cand.name);
  assert.equal(rows.length, 1, "repeat grant must stay on the existing executive row");
  assert.ok(rows[0].shares > sharesAfterHire);
  assert.ok(capTable(s).totalShares > totalAfterHire);
  assert.ok(s.execSuite.seats.CFO.equityPct > 1);
});

test("custom-appointed executive plus a later grant keeps a single row", () => {
  let s = sandbox(2202);
  initExecSuite(s);
  s = command(s, "sbCreateCustomExecutive", {
    mode: "appoint",
    name: "Alex Grant",
    role: "COO",
    skill: 90,
    experience: 14,
    baseSalary: 1400,
    equityPct: 0.75,
    specialty: "Operations",
    formerStudio: "Independent",
  });

  const appointed = executiveRows(s);
  assert.equal(appointed.length, 1);
  assert.equal(appointed[0].name, "Alex Grant");
  assert.equal(appointed[0].role, "COO");
  assert.doesNotMatch(appointed[0].name, /\(/);

  const sharesAfterAppoint = appointed[0].shares;
  s = command(s, "renegotiateExecutive", {
    role: "COO",
    equityGrantPct: 0.5,
  });

  const rows = executiveRows(s);
  assert.equal(rows.length, 1, "custom appointment and later grant must share one row");
  assert.equal(rows[0].name, "Alex Grant");
  assert.ok(rows[0].shares > sharesAfterAppoint);
  assert.ok(s.execSuite.seats.COO.equityPct > 0.75);
});

test("save repair folds duplicate executive rows and is idempotent", () => {
  const s = sandbox(3303);
  initOwnership(s);
  const founder = s.ownership.shareholders.find((h) => h.category === "Founder");
  assert.ok(founder);

  s.ownership.shareholders.push(
    {
      id: ++s.ownership.seq,
      name: "Alex Grant (COO)",
      category: "Executive",
      shares: 120000,
      investedAmount: 4,
      round: "Executive Grant · COO",
      week: 1,
      dividendsPaid: 7,
      role: "COO",
    },
    {
      id: ++s.ownership.seq,
      name: "alex grant",
      category: "Executive",
      shares: 80000,
      investedAmount: 6,
      round: "Equity Grant",
      week: 4,
      dividendsPaid: 3,
      role: "COO",
    },
    {
      id: ++s.ownership.seq,
      name: "Blair West",
      category: "Executive",
      shares: 50000,
      investedAmount: 0,
      round: "Executive Grant · CFO",
      week: 2,
      dividendsPaid: 1,
      role: "CFO",
    },
    {
      id: ++s.ownership.seq,
      name: "Public Float (TEST)",
      category: "PublicFloat",
      shares: 200000,
      investedAmount: 100,
      round: "IPO",
      week: 3,
      dividendsPaid: 2,
    },
    {
      id: ++s.ownership.seq,
      name: "Employee Option Pool",
      category: "Employee",
      shares: 30000,
      investedAmount: 0,
      round: "Employee Equity Incentive Pool",
      week: 3,
      dividendsPaid: 0,
    },
    {
      id: ++s.ownership.seq,
      name: "Northwind Capital",
      category: "Strategic",
      shares: 90000,
      investedAmount: 50,
      round: "Strategic Corporate",
      week: 3,
      dividendsPaid: 4,
    },
  );
  s.ownership.totalShares = s.ownership.shareholders.reduce((n, h) => n + h.shares, 0);

  const totalBefore = s.ownership.totalShares;
  const shareSumBefore = rawShareSum(s);
  const pctSumBefore = rawOwnershipSum(s);
  const founderShares = founder.shares;
  const floatShares = s.ownership.shareholders.find((h) => h.category === "PublicFloat").shares;
  const poolShares = s.ownership.shareholders.find((h) => h.name === "Employee Option Pool").shares;
  const strategicShares = s.ownership.shareholders.find((h) => h.category === "Strategic").shares;

  initOwnership(s);

  const execs = s.ownership.shareholders.filter((h) => h.category === "Executive");
  assert.equal(execs.length, 2);
  const merged = execs.find((h) => h.role === "COO");
  assert.ok(merged);
  assert.equal(merged.name, "Alex Grant");
  assert.equal(merged.shares, 200000);
  assert.equal(merged.investedAmount, 10);
  assert.equal(merged.dividendsPaid, 10);
  assert.equal(execs.find((h) => h.role === "CFO").name, "Blair West");
  assert.equal(s.ownership.shareholders.find((h) => h.category === "Founder").shares, founderShares);
  assert.equal(s.ownership.shareholders.find((h) => h.category === "PublicFloat").shares, floatShares);
  assert.equal(s.ownership.shareholders.find((h) => h.name === "Employee Option Pool").shares, poolShares);
  assert.equal(s.ownership.shareholders.find((h) => h.category === "Strategic").shares, strategicShares);
  assert.equal(s.ownership.totalShares, totalBefore);
  assert.equal(
    s.ownership.shareholders.reduce((n, h) => n + h.shares, 0),
    shareSumBefore,
  );
  assert.ok(Math.abs(rawOwnershipSum(s) - pctSumBefore) < 1e-9);

  const afterFirst = snapshotHolders(s);
  initOwnership(s);
  assert.deepEqual(snapshotHolders(s), afterFirst);
  assert.equal(s.ownership.totalShares, totalBefore);
});

test("different executives with different names stay on separate rows", () => {
  let s = sandbox(4404);
  initExecSuite(s);
  s = command(s, "sbCreateCustomExecutive", {
    mode: "appoint",
    name: "Alex Grant",
    role: "CFO",
    skill: 88,
    experience: 12,
    baseSalary: 1300,
    equityPct: 0.5,
    specialty: "Finance",
    formerStudio: "Independent",
  });
  s = command(s, "sbCreateCustomExecutive", {
    mode: "appoint",
    name: "Blair West",
    role: "CMO",
    skill: 86,
    experience: 11,
    baseSalary: 1200,
    equityPct: 0.4,
    specialty: "Marketing",
    formerStudio: "Independent",
  });

  const rows = executiveRows(s);
  assert.equal(rows.length, 2);
  assert.ok(rows.some((r) => r.name === "Alex Grant" && r.role === "CFO"));
  assert.ok(rows.some((r) => r.name === "Blair West" && r.role === "CMO"));

  grantEquityShares(s, { name: "Alex Grant", category: "Executive", targetPct: 0.25, role: "CFO" });
  const after = executiveRows(s);
  assert.equal(after.length, 2);
  assert.equal(after.filter((r) => r.name === "Alex Grant").length, 1);
  assert.equal(after.filter((r) => r.name === "Blair West").length, 1);
});
