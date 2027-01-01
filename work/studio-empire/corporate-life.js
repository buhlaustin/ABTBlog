// Corporate Life: Employee Experience, Culture, Events, Benefits, Communications & History
import { check, news } from "./world.js";
import { money } from "./currency.js";
import { simDate } from "./history.js";
import {
  ensureOpexState,
  workforceSummary,
  departmentOperationalEffects,
} from "./staffing.js";
import { initOwnership, capTable, issueNewShares, syncCorporateEquity } from "./ownership.js";

const clampNum = (v, lo, hi) => Math.max(lo, Math.min(hi, Number(v) || 0));
const round1 = (v) => Math.round((Number(v) || 0) * 10) / 10;

export const MAX_EVENTS_PER_26_WEEKS = 4;

export const CULTURE_TRAITS = [
  { id: "creativeAutonomy", label: "Creative Autonomy", description: "Room for original risk-taking, director voice, and inventive development." },
  { id: "executionDiscipline", label: "Execution Discipline", description: "On-schedule production, tight budget control, and reliable delivery." },
  { id: "collaborativeWarmth", label: "Collaborative Warmth", description: "Cross-department trust, team cohesion, and supportive studio climate." },
  { id: "highStakesAmbition", label: "High-Stakes Ambition", description: "Drive for tentpole prestige, awards, and industry-leading scale." },
];

export const EVENT_SCALES = {
  modest: { id: "modest", label: "Modest", costMult: 0.6, impactMult: 0.65, description: "Lean, practical gathering focused on connection over spectacle." },
  standard: { id: "standard", label: "Standard", costMult: 1.0, impactMult: 1.0, description: "Well-produced studio event with solid catering and hospitality." },
  premium: { id: "premium", label: "Premium", costMult: 1.75, impactMult: 1.4, description: "Elevated venue, curated program, and memorable employee experience." },
  extravagant: { id: "extravagant", label: "Extravagant", costMult: 3.0, impactMult: 1.75, description: "Flagship gala-level celebration that makes headlines across the lot." },
};

export const EVENT_SCALE_ORDER = ["modest", "standard", "premium", "extravagant"];

// All monetary values are in Studio Empire internal units ($K).
export const CORPORATE_EVENTS = [
  {
    id: "holiday_party",
    name: "Holiday Party",
    category: "Seasonal",
    baseVenueCost: 10,
    perAttendeeCost: 0.18,
    cooldownWeeks: 44,
    moraleGain: 8,
    satisfactionGain: 6,
    reputationGain: 3,
    leadershipGain: 2,
    cultureDelta: { collaborativeWarmth: 4, creativeAutonomy: 1 },
    eligibilityNote: "Available during the year-end holiday window (Nov–Dec, weeks 45–52 or week 1).",
    description: "Annual year-end studio celebration bringing teams together across divisions.",
  },
  {
    id: "private_screening",
    name: "Private Film Screening",
    category: "Internal Screening",
    internalScreening: true,
    baseVenueCost: 6,
    perAttendeeCost: 0.08,
    cooldownWeeks: 8,
    moraleGain: 6,
    satisfactionGain: 5,
    reputationGain: 1,
    leadershipGain: 2,
    cultureDelta: { creativeAutonomy: 3, collaborativeWarmth: 3 },
    eligibilityNote: "Requires at least one wrapped or released studio film. Purely internal morale event (never alters film quality, critic/audience scores, or box-office forecasts).",
    description: "Employees-only private screening of a studio film to celebrate the team's craft. Strictly internal — distinct from formal test screenings.",
  },
  {
    id: "wrap_party",
    name: "Wrap Party",
    category: "Production Milestone",
    baseVenueCost: 8,
    perAttendeeCost: 0.15,
    cooldownWeeks: 10,
    moraleGain: 7,
    satisfactionGain: 5,
    reputationGain: 2,
    leadershipGain: 2,
    cultureDelta: { collaborativeWarmth: 3, creativeAutonomy: 2, executionDiscipline: 1 },
    eligibilityNote: "Requires at least one film that has wrapped principal photography.",
    description: "Celebrate completing principal photography with crew and studio staff.",
  },
  {
    id: "premiere_celebration",
    name: "Premiere Celebration",
    category: "Release Milestone",
    baseVenueCost: 16,
    perAttendeeCost: 0.22,
    cooldownWeeks: 12,
    moraleGain: 8,
    satisfactionGain: 6,
    reputationGain: 5,
    leadershipGain: 3,
    cultureDelta: { highStakesAmbition: 4, creativeAutonomy: 2 },
    eligibilityNote: "Requires at least one released studio film.",
    description: "Internal premiere night after-party honoring the release of a studio title.",
  },
  {
    id: "executive_retreat",
    name: "Executive Retreat",
    category: "Leadership",
    baseVenueCost: 18,
    perAttendeeCost: 0.35,
    leadershipOnly: true,
    cooldownWeeks: 24,
    moraleGain: 3,
    satisfactionGain: 3,
    reputationGain: 2,
    leadershipGain: 8,
    cultureDelta: { executionDiscipline: 4, highStakesAmbition: 3 },
    eligibilityNote: "Requires at least one hired C-Suite executive or automatic department VP.",
    description: "Multi-day strategic offsite for executives and department VPs to align on slate and operations.",
  },
  {
    id: "town_hall",
    name: "Town Hall",
    category: "Communications",
    baseVenueCost: 2,
    perAttendeeCost: 0.03,
    cooldownWeeks: 8,
    moraleGain: 4,
    satisfactionGain: 4,
    reputationGain: 1,
    leadershipGain: 6,
    cultureDelta: { collaborativeWarmth: 2, executionDiscipline: 2 },
    eligibilityNote: "Available to any studio.",
    description: "All-hands Q&A with studio leadership covering strategy, slate updates, and open employee feedback.",
  },
  {
    id: "employee_appreciation",
    name: "Employee Appreciation Day",
    category: "Engagement",
    baseVenueCost: 5,
    perAttendeeCost: 0.14,
    cooldownWeeks: 16,
    moraleGain: 7,
    satisfactionGain: 8,
    reputationGain: 2,
    leadershipGain: 2,
    cultureDelta: { collaborativeWarmth: 4 },
    eligibilityNote: "Requires at least 1 eligible direct employee.",
    description: "Dedicated day of catered lunches, recognition, and early dismissal to thank studio staff.",
  },
  {
    id: "company_anniversary",
    name: "Company Anniversary",
    category: "Heritage",
    baseVenueCost: 14,
    perAttendeeCost: 0.2,
    cooldownWeeks: 48,
    moraleGain: 9,
    satisfactionGain: 7,
    reputationGain: 6,
    leadershipGain: 5,
    cultureDelta: { collaborativeWarmth: 2, highStakesAmbition: 2, creativeAutonomy: 2, executionDiscipline: 1 },
    eligibilityNote: "Available once per year after completing Year 1 (week 52+).",
    description: "Annual milestone celebration marking another year of the studio's history and releases.",
  },
  {
    id: "charity_event",
    name: "Charity Event",
    category: "Community",
    baseVenueCost: 12,
    perAttendeeCost: 0.12,
    cooldownWeeks: 20,
    moraleGain: 5,
    satisfactionGain: 5,
    reputationGain: 7,
    leadershipGain: 3,
    cultureDelta: { collaborativeWarmth: 4 },
    eligibilityNote: "Available to any studio.",
    description: "Studio-sponsored fundraiser and volunteer day supporting arts education and community causes.",
  },
  {
    id: "family_day",
    name: "Family Day",
    category: "Engagement",
    baseVenueCost: 7,
    perAttendeeCost: 0.16,
    cooldownWeeks: 26,
    moraleGain: 7,
    satisfactionGain: 8,
    reputationGain: 3,
    leadershipGain: 2,
    cultureDelta: { collaborativeWarmth: 5 },
    eligibilityNote: "Requires at least 1 eligible direct employee.",
    description: "Welcome employees' families onto the lot for activities, tours, and food.",
  },
  {
    id: "internal_awards",
    name: "Internal Company Awards",
    category: "Recognition",
    baseVenueCost: 11,
    perAttendeeCost: 0.15,
    cooldownWeeks: 40,
    moraleGain: 8,
    satisfactionGain: 7,
    reputationGain: 4,
    leadershipGain: 4,
    cultureDelta: { executionDiscipline: 3, creativeAutonomy: 3, highStakesAmbition: 2 },
    eligibilityNote: "Requires at least 5 eligible direct employees.",
    description: "Annual internal honors recognizing standout craft, operational excellence, and teamwork.",
  },
  {
    id: "studio_open_house",
    name: "Studio Open House / Tour",
    category: "Employer Brand",
    baseVenueCost: 9,
    perAttendeeCost: 0.1,
    cooldownWeeks: 26,
    moraleGain: 5,
    satisfactionGain: 4,
    reputationGain: 6,
    leadershipGain: 3,
    cultureDelta: { creativeAutonomy: 3, highStakesAmbition: 2 },
    eligibilityNote: "Requires an office beyond Garage/Home Office or at least one owned/leased studio facility.",
    description: "Open the studio workspace and facilities to showcase studio culture to staff, partners, and prospective talent.",
  },
];

export const CORPORATE_EVENT_MAP = Object.fromEntries(CORPORATE_EVENTS.map((e) => [e.id, e]));

// 11 Company-wide Benefit Policies. Per-employee weekly cost is in $K.
// Eligible headcount = departmentStaff + departmentHeads (auto-VPs) + hired executives (excludes unpaid founder & outsourced contractors).
export const BENEFIT_POLICIES = [
  {
    id: "healthInsurance",
    name: "Health Insurance",
    description: "Medical, dental, and vision coverage for direct studio employees.",
    tiers: [
      { id: "none", label: "None", weeklyPerEmployee: 0, moraleTarget: 0, retentionBonus: 0, reputationBonus: 0 },
      { id: "basic", label: "Basic Plan", weeklyPerEmployee: 0.14, moraleTarget: 2, retentionBonus: 1.5, reputationBonus: 2 },
      { id: "standard", label: "Comprehensive PPO", weeklyPerEmployee: 0.24, moraleTarget: 4, retentionBonus: 3.0, reputationBonus: 4 },
      { id: "premium", label: "Zero-Deductible Platinum", weeklyPerEmployee: 0.36, moraleTarget: 6, retentionBonus: 4.5, reputationBonus: 6 },
    ],
  },
  {
    id: "retirement401k",
    name: "Retirement (401k Match)",
    description: "Employer-matched retirement contributions for direct employees.",
    tiers: [
      { id: "none", label: "None", weeklyPerEmployee: 0, moraleTarget: 0, retentionBonus: 0, reputationBonus: 0 },
      { id: "match_3", label: "3% Match", weeklyPerEmployee: 0.06, moraleTarget: 1, retentionBonus: 1.2, reputationBonus: 1 },
      { id: "match_5", label: "5% Match", weeklyPerEmployee: 0.10, moraleTarget: 2, retentionBonus: 2.2, reputationBonus: 3 },
      { id: "match_8", label: "8% Match + Immediate Vesting", weeklyPerEmployee: 0.16, moraleTarget: 4, retentionBonus: 3.5, reputationBonus: 5 },
    ],
  },
  {
    id: "pto",
    name: "Paid Time Off (PTO)",
    description: "Paid vacation, sick leave, and recharge time policies.",
    tiers: [
      { id: "none", label: "Statutory Minimum", weeklyPerEmployee: 0, moraleTarget: 0, retentionBonus: 0, reputationBonus: 0 },
      { id: "standard", label: "Standard (15 Days)", weeklyPerEmployee: 0.04, moraleTarget: 2, retentionBonus: 1.0, reputationBonus: 1 },
      { id: "generous", label: "Generous (25 Days)", weeklyPerEmployee: 0.08, moraleTarget: 4, retentionBonus: 2.2, reputationBonus: 3 },
      { id: "sabbatical", label: "Flexible + Sabbaticals", weeklyPerEmployee: 0.13, moraleTarget: 6, retentionBonus: 3.2, reputationBonus: 5 },
    ],
  },
  {
    id: "performanceBonuses",
    name: "Performance Bonuses",
    description: "Structured annual bonus pool tied to department execution and slate outcomes.",
    tiers: [
      { id: "none", label: "None", weeklyPerEmployee: 0, moraleTarget: 0, retentionBonus: 0, reputationBonus: 0 },
      { id: "modest", label: "Modest (5% Target)", weeklyPerEmployee: 0.08, moraleTarget: 2, retentionBonus: 1.0, reputationBonus: 1 },
      { id: "competitive", label: "Competitive (10% Target)", weeklyPerEmployee: 0.16, moraleTarget: 4, retentionBonus: 2.0, reputationBonus: 3 },
      { id: "top_tier", label: "Top-Tier (15%+ Target)", weeklyPerEmployee: 0.28, moraleTarget: 6, retentionBonus: 3.2, reputationBonus: 5 },
    ],
  },
  {
    id: "profitSharing",
    name: "Profit-Sharing",
    description: "Broad-based studio profit-sharing distribution for direct employees.",
    tiers: [
      { id: "none", label: "None", weeklyPerEmployee: 0, moraleTarget: 0, retentionBonus: 0, reputationBonus: 0 },
      { id: "tier_1", label: "2% Profit Pool", weeklyPerEmployee: 0.05, moraleTarget: 2, retentionBonus: 1.2, reputationBonus: 2 },
      { id: "tier_2", label: "5% Profit Pool", weeklyPerEmployee: 0.11, moraleTarget: 4, retentionBonus: 2.5, reputationBonus: 4 },
      { id: "tier_3", label: "8% Profit Pool", weeklyPerEmployee: 0.18, moraleTarget: 6, retentionBonus: 3.8, reputationBonus: 6 },
    ],
  },
  {
    id: "profDev",
    name: "Professional Development",
    description: "Learning stipends, craft workshops, guild conferences, and leadership coaching.",
    tiers: [
      { id: "none", label: "None", weeklyPerEmployee: 0, moraleTarget: 0, retentionBonus: 0, reputationBonus: 0 },
      { id: "basic", label: "Learning Stipend", weeklyPerEmployee: 0.03, moraleTarget: 1, retentionBonus: 0.8, reputationBonus: 1 },
      { id: "standard", label: "Stipend + Conferences", weeklyPerEmployee: 0.07, moraleTarget: 3, retentionBonus: 1.6, reputationBonus: 3 },
      { id: "executive", label: "Studio Academy + Tuition", weeklyPerEmployee: 0.12, moraleTarget: 4, retentionBonus: 2.5, reputationBonus: 5 },
    ],
  },
  {
    id: "wellnessPerks",
    name: "Wellness & Perks",
    description: "Commuter support, fitness, mental health, and studio hospitality.",
    tiers: [
      { id: "none", label: "None", weeklyPerEmployee: 0, moraleTarget: 0, retentionBonus: 0, reputationBonus: 0 },
      { id: "basic", label: "Fitness & Commuter", weeklyPerEmployee: 0.03, moraleTarget: 1, retentionBonus: 0.7, reputationBonus: 1 },
      { id: "standard", label: "Meals + Wellness", weeklyPerEmployee: 0.07, moraleTarget: 3, retentionBonus: 1.5, reputationBonus: 3 },
      { id: "campus", label: "Full Campus Perks & Childcare", weeklyPerEmployee: 0.13, moraleTarget: 5, retentionBonus: 2.6, reputationBonus: 5 },
    ],
  },
  {
    id: "equityIncentives",
    name: "Equity Incentives",
    description: "Broad-based Employee Option Pool synced directly with the company cap table.",
    isEquity: true,
    tiers: [
      { id: "none", label: "None (0% Pool)", weeklyPerEmployee: 0, poolPct: 0, moraleTarget: 0, retentionBonus: 0, reputationBonus: 0 },
      { id: "pool_2", label: "2% Employee Option Pool", weeklyPerEmployee: 0.02, poolPct: 2, moraleTarget: 2, retentionBonus: 1.8, reputationBonus: 3 },
      { id: "pool_5", label: "5% Employee Option Pool", weeklyPerEmployee: 0.03, poolPct: 5, moraleTarget: 4, retentionBonus: 3.2, reputationBonus: 5 },
      { id: "pool_10", label: "10% Employee Option Pool", weeklyPerEmployee: 0.04, poolPct: 10, moraleTarget: 6, retentionBonus: 4.8, reputationBonus: 7 },
    ],
  },
  {
    id: "parentalLeave",
    name: "Parental & Family Leave",
    description: "Paid parental, adoption, and family caregiving leave for direct studio employees.",
    tiers: [
      { id: "none", label: "None", weeklyPerEmployee: 0, moraleTarget: 0, retentionBonus: 0, reputationBonus: 0, satisfactionBonus: 0 },
      { id: "basic", label: "Basic (4 Weeks)", weeklyPerEmployee: 0.04, moraleTarget: 1, retentionBonus: 1.1, reputationBonus: 2, satisfactionBonus: 1 },
      { id: "standard", label: "Competitive (12 Weeks)", weeklyPerEmployee: 0.09, moraleTarget: 3, retentionBonus: 2.4, reputationBonus: 4, satisfactionBonus: 2 },
      { id: "premium", label: "Industry-Leading (20 Weeks)", weeklyPerEmployee: 0.15, moraleTarget: 5, retentionBonus: 3.6, reputationBonus: 6, satisfactionBonus: 3 },
    ],
  },
  {
    id: "lifeDisability",
    name: "Life & Disability Coverage",
    description: "Group life insurance plus short- and long-term disability protection for direct employees.",
    tiers: [
      { id: "none", label: "None", weeklyPerEmployee: 0, moraleTarget: 0, retentionBonus: 0, reputationBonus: 0 },
      { id: "basic", label: "Basic Life", weeklyPerEmployee: 0.03, moraleTarget: 1, retentionBonus: 1.0, reputationBonus: 1 },
      { id: "standard", label: "Life + Short-Term Disability", weeklyPerEmployee: 0.07, moraleTarget: 2, retentionBonus: 2.0, reputationBonus: 3 },
      { id: "premium", label: "Life + Long-Term Disability", weeklyPerEmployee: 0.12, moraleTarget: 3, retentionBonus: 3.2, reputationBonus: 4 },
    ],
  },
  {
    id: "guildDues",
    name: "Guild Dues Reimbursement",
    description: "Studio reimbursement of WGA, DGA, SAG-AFTRA, IATSE, and PGA dues for eligible staff.",
    tiers: [
      { id: "none", label: "None", weeklyPerEmployee: 0, moraleTarget: 0, retentionBonus: 0, reputationBonus: 0, cultureDrift: {} },
      { id: "basic", label: "Partial Dues Support", weeklyPerEmployee: 0.03, moraleTarget: 1, retentionBonus: 0.8, reputationBonus: 2, cultureDrift: { creativeAutonomy: 0.04 } },
      { id: "standard", label: "Full Guild Dues", weeklyPerEmployee: 0.06, moraleTarget: 2, retentionBonus: 1.6, reputationBonus: 4, cultureDrift: { creativeAutonomy: 0.08, highStakesAmbition: 0.03 } },
      { id: "premium", label: "Dues + Initiation Fees", weeklyPerEmployee: 0.10, moraleTarget: 3, retentionBonus: 2.4, reputationBonus: 6, cultureDrift: { creativeAutonomy: 0.12, highStakesAmbition: 0.05 } },
    ],
  },
];

export const BENEFIT_POLICY_MAP = Object.fromEntries(BENEFIT_POLICIES.map((p) => [p.id, p]));

export const CULTURE_INITIATIVES = [
  {
    id: "directors_cut",
    name: "Director's Cut Mandate",
    description: "Give directors final cut on original films so the studio is known for a distinct creative voice.",
    weeklyBase: 4,
    weeklyPerEmployee: 0.03,
    weeklyCulture: { creativeAutonomy: 0.35, executionDiscipline: -0.22 },
    effects: {
      originalScriptBonus: 0.8,
      auteurFeeDiscount: 0.015,
      overrunRiskReduction: -0.04,
      productionCostDiscount: -0.015,
    },
    tradeoff: "Raises original-script upside and auteur pull, but adds overrun risk and a weekly production-support cost.",
    activeEffect: "Original scripts and auteur deals improve; delivery risk and rental cost tick up.",
  },
  {
    id: "open_lot_labs",
    name: "Open-Lot Cross-Division Labs",
    description: "Weekly craft labs that mix development, production, post, and marketing teams on the lot.",
    weeklyBase: 3,
    weeklyPerEmployee: 0.025,
    weeklyCulture: { collaborativeWarmth: 0.32, creativeAutonomy: 0.12, executionDiscipline: -0.1 },
    effects: {
      satisfactionBonus: 1.2,
      moraleRecoveryBonus: 0.08,
      retentionLiftPct: 0.4,
    },
    tradeoff: "Lifts warmth, satisfaction, and retention, with a small schedule-discipline cost from extra cross-team time.",
    activeEffect: "Satisfaction and morale recovery improve; execution discipline eases slightly.",
  },
  {
    id: "milestone_bonuses",
    name: "On-Time Milestone Bonuses",
    description: "Cash bonuses when departments hit locked prep, shoot, and delivery dates.",
    weeklyBase: 5,
    weeklyPerEmployee: 0.045,
    weeklyCulture: { executionDiscipline: 0.38, highStakesAmbition: 0.1, creativeAutonomy: -0.16 },
    effects: {
      overrunRiskReduction: 0.05,
      productionCostDiscount: 0.012,
      operationalEfficiency: 0.01,
    },
    tradeoff: "Tightens delivery and lowers rental waste, but schedule pressure cools creative risk-taking.",
    activeEffect: "Overrun risk and production rental cost fall; creative autonomy cools under the calendar.",
  },
  {
    id: "awards_push",
    name: "Awards-Season Prestige Push",
    description: "Studio-wide FYC coordination, screening rooms, and campaign staffing through awards season.",
    weeklyBase: 6,
    weeklyPerEmployee: 0.02,
    weeklyCulture: { highStakesAmbition: 0.4, collaborativeWarmth: -0.14 },
    effects: {
      awardsPrestigeBonus: 1.1,
      starFeeDiscount: 0.012,
    },
    tradeoff: "Improves awards prestige and star pull, at the cost of warmth and a weekly campaign operations bill.",
    activeEffect: "Tentpole and awards prestige rise; collaborative warmth takes a weekly hit.",
  },
];

export const CULTURE_INITIATIVE_MAP = Object.fromEntries(CULTURE_INITIATIVES.map((p) => [p.id, p]));

export const CULTURE_ARCHETYPES = {
  auteur_powerhouse: {
    id: "auteur_powerhouse",
    name: "Auteur Powerhouse",
    summary: "The lot is organized around director voice, original material, and distinctive filmmaking.",
    strengths: ["Original scripts land with more confidence", "Auteur directors and writers take meetings more readily"],
    tradeoffs: ["Schedule discipline can slip when every cut is precious", "Tentpole machinery is secondary to voice"],
    identityEffect: { originalScriptBonus: 0.6, auteurFeeDiscount: 0.012, overrunRiskReduction: -0.02 },
    identityEffectLabel: "Original scripts +0.6 · auteur fee pull +1.2% · overrun risk +2%",
  },
  blockbuster_machine: {
    id: "blockbuster_machine",
    name: "Blockbuster Machine",
    summary: "The studio is built to deliver large-scale titles on a reliable calendar with awards-season muscle.",
    strengths: ["Tentpoles attract top-tier stars more easily", "Delivery calendars stay tighter"],
    tradeoffs: ["Original risk-taking is harder to protect", "Crew warmth can thin under relentless scale"],
    identityEffect: { awardsPrestigeBonus: 0.8, starFeeDiscount: 0.012, productionCostDiscount: 0.008, satisfactionBonus: -0.4 },
    identityEffectLabel: "Awards prestige +0.8 · star pull +1.2% · production cost -0.8% · satisfaction -0.4",
  },
  collaborative_craft: {
    id: "collaborative_craft",
    name: "Collaborative Craft House",
    summary: "Departments trust each other, craft is shared, and people stay because the lot feels like a team.",
    strengths: ["Morale recovers faster after hard weeks", "Retention stays healthier than peer studios"],
    tradeoffs: ["Awards-season swagger is quieter", "Consensus can slow a ruthless tentpole push"],
    identityEffect: { satisfactionBonus: 0.8, retentionLiftPct: 0.5, moraleRecoveryBonus: 0.08, awardsPrestigeBonus: -0.3 },
    identityEffectLabel: "Satisfaction +0.8 · retention +0.5% · morale recovery +0.08/wk · awards prestige -0.3",
  },
  balanced_major: {
    id: "balanced_major",
    name: "Balanced Major",
    summary: "No single trait dominates. The studio can greenlight originals, tentpoles, and team-first operations without a sharp identity spike.",
    strengths: ["Flexible slate without a culture penalty", "Fewer extreme trade-offs across departments"],
    tradeoffs: ["No signature edge in auteur deals or awards campaigns", "Harder to recruit people who want a famous house style"],
    identityEffect: { originalScriptBonus: 0.2, operationalEfficiency: 0.004, satisfactionBonus: 0.3, awardsPrestigeBonus: 0.2 },
    identityEffectLabel: "Small all-around lift: scripts +0.2 · office efficiency +0.4% · satisfaction +0.3 · awards +0.2",
  },
  prestige_risk_takers: {
    id: "prestige_risk_takers",
    name: "Prestige Risk-Takers",
    summary: "Creative ambition and awards hunger run together, even when the lot is less cozy.",
    strengths: ["Original prestige titles get a craft bump", "Awards campaigns feel native to the culture"],
    tradeoffs: ["Team warmth is not the recruiting pitch", "Delivery can wobble when prestige cuts run long"],
    identityEffect: { originalScriptBonus: 0.4, awardsPrestigeBonus: 0.6, auteurFeeDiscount: 0.008, satisfactionBonus: -0.3 },
    identityEffectLabel: "Original scripts +0.4 · awards prestige +0.6 · auteur pull +0.8% · satisfaction -0.3",
  },
  people_first: {
    id: "people_first",
    name: "People-First Studio",
    summary: "Collaborative warmth is the house identity. Staff stay, recover, and recommend the lot.",
    strengths: ["Satisfaction and retention lead the culture story", "Internal events land especially well"],
    tradeoffs: ["High-stakes campaign culture is softer", "Creative risk can wait on consensus"],
    identityEffect: { satisfactionBonus: 1.0, retentionLiftPct: 0.6, moraleRecoveryBonus: 0.1, starFeeDiscount: -0.006 },
    identityEffectLabel: "Satisfaction +1.0 · retention +0.6% · morale recovery +0.10/wk · star pull -0.6%",
  },
  precision_studio: {
    id: "precision_studio",
    name: "Precision Studio",
    summary: "Execution discipline is the brand: dates, budgets, and department reliability come first.",
    strengths: ["Overruns and office waste stay lower", "Department VPs can run a tight slate"],
    tradeoffs: ["Auteur filmmakers may feel boxed in", "The lot can feel more factory than salon"],
    identityEffect: { overrunRiskReduction: 0.03, productionCostDiscount: 0.01, operationalEfficiency: 0.008, originalScriptBonus: -0.3 },
    identityEffectLabel: "Overrun risk -3% · production cost -1.0% · office efficiency +0.8% · original scripts -0.3",
  },
  emerging_independent: {
    id: "emerging_independent",
    name: "Emerging Independent",
    summary: "Culture is still forming. Scores sit below a mature major, so identity effects stay modest until the lot finds its voice.",
    strengths: ["Cheap to reshape through events, benefits, and policies", "No locked-in house style yet"],
    tradeoffs: ["Limited pull with auteurs or stars", "Morale and retention lack a culture tailwind"],
    identityEffect: { originalScriptBonus: -0.2, satisfactionBonus: -0.3, awardsPrestigeBonus: -0.2 },
    identityEffectLabel: "Forming culture: original scripts -0.2 · satisfaction -0.3 · awards prestige -0.2",
  },
};

export const COMMUNICATION_MODES = [
  {
    id: "town_hall",
    label: "Town Hall",
    baseMitigation: 0.35,
    hrBonus: 0.15,
    execBonus: 0.08,
    baseCost: 1,
    perEmployeeCost: 0.02,
    leadershipDelta: 3,
    description: "All-hands briefing with transparent Q&A. Strongest morale protection during restructuring.",
  },
  {
    id: "dept_meetings",
    label: "Departmental Meetings",
    baseMitigation: 0.28,
    hrBonus: 0.12,
    execBonus: 0.06,
    baseCost: 0,
    perEmployeeCost: 0.01,
    leadershipDelta: 2,
    description: "Targeted manager-led sessions tailored to affected teams.",
  },
  {
    id: "exec_briefing",
    label: "Executive Briefing",
    baseMitigation: 0.20,
    hrBonus: 0.08,
    execBonus: 0.12,
    baseCost: 0,
    perEmployeeCost: 0.01,
    leadershipDelta: 2,
    description: "Cascade alignment through C-Suite and department VPs.",
  },
  {
    id: "written",
    label: "Written Announcement",
    baseMitigation: 0.12,
    hrBonus: 0.06,
    execBonus: 0.03,
    baseCost: 0,
    perEmployeeCost: 0,
    leadershipDelta: 1,
    description: "Company-wide memo detailing rationale and next steps ($0 cost).",
  },
  {
    id: "none",
    label: "Proceed Without Communication",
    baseMitigation: 0,
    hrBonus: 0,
    execBonus: 0,
    baseCost: 0,
    perEmployeeCost: 0,
    leadershipDelta: -1,
    description: "No formal internal communication; full baseline morale impact applies.",
  },
];

export const COMMUNICATION_MODE_MAP = Object.fromEntries(COMMUNICATION_MODES.map((m) => [m.id, m]));

function defaultBenefits() {
  const out = {};
  for (const p of BENEFIT_POLICIES) out[p.id] = "none";
  return out;
}

function defaultCultureInitiatives() {
  const out = {};
  for (const p of CULTURE_INITIATIVES) out[p.id] = false;
  return out;
}

function snapshotCulture(cl) {
  const out = {};
  for (const t of CULTURE_TRAITS) out[t.id] = Number(cl.culture?.[t.id]) || 0;
  return out;
}

function cultureDeltaBetween(before, after) {
  const deltas = {};
  let moved = false;
  for (const t of CULTURE_TRAITS) {
    const d = round1((after[t.id] || 0) - (before[t.id] || 0));
    if (d) {
      deltas[t.id] = d;
      moved = true;
    }
  }
  return moved ? deltas : null;
}

export function recordCultureShift(s, { source, title, before }) {
  const cl = initCorporateLife(s);
  const deltas = cultureDeltaBetween(before || {}, snapshotCulture(cl));
  if (!deltas) return null;
  const rec = {
    week: s.week || 0,
    source: String(source || "decision"),
    title: String(title || "Culture update"),
    deltas,
  };
  if (!Array.isArray(cl.cultureShifts)) cl.cultureShifts = [];
  cl.cultureShifts.unshift(rec);
  if (cl.cultureShifts.length > 8) cl.cultureShifts.length = 8;
  return rec;
}

export function isCorporateLifeEnabled(s) {
  if (!s) return true;
  if (s.rules?.noCorporateLife) return false;
  if (s.corporateLife && s.corporateLife.enabled === false) return false;
  return true;
}

const SEQUEL_KINDS = new Set(["Sequel", "Prequel", "Spin-off", "Reboot", "Crossover", "Franchise Sequel"]);
const AUTEUR_SKILL_FLOOR = 78;
const TOP_TIER_POP_FLOOR = 80;
const TOP_TIER_SKILL_FLOOR = 85;

const signedPct = (ratio, digits = 1) => {
  const n = Math.round((Number(ratio) || 0) * 10 ** (digits + 2)) / 10 ** digits;
  return (n > 0 ? "+" : "") + n.toFixed(digits) + "%";
};
const signedPts = (value, digits = 1) => {
  const n = Math.round((Number(value) || 0) * 10 ** digits) / 10 ** digits;
  return (n > 0 ? "+" : "") + n.toFixed(digits);
};

export function isOriginalNonSequelFilm(f) {
  if (!f) return false;
  const kind = String(f.kind || "Original");
  if (SEQUEL_KINDS.has(kind)) return false;
  return kind === "Original" || kind === "Adaptation" || !(f.brands && f.brands.length);
}

export function isTentpoleFilm(f) {
  if (!f) return false;
  const budget = Number(f.budget ?? f.target ?? 0);
  if (budget >= 100000) return true;
  if (Array.isArray(f.brands) && f.brands.length > 0) return true;
  return SEQUEL_KINDS.has(String(f.kind || ""));
}

function centeredTrait(value) {
  return (clampNum(value, 10, 100) - 50) / 50;
}

function neutralCultureEffects() {
  return {
    enabled: false,
    originalScriptBonus: 0,
    auteurFeeDiscount: 0,
    overrunRiskReduction: 0,
    productionCostDiscount: 0,
    operationalEfficiency: 0,
    moraleRecoveryBonus: 0,
    satisfactionBonus: 0,
    retentionLiftPct: 0,
    awardsPrestigeBonus: 0,
    starFeeDiscount: 0,
    incidentRiskMultiplier: 1,
    traits: {
      creativeAutonomy: {
        id: "creativeAutonomy",
        effectLabel: "Paused in Sandbox · no script or auteur pull modifier",
        shapeHint: "Re-enable Corporate Life, then host private screenings, wrap parties, and open houses while developing original films.",
      },
      executionDiscipline: {
        id: "executionDiscipline",
        effectLabel: "Paused in Sandbox · no schedule or efficiency modifier",
        shapeHint: "Re-enable Corporate Life, then host executive retreats, town halls, and internal awards.",
      },
      collaborativeWarmth: {
        id: "collaborativeWarmth",
        effectLabel: "Paused in Sandbox · no morale, satisfaction, or retention modifier",
        shapeHint: "Re-enable Corporate Life, then host appreciation events and keep benefits active.",
      },
      highStakesAmbition: {
        id: "highStakesAmbition",
        effectLabel: "Paused in Sandbox · no awards or star-pull modifier",
        shapeHint: "Re-enable Corporate Life, then host premiere celebrations and pursue tentpole or awards campaigns.",
      },
    },
  };
}

// Bounded Culture trait modifiers. Centered at 50 so a typical starting studio
// already shows a small lean, extremes stay within a few points / percent, and
// Sandbox-disabled Corporate Life is strictly neutral.
function addEffectBag(target, extra) {
  if (!extra) return;
  for (const [key, value] of Object.entries(extra)) {
    target[key] = (target[key] || 0) + (Number(value) || 0);
  }
}

export function computeCultureArchetype(culture) {
  const scores = CULTURE_TRAITS.map((t) => ({ id: t.id, value: Number(culture?.[t.id]) || 50 }));
  scores.sort((a, b) => b.value - a.value);
  const top = scores[0];
  const second = scores[1];
  const spread = top.value - scores[scores.length - 1].value;
  const avg = scores.reduce((sum, row) => sum + row.value, 0) / scores.length;

  let id = "balanced_major";
  if (avg < 48 && spread < 12) id = "emerging_independent";
  else if (spread < 8 && avg >= 58) id = "balanced_major";
  else if (top.id === "creativeAutonomy" && second.id === "highStakesAmbition") id = "prestige_risk_takers";
  else if (top.id === "creativeAutonomy") id = "auteur_powerhouse";
  else if (top.id === "highStakesAmbition" && (second.id === "executionDiscipline" || second.id === "creativeAutonomy")) id = "blockbuster_machine";
  else if (top.id === "highStakesAmbition") id = "blockbuster_machine";
  else if (
    (top.id === "collaborativeWarmth" && second.id === "executionDiscipline") ||
    (top.id === "executionDiscipline" && second.id === "collaborativeWarmth")
  ) {
    id = "collaborative_craft";
  } else if (top.id === "collaborativeWarmth") id = "people_first";
  else if (top.id === "executionDiscipline") id = "precision_studio";

  const spec = CULTURE_ARCHETYPES[id] || CULTURE_ARCHETYPES.balanced_major;
  return {
    ...spec,
    topTrait: top.id,
    secondTrait: second.id,
    spread: round1(spread),
    average: round1(avg),
  };
}

export function computeCultureInitiativesSummary(s) {
  const cl = initCorporateLife(s);
  const hc = eligibleBenefitsHeadcount(s);
  const enabled = isCorporateLifeEnabled(s) && !s.rules?.noOpex;
  const active = [];
  let rawWeekly = 0;
  const effects = {};
  const weeklyCulture = {};

  const initiatives = CULTURE_INITIATIVES.map((spec) => {
    const on = Boolean(cl.cultureInitiatives?.[spec.id]);
    const weeklyRaw = enabled && on ? spec.weeklyBase + spec.weeklyPerEmployee * Math.max(0, hc.eligibleEmployees) : 0;
    const weeklyCost = weeklyRaw > 0 ? Math.max(1, Math.round(weeklyRaw)) : 0;
    if (on && enabled) {
      active.push(spec.id);
      rawWeekly += weeklyRaw;
      addEffectBag(effects, spec.effects);
      addEffectBag(weeklyCulture, spec.weeklyCulture);
    }
    return {
      id: spec.id,
      name: spec.name,
      description: spec.description,
      tradeoff: spec.tradeoff,
      activeEffect: spec.activeEffect,
      enabled: on,
      weeklyCost,
      annualCost: weeklyCost * 52,
      weeklyCulture: spec.weeklyCulture,
      effects: spec.effects,
    };
  });

  const weeklyCost = enabled && rawWeekly > 0 ? Math.max(1, Math.round(rawWeekly)) : 0;
  return {
    enabled,
    activeCount: active.length,
    activeIds: active,
    weeklyCost,
    annualCost: weeklyCost * 52,
    effects,
    weeklyCulture,
    initiatives,
  };
}

export function cultureSimulationEffects(s) {
  if (!isCorporateLifeEnabled(s)) return neutralCultureEffects();
  const cl = initCorporateLife(s);
  const autonomy = centeredTrait(cl.culture.creativeAutonomy);
  const discipline = centeredTrait(cl.culture.executionDiscipline);
  const warmth = centeredTrait(cl.culture.collaborativeWarmth);
  const ambition = centeredTrait(cl.culture.highStakesAmbition);
  const archetype = computeCultureArchetype(cl.culture);
  const initiatives = computeCultureInitiativesSummary(s);
  const extra = {};
  addEffectBag(extra, archetype.identityEffect);
  addEffectBag(extra, initiatives.effects);

  const originalScriptBonus = clampNum(autonomy * 4 + (extra.originalScriptBonus || 0), -2.5, 4);
  const auteurFeeDiscount = clampNum(autonomy * 0.08 + (extra.auteurFeeDiscount || 0), -0.04, 0.08);
  const overrunRiskReduction = clampNum(discipline * 0.18 + (extra.overrunRiskReduction || 0), -0.1, 0.18);
  const productionCostDiscount = clampNum(discipline * 0.06 + (extra.productionCostDiscount || 0), -0.03, 0.06);
  const operationalEfficiency = clampNum(discipline * 0.05 + (extra.operationalEfficiency || 0), -0.025, 0.05);
  const moraleRecoveryBonus = clampNum(warmth * 0.6 + (extra.moraleRecoveryBonus || 0), -0.3, 0.6);
  const satisfactionBonus = clampNum(warmth * 6 + (extra.satisfactionBonus || 0), -4, 6);
  const retentionLiftPct = clampNum(warmth * 4 + (extra.retentionLiftPct || 0), -2.5, 4);
  const awardsPrestigeBonus = clampNum(ambition * 5 + (extra.awardsPrestigeBonus || 0), -3, 5);
  const starFeeDiscount = clampNum(ambition * 0.07 + (extra.starFeeDiscount || 0), -0.035, 0.07);
  const incidentRiskMultiplier = clampNum(1 - overrunRiskReduction, 0.82, 1.1);

  return {
    enabled: true,
    archetypeId: archetype.id,
    archetypeName: archetype.name,
    originalScriptBonus: round1(originalScriptBonus),
    auteurFeeDiscount: Math.round(auteurFeeDiscount * 1000) / 1000,
    overrunRiskReduction: Math.round(overrunRiskReduction * 1000) / 1000,
    productionCostDiscount: Math.round(productionCostDiscount * 1000) / 1000,
    operationalEfficiency: Math.round(operationalEfficiency * 1000) / 1000,
    moraleRecoveryBonus: round1(moraleRecoveryBonus),
    satisfactionBonus: round1(satisfactionBonus),
    retentionLiftPct: round1(retentionLiftPct),
    awardsPrestigeBonus: round1(awardsPrestigeBonus),
    starFeeDiscount: Math.round(starFeeDiscount * 1000) / 1000,
    incidentRiskMultiplier: Math.round(incidentRiskMultiplier * 1000) / 1000,
    traits: {
      creativeAutonomy: {
        id: "creativeAutonomy",
        effectLabel:
          signedPts(originalScriptBonus) +
          " original/non-sequel script · " +
          signedPct(auteurFeeDiscount) +
          " auteur director/writer fee pull",
        shapeHint:
          "Host Private Film Screenings, Wrap Parties, and Studio Open Houses. Greenlight original films and give writers/directors room on the page.",
      },
      executionDiscipline: {
        id: "executionDiscipline",
        effectLabel:
          signedPct(-overrunRiskReduction) +
          " overrun risk · " +
          signedPct(productionCostDiscount) +
          " production rental cost · " +
          signedPct(operationalEfficiency) +
          " office efficiency",
        shapeHint:
          "Host Executive Retreats, Town Halls, and Internal Company Awards. Keep department VPs in place and finish shoots on the planned calendar.",
      },
      collaborativeWarmth: {
        id: "collaborativeWarmth",
        effectLabel:
          signedPts(moraleRecoveryBonus, 1) +
          " morale recovery/wk · " +
          signedPts(satisfactionBonus) +
          " satisfaction · " +
          signedPts(retentionLiftPct) +
          "% retention",
        shapeHint:
          "Host Holiday Parties, Employee Appreciation Day, Family Day, and Charity Events. Keep core benefits active and avoid overcrowding the office.",
      },
      highStakesAmbition: {
        id: "highStakesAmbition",
        effectLabel:
          signedPts(awardsPrestigeBonus) +
          " tentpole/awards prestige · " +
          signedPct(starFeeDiscount) +
          " top-tier star/director pull",
        shapeHint:
          "Host Premiere Celebrations and Executive Retreats. Campaign tentpoles in awards season and keep a high-profile slate in motion.",
      },
    },
  };
}

export function cultureTalentFeeMultiplier(s, person, role, film) {
  const fx = cultureSimulationEffects(s);
  if (!fx.enabled || !person) return 1;
  const skill = Number(person.skill) || 50;
  const pop = Number(person.pop) || 50;
  let mult = 1;
  const auteur = (role === "Director" || role === "Writer") && skill >= AUTEUR_SKILL_FLOOR;
  if (auteur && isOriginalNonSequelFilm(film)) {
    mult *= 1 - fx.auteurFeeDiscount;
  }
  const topTier = pop >= TOP_TIER_POP_FLOOR || skill >= TOP_TIER_SKILL_FLOOR;
  if (topTier && isTentpoleFilm(film) && (role === "Actor" || role === "Director")) {
    mult *= 1 - fx.starFeeDiscount;
  }
  return clampNum(mult, 0.88, 1.08);
}

export function cultureAdjustedTalentFee(s, person, role, film, baseFee) {
  const fee = Number(baseFee) || 0;
  if (fee <= 0) return 0;
  return Math.max(1, Math.ceil(fee * cultureTalentFeeMultiplier(s, person, role, film)));
}

export function cultureAdjustedProductionCost(s, baseCost) {
  const cost = Number(baseCost) || 0;
  if (cost <= 0) return 0;
  const fx = cultureSimulationEffects(s);
  if (!fx.enabled) return Math.round(cost);
  return Math.max(0, Math.round(cost * (1 - fx.productionCostDiscount)));
}

export function cultureIncidentRiskMultiplier(s) {
  return cultureSimulationEffects(s).incidentRiskMultiplier;
}

export function cultureAwardsScoreBonus(s, film) {
  const fx = cultureSimulationEffects(s);
  if (!fx.enabled || !film || film.company != null) return 0;
  const tentpole = isTentpoleFilm(film);
  const campaigning = Boolean(film.entered || film.campaign || film.fycSpend);
  if (!tentpole && !campaigning) return 0;
  const scale = tentpole && campaigning ? 1 : tentpole ? 0.7 : 0.55;
  return round1(fx.awardsPrestigeBonus * scale);
}

const COMMUNICATION_CULTURE_DELTA = {
  town_hall: { collaborativeWarmth: 1.2, executionDiscipline: 0.4 },
  dept_meetings: { collaborativeWarmth: 1.0, executionDiscipline: 0.3 },
  exec_briefing: { executionDiscipline: 1.0, highStakesAmbition: 0.6 },
  written: { executionDiscipline: 0.4 },
  none: {},
};

function applyCultureDelta(cl, delta, scale = 1) {
  for (const [trait, amount] of Object.entries(delta || {})) {
    if (typeof cl.culture[trait] === "number") {
      cl.culture[trait] = clampNum(round1(cl.culture[trait] + amount * scale), 10, 100);
    }
  }
}

export function initCorporateLife(s) {
  if (!s) return null;
  if (!s.corporateLife || typeof s.corporateLife !== "object") {
    s.corporateLife = {
      enabled: !s.rules?.noCorporateLife,
      culture: {
        creativeAutonomy: 62,
        executionDiscipline: 58,
        collaborativeWarmth: 64,
        highStakesAmbition: 55,
      },
      employerReputation: 60,
      workforceSatisfaction: 74,
      leadershipConfidence: 68,
      annualizedTurnoverPct: 12.0,
      benefits: defaultBenefits(),
      cultureInitiatives: defaultCultureInitiatives(),
      cultureShifts: [],
      equityPoolPct: 0,
      eventCooldowns: {},
      recentEventWeeks: [],
      eventsHostedTotal: 0,
      totalEventSpend: 0,
      totalBenefitsSpend: 0,
      totalInitiativeSpend: 0,
      history: [],
      nextHistoryId: 1,
      trendSnapshots: [],
      pendingRestructuringComm: "none",
    };
  }
  const cl = s.corporateLife;
  if (typeof cl.enabled !== "boolean") cl.enabled = !s.rules?.noCorporateLife;
  if (!cl.culture || typeof cl.culture !== "object") {
    cl.culture = { creativeAutonomy: 62, executionDiscipline: 58, collaborativeWarmth: 64, highStakesAmbition: 55 };
  }
  for (const t of CULTURE_TRAITS) {
    if (typeof cl.culture[t.id] !== "number") cl.culture[t.id] = 60;
    cl.culture[t.id] = clampNum(cl.culture[t.id], 10, 100);
  }
  if (typeof cl.employerReputation !== "number") cl.employerReputation = 60;
  if (typeof cl.workforceSatisfaction !== "number") cl.workforceSatisfaction = 74;
  if (typeof cl.leadershipConfidence !== "number") cl.leadershipConfidence = 68;
  if (typeof cl.annualizedTurnoverPct !== "number") cl.annualizedTurnoverPct = 12.0;
  if (!cl.benefits || typeof cl.benefits !== "object") cl.benefits = defaultBenefits();
  for (const p of BENEFIT_POLICIES) {
    const valid = p.tiers.some((t) => t.id === cl.benefits[p.id]);
    if (!valid) cl.benefits[p.id] = "none";
  }
  if (!cl.cultureInitiatives || typeof cl.cultureInitiatives !== "object") cl.cultureInitiatives = defaultCultureInitiatives();
  for (const p of CULTURE_INITIATIVES) {
    cl.cultureInitiatives[p.id] = Boolean(cl.cultureInitiatives[p.id]);
  }
  if (!Array.isArray(cl.cultureShifts)) cl.cultureShifts = [];
  if (cl.cultureShifts.length > 8) cl.cultureShifts.length = 8;
  if (typeof cl.equityPoolPct !== "number") cl.equityPoolPct = 0;
  if (!cl.eventCooldowns || typeof cl.eventCooldowns !== "object") cl.eventCooldowns = {};
  if (!Array.isArray(cl.recentEventWeeks)) cl.recentEventWeeks = [];
  if (typeof cl.eventsHostedTotal !== "number") cl.eventsHostedTotal = 0;
  if (typeof cl.totalEventSpend !== "number") cl.totalEventSpend = 0;
  if (typeof cl.totalBenefitsSpend !== "number") cl.totalBenefitsSpend = 0;
  if (typeof cl.totalInitiativeSpend !== "number") cl.totalInitiativeSpend = 0;
  if (!Array.isArray(cl.history)) cl.history = [];
  if (typeof cl.nextHistoryId !== "number") cl.nextHistoryId = cl.history.length + 1;
  if (!Array.isArray(cl.trendSnapshots)) cl.trendSnapshots = [];
  if (!COMMUNICATION_MODE_MAP[cl.pendingRestructuringComm]) cl.pendingRestructuringComm = "none";
  return cl;
}

export function recordCorporateLifeHistory(s, entry) {
  const cl = initCorporateLife(s);
  const sd = simDate(s);
  const rec = {
    id: cl.nextHistoryId++,
    week: s.week || 0,
    year: sd.year,
    kind: entry.kind || "event",
    title: String(entry.title || "Corporate Update"),
    detail: String(entry.detail || ""),
    cost: Math.round(Number(entry.cost) || 0),
    moraleDelta: round1(entry.moraleDelta || 0),
    scale: entry.scale || null,
    communication: entry.communication || null,
  };
  cl.history.unshift(rec);
  if (cl.history.length > 400) cl.history.length = 400;
  return rec;
}

// Authoritative eligible direct employee count derived strictly from workforceSummary(s).
// Excludes unpaid founder (President) and excludes outsourced contractors.
export function eligibleBenefitsHeadcount(s) {
  const wf = workforceSummary(s);
  const departmentStaff = wf.departmentStaff || 0;
  const departmentHeads = wf.departmentHeads || 0;
  const executives = wf.executives || 0;
  const eligibleEmployees = departmentStaff + departmentHeads + executives;
  return {
    eligibleEmployees,
    departmentStaff,
    departmentHeads,
    executives,
    founderExcluded: wf.president || 1,
    contractorsExcluded: wf.outsourcedContractors || 0,
    totalEmployees: wf.totalEmployees || 1,
    totalWorkforce: wf.totalWorkforce || 1,
    officeTier: wf.officeTier,
    overcrowded: Boolean(wf.overcrowded),
    officeUtilizationPct: wf.officeUtilizationPct || 0,
  };
}

export function computeBenefitsSummary(s) {
  const cl = initCorporateLife(s);
  const hc = eligibleBenefitsHeadcount(s);
  const enabled = isCorporateLifeEnabled(s) && !s.rules?.noOpex;

  let rawWeekly = 0;
  let moraleTargetBonus = 0;
  let retentionBonus = 0;
  let reputationBonus = 0;
  let satisfactionBonus = 0;
  let activeCount = 0;
  const cultureDrift = {};

  const policies = BENEFIT_POLICIES.map((p) => {
    const tierId = cl.benefits[p.id] || "none";
    const tier = p.tiers.find((t) => t.id === tierId) || p.tiers[0];
    const perEmp = tier.weeklyPerEmployee || 0;
    const weeklyRaw = enabled && hc.eligibleEmployees > 0 ? perEmp * hc.eligibleEmployees : 0;
    const weeklyCost = weeklyRaw > 0 ? Math.max(1, Math.round(weeklyRaw)) : 0;
    if (tier.id !== "none") {
      activeCount++;
      moraleTargetBonus += tier.moraleTarget || 0;
      retentionBonus += tier.retentionBonus || 0;
      reputationBonus += tier.reputationBonus || 0;
      satisfactionBonus += tier.satisfactionBonus || 0;
      addEffectBag(cultureDrift, tier.cultureDrift);
    }
    rawWeekly += weeklyRaw;
    return {
      id: p.id,
      name: p.name,
      description: p.description,
      isEquity: Boolean(p.isEquity),
      tierId: tier.id,
      tierLabel: tier.label,
      weeklyPerEmployee: perEmp,
      weeklyCost,
      annualCost: weeklyCost * 52,
      poolPct: tier.poolPct || 0,
      moraleTarget: tier.moraleTarget || 0,
      retentionBonus: tier.retentionBonus || 0,
      reputationBonus: tier.reputationBonus || 0,
      satisfactionBonus: tier.satisfactionBonus || 0,
    };
  });

  // Strict $0 guarantee for 0 direct employees or disabled Corporate Life
  const weeklyCost = enabled && hc.eligibleEmployees > 0 && rawWeekly > 0
    ? Math.max(1, Math.round(rawWeekly))
    : 0;

  const own = s.ownership;
  const empHolder = own?.shareholders?.find((h) => h.category === "Employee" && h.name === "Employee Option Pool");
  const currentOptionPoolPct = empHolder && own.totalShares > 0
    ? Math.round((empHolder.shares / own.totalShares) * 10000) / 100
    : 0;

  return {
    enabled,
    headcount: hc,
    activeCount,
    weeklyCost,
    annualCost: weeklyCost * 52,
    moraleTargetBonus: Math.min(20, moraleTargetBonus),
    retentionBonus: Math.min(18, round1(retentionBonus)),
    reputationBonus: Math.min(22, reputationBonus),
    satisfactionBonus: Math.min(6, satisfactionBonus),
    cultureDrift,
    currentOptionPoolPct,
    policies,
  };
}

function syncEmployeeOptionPool(s, targetPoolPct) {
  const cl = initCorporateLife(s);
  const o = initOwnership(s);
  const pct = clampNum(targetPoolPct, 0, 15);
  if (pct <= 0) {
    cl.equityPoolPct = 0;
    return { issuedShares: 0, poolPct: computeBenefitsSummary(s).currentOptionPoolPct, frozen: true };
  }

  let holder = o.shareholders.find((h) => h.category === "Employee" && h.name === "Employee Option Pool");
  const curPct = holder && o.totalShares > 0 ? (holder.shares / o.totalShares) * 100 : 0;
  if (curPct >= pct - 0.05) {
    cl.equityPoolPct = round1(curPct);
    return { issuedShares: 0, poolPct: round1(curPct), alreadyFunded: true };
  }

  const deltaPct = pct - curPct;
  if (!s.rules?.noInvestorPressure) {
    const founderNow = capTable(s).founderPct;
    const projectedFounder = founderNow * ((100 - pct) / Math.max(1, 100 - curPct));
    check(projectedFounder >= 5, "Expanding the Employee Option Pool would dilute founder equity below 5%");
  }

  if (!holder) {
    const res = issueNewShares(s, {
      name: "Employee Option Pool",
      category: "Employee",
      targetPct: pct,
      investedAmount: 0,
      round: "Employee Equity Incentive Pool",
    });
    cl.equityPoolPct = pct;
    return { issuedShares: res.newShares, poolPct: res.postPct, created: true };
  }

  // Top up existing Employee Option Pool cleanly without creating a duplicate shareholder row
  const curShares = holder.shares;
  const totalShares = o.totalShares;
  const needed = Math.max(
    1,
    Math.round(((pct / 100) * totalShares - curShares) / (1 - pct / 100)),
  );
  o.totalShares += needed;
  holder.shares += needed;
  syncCorporateEquity(s);
  const postPct = Math.round((holder.shares / o.totalShares) * 10000) / 100;
  cl.equityPoolPct = postPct;
  return { issuedShares: needed, poolPct: postPct, expanded: true };
}

export function setBenefitPolicy(s, { policyId, tierId }) {
  const cl = initCorporateLife(s);
  check(isCorporateLifeEnabled(s), "Corporate Life is disabled in Sandbox Controls");
  const spec = BENEFIT_POLICY_MAP[policyId];
  check(spec, "Select a valid benefit policy");
  const tier = spec.tiers.find((t) => t.id === tierId);
  check(tier, "Select a valid benefit tier");

  const prevTierId = cl.benefits[policyId] || "none";
  if (prevTierId === tier.id) {
    return { policyId, tierId: tier.id, changed: false, summary: computeBenefitsSummary(s) };
  }

  let equitySync = null;
  if (spec.isEquity) {
    equitySync = syncEmployeeOptionPool(s, tier.poolPct || 0);
  }

  const beforeCulture = snapshotCulture(cl);
  cl.benefits[policyId] = tier.id;
  if (tier.cultureDrift) applyCultureDelta(cl, tier.cultureDrift, 4);
  recordCultureShift(s, {
    source: "benefit",
    title: spec.name + " · " + tier.label,
    before: beforeCulture,
  });
  const summary = computeBenefitsSummary(s);
  recordCorporateLifeHistory(s, {
    kind: "benefit",
    title: "Benefit Policy Updated · " + spec.name,
    detail:
      "Set to " +
      tier.label +
      " (" +
      summary.headcount.eligibleEmployees +
      " eligible direct employees · " +
      money(summary.weeklyCost) +
      "/wk total benefits)" +
      (equitySync?.issuedShares ? " · Option pool synced at " + equitySync.poolPct + "%" : ""),
    cost: 0,
    moraleDelta: 0,
  });

  return { policyId, tierId: tier.id, changed: true, equitySync, summary };
}

export function getVenueAndHrModifiers(s) {
  const op = ensureOpexState(s);
  const deptFx = departmentOperationalEffects(s);
  const hrEff = deptFx.byDept?.hr?.effectiveness || 0;
  const hrDiscount = Math.round(hrEff * 0.3 * 1000) / 1000; // up to 30% planning overhead reduction

  const assets = (s.realEstate?.assets || []).filter((a) => a.status !== "Building");
  const hasScreeningTheater = assets.some((a) => a.type === "screening_theater");
  const hasCampusFacility = assets.some((a) =>
    ["intl_campus", "backlot", "backlot_ranch", "soundstage", "studio_lot", "hollywood_studios_lot"].includes(a.type),
  );
  const officeTier = op.officeTier || "shared";

  let campusVenueDiscount = 0;
  if (officeTier === "worldwide_hq" || officeTier === "global_campus") campusVenueDiscount = 0.45;
  else if (officeTier === "campus_hq") campusVenueDiscount = 0.35;
  else if (officeTier === "studio_hq" || hasCampusFacility) campusVenueDiscount = 0.25;

  return {
    hrEffectiveness: hrEff,
    hrDiscount,
    hasScreeningTheater,
    hasCampusFacility,
    officeTier,
    campusVenueDiscount,
  };
}

export function getEventDiminishingReturns(s) {
  const cl = initCorporateLife(s);
  const now = s.week || 0;
  const in26 = cl.recentEventWeeks.filter((w) => now - w < 26);
  const in13 = in26.filter((w) => now - w < 13);
  const multByCount = [1.0, 0.75, 0.5, 0.25];
  const multiplier = multByCount[Math.min(in13.length, multByCount.length - 1)];
  return {
    recent26Count: in26.length,
    recent13Count: in13.length,
    maxPer26Weeks: MAX_EVENTS_PER_26_WEEKS,
    atCap: in26.length >= MAX_EVENTS_PER_26_WEEKS,
    multiplier,
  };
}

function getEligibleFilmsForEvent(s, eventId) {
  const films = (s.films || []).filter((f) => f && f.stage !== "Cancelled");
  if (eventId === "private_screening" || eventId === "wrap_party") {
    return films.filter((f) => ["Post", "Scheduled", "In theaters", "Streaming", "Library"].includes(f.stage));
  }
  if (eventId === "premiere_celebration") {
    return films.filter((f) => ["In theaters", "Streaming", "Library"].includes(f.stage) || (f.release != null && f.release <= (s.week || 0)));
  }
  return [];
}

export function checkEventEligibility(s, eventId) {
  const cl = initCorporateLife(s);
  const spec = CORPORATE_EVENT_MAP[eventId];
  if (!spec) return { eligible: false, reason: "Unknown event" };
  if (!isCorporateLifeEnabled(s)) return { eligible: false, reason: "Corporate Life is disabled in Sandbox Controls" };

  const hc = eligibleBenefitsHeadcount(s);
  const dr = getEventDiminishingReturns(s);
  const now = s.week || 0;

  const lastWeek = cl.eventCooldowns[eventId];
  if (lastWeek != null && now - lastWeek < spec.cooldownWeeks) {
    const remaining = spec.cooldownWeeks - (now - lastWeek);
    return { eligible: false, reason: "On cooldown (" + remaining + " wks remaining)", cooldownRemaining: remaining };
  }
  if (dr.atCap) {
    return {
      eligible: false,
      reason: "Event fatigue cap reached (max " + MAX_EVENTS_PER_26_WEEKS + " events per 26 weeks)",
      atCap: true,
    };
  }

  const weekOfYear = (now % 52) + 1;
  if (eventId === "holiday_party") {
    if (weekOfYear < 45 && weekOfYear > 1) {
      return { eligible: false, reason: "Seasonal window: available weeks 45–52 or week 1 (currently week " + weekOfYear + ")" };
    }
  }
  if (eventId === "private_screening" || eventId === "wrap_party" || eventId === "premiere_celebration") {
    const eligibleFilms = getEligibleFilmsForEvent(s, eventId);
    if (eligibleFilms.length === 0) {
      return {
        eligible: false,
        reason: eventId === "premiere_celebration"
          ? "Requires at least one released studio film"
          : "Requires at least one wrapped or released studio film",
      };
    }
  }
  if (eventId === "executive_retreat") {
    if (hc.executives + hc.departmentHeads < 1) {
      return { eligible: false, reason: "Requires at least 1 hired executive or automatic department VP" };
    }
  }
  if (eventId === "employee_appreciation" || eventId === "family_day") {
    if (hc.eligibleEmployees < 1) {
      return { eligible: false, reason: "Requires at least 1 direct employee" };
    }
  }
  if (eventId === "company_anniversary") {
    if (now < 52) {
      return { eligible: false, reason: "Available after completing Year 1 (week 52+)" };
    }
  }
  if (eventId === "internal_awards") {
    if (hc.eligibleEmployees < 5) {
      return { eligible: false, reason: "Requires at least 5 direct employees" };
    }
  }
  if (eventId === "studio_open_house") {
    const hasFacility = (s.realEstate?.assets || []).some((a) => a.status !== "Building");
    if (hc.officeTier === "garage" && !hasFacility) {
      return { eligible: false, reason: "Requires an office beyond Garage/Home Office or a studio facility" };
    }
  }

  return { eligible: true, reason: null, eligibleFilms: getEligibleFilmsForEvent(s, eventId) };
}

export function quoteCorporateEvent(s, { eventId, scale = "standard" }) {
  const spec = CORPORATE_EVENT_MAP[eventId];
  check(spec, "Select a valid corporate event");
  const sc = EVENT_SCALES[scale] || EVENT_SCALES.standard;
  const hc = eligibleBenefitsHeadcount(s);
  const mods = getVenueAndHrModifiers(s);
  const dr = getEventDiminishingReturns(s);
  const elig = checkEventEligibility(s, eventId);

  const attendees = spec.leadershipOnly
    ? Math.max(1, hc.executives + hc.departmentHeads + 1)
    : Math.max(1, hc.totalEmployees); // Founder + direct staff (excludes outsourced contractors)

  // Venue discount: Screening Theater gives big discount on Private Film Screening & Premiere Celebration
  let venueDiscount = mods.campusVenueDiscount;
  let venueDiscountReason = venueDiscount > 0 ? "Studio Campus / HQ" : null;
  if (mods.hasScreeningTheater && eventId === "private_screening") {
    venueDiscount = Math.max(venueDiscount, 0.65);
    venueDiscountReason = "Owned/Leased Screening Theater (-65%)";
  } else if (mods.hasScreeningTheater && eventId === "premiere_celebration") {
    venueDiscount = Math.max(venueDiscount, 0.35);
    venueDiscountReason = "Owned/Leased Screening Theater (-35%)";
  }

  const rawVenue = spec.baseVenueCost * sc.costMult;
  const venueCost = rawVenue * (1 - venueDiscount);
  const cateringAttendanceCost = attendees * spec.perAttendeeCost * sc.costMult;
  const subtotal = venueCost + cateringAttendanceCost;
  const totalAfterHr = subtotal * (1 - mods.hrDiscount);
  const totalCost = Math.max(1, Math.round(totalAfterHr));

  const effMult = sc.impactMult * dr.multiplier;
  const moraleGain = round1(spec.moraleGain * effMult);
  const satisfactionGain = round1(spec.satisfactionGain * effMult);
  const reputationGain = round1(spec.reputationGain * effMult);
  const leadershipGain = round1(spec.leadershipGain * effMult);
  const cultureDelta = {};
  for (const [trait, amount] of Object.entries(spec.cultureDelta || {})) {
    cultureDelta[trait] = round1(amount * effMult);
  }
  const venueLabel = venueDiscountReason
    || (mods.campusVenueDiscount > 0 ? "Studio campus / HQ" : "Off-lot venue");

  return {
    eventId: spec.id,
    eventName: spec.name,
    category: spec.category,
    scale: sc.id,
    scaleLabel: sc.label,
    attendees,
    eligible: elig.eligible,
    ineligibleReason: elig.reason,
    eligibleFilms: elig.eligibleFilms || [],
    venueCost: Math.round(venueCost),
    attendanceCost: Math.round(cateringAttendanceCost),
    venueDiscountPct: Math.round(venueDiscount * 100),
    venueDiscountReason,
    venueLabel,
    hrDiscountPct: Math.round(mods.hrDiscount * 100),
    diminishingMultiplier: dr.multiplier,
    recent26Count: dr.recent26Count,
    totalCost,
    projected: {
      moraleGain,
      satisfactionGain,
      reputationGain,
      leadershipGain,
      cultureDelta,
    },
  };
}

export function hostCorporateEvent(s, { eventId, scale = "standard", filmId }, pay, availableCash) {
  const cl = initCorporateLife(s);
  const op = ensureOpexState(s);
  const spec = CORPORATE_EVENT_MAP[eventId];
  check(spec, "Select a valid corporate event");
  const sc = EVENT_SCALES[scale] || EVENT_SCALES.standard;

  const quote = quoteCorporateEvent(s, { eventId, scale: sc.id });
  check(quote.eligible, quote.ineligibleReason || "Event is not currently eligible");
  if (availableCash != null && !s.rules?.unlimited && !s.rules?.solvent) {
    check(availableCash >= quote.totalCost, "Insufficient available cash (" + money(quote.totalCost) + " required)");
  }

  let selectedFilm = null;
  if (quote.eligibleFilms.length > 0) {
    if (filmId != null && filmId !== "") {
      selectedFilm = quote.eligibleFilms.find((f) => String(f.id) === String(filmId)) || quote.eligibleFilms[0];
    } else {
      selectedFilm = quote.eligibleFilms[quote.eligibleFilms.length - 1];
    }
  }

  // Single authoritative ledger charge (never double-charged)
  pay(s, null, "Operating Expenses · Corporate Events · " + spec.name, -quote.totalCost, true);

  // Apply morale, satisfaction, reputation, leadership, and organic culture shifts
  // NOTE: Private Film Screening strictly affects employee morale/culture ONLY — never film quality, critics, audience, or BO forecast.
  const prevMorale = op.morale;
  op.morale = clampNum(round1(op.morale + quote.projected.moraleGain), 20, 100);
  const actualMoraleDelta = round1(op.morale - prevMorale);

  cl.workforceSatisfaction = clampNum(round1(cl.workforceSatisfaction + quote.projected.satisfactionGain), 10, 100);
  cl.employerReputation = clampNum(round1(cl.employerReputation + quote.projected.reputationGain), 10, 100);
  cl.leadershipConfidence = clampNum(round1(cl.leadershipConfidence + quote.projected.leadershipGain), 10, 100);

  const beforeCulture = snapshotCulture(cl);
  const effMult = sc.impactMult * quote.diminishingMultiplier;
  for (const [trait, delta] of Object.entries(spec.cultureDelta || {})) {
    if (typeof cl.culture[trait] === "number") {
      cl.culture[trait] = clampNum(round1(cl.culture[trait] + delta * effMult), 10, 100);
    }
  }
  recordCultureShift(s, {
    source: "event",
    title: spec.name + " (" + sc.label + ")",
    before: beforeCulture,
  });

  const now = s.week || 0;
  cl.eventCooldowns[spec.id] = now;
  cl.recentEventWeeks.push(now);
  cl.recentEventWeeks = cl.recentEventWeeks.filter((w) => now - w < 26);
  cl.eventsHostedTotal += 1;
  cl.totalEventSpend += quote.totalCost;

  const filmNote = selectedFilm ? ' · Featuring "' + selectedFilm.title + '"' : "";
  const drNote = quote.diminishingMultiplier < 1 ? " · Diminishing returns (" + Math.round(quote.diminishingMultiplier * 100) + "%)" : "";
  const histEntry = recordCorporateLifeHistory(s, {
    kind: "event",
    title: spec.name + " (" + sc.label + ")" + filmNote,
    detail:
      quote.attendees +
      " attendees · Cost " +
      money(quote.totalCost) +
      " · Morale +" +
      actualMoraleDelta +
      (spec.internalScreening ? " · Internal screening only (no film score impact)" : "") +
      drNote,
    cost: quote.totalCost,
    moraleDelta: actualMoraleDelta,
    scale: sc.label,
  });

  news(
    s,
    s.studio +
      " hosted a " +
      sc.label.toLowerCase() +
      " " +
      spec.name +
      filmNote +
      " (" +
      quote.attendees +
      " attendees, " +
      money(quote.totalCost) +
      ").",
  );

  return { quote, moraleDelta: actualMoraleDelta, historyEntry: histEntry, filmTitle: selectedFilm?.title || null };
}

// Compute restructuring communication mitigation factor (0..0.60) scaled by HR & hired executives.
export function computeRestructuringCommMitigation(s, modeId = "none") {
  const mode = COMMUNICATION_MODE_MAP[modeId] || COMMUNICATION_MODE_MAP.none;
  if (mode.id === "none" || !isCorporateLifeEnabled(s)) {
    return {
      mode,
      mitigationPct: 0,
      cost: 0,
      hrEffectiveness: 0,
      execCount: 0,
    };
  }
  const hc = eligibleBenefitsHeadcount(s);
  const deptFx = departmentOperationalEffects(s);
  const hrEff = deptFx.byDept?.hr?.effectiveness || 0;
  const execFactor = Math.min(1, (hc.executives + hc.departmentHeads) / 5);
  const mitigation = clampNum(
    mode.baseMitigation + mode.hrBonus * hrEff + mode.execBonus * execFactor,
    0,
    0.6,
  );
  const rawCost = hc.eligibleEmployees > 0 ? mode.baseCost + hc.eligibleEmployees * mode.perEmployeeCost : 0;
  const cost = rawCost > 0 ? Math.max(1, Math.round(rawCost)) : 0;
  return {
    mode,
    mitigationPct: Math.round(mitigation * 100),
    mitigation,
    cost,
    hrEffectiveness: hrEff,
    execCount: hc.executives + hc.departmentHeads,
  };
}

// Called ONCE by opex.js during restructuring/layoffs/suspension so morale penalty is modified cleanly once (no double penalty).
export function applyRestructuringCommunication(s, { modeId, baseMoraleDrop, actionSummary }, pay) {
  const cl = initCorporateLife(s);
  const chosenId = modeId && COMMUNICATION_MODE_MAP[modeId] ? modeId : (cl.pendingRestructuringComm || "none");
  const info = computeRestructuringCommMitigation(s, chosenId);
  const baseDrop = Math.max(0, Number(baseMoraleDrop) || 0);
  const mitigatedDrop = Math.max(0, Math.round(baseDrop * (1 - (info.mitigation || 0))));

  if (info.cost > 0 && typeof pay === "function") {
    pay(s, null, "Operating Expenses · Corporate Communications · " + info.mode.label, -info.cost, true);
  }

  if (isCorporateLifeEnabled(s)) {
    cl.leadershipConfidence = clampNum(round1(cl.leadershipConfidence + (info.mode.leadershipDelta || 0)), 10, 100);
    recordCorporateLifeHistory(s, {
      kind: "restructuring",
      title: "Restructuring Communication · " + info.mode.label,
      detail:
        actionSummary +
        " · Morale impact -" +
        mitigatedDrop +
        (baseDrop > mitigatedDrop ? " (mitigated from -" + baseDrop + " via " + info.mode.label + ")" : ""),
      cost: info.cost,
      moraleDelta: -mitigatedDrop,
      communication: info.mode.label,
    });
  }

  return {
    modeId: info.mode.id,
    modeLabel: info.mode.label,
    baseMoraleDrop: baseDrop,
    adjustedMoraleDrop: mitigatedDrop,
    mitigationPct: info.mitigationPct,
    cost: info.cost,
  };
}

export function issueCorporateCommunication(s, { modeId = "town_hall", topic = "Studio Strategy & Milestone Update" }, pay) {
  const cl = initCorporateLife(s);
  const op = ensureOpexState(s);
  check(isCorporateLifeEnabled(s), "Corporate Life is disabled in Sandbox Controls");
  const mode = COMMUNICATION_MODE_MAP[modeId];
  check(mode, "Select a valid communication channel");
  const cleanTopic = String(topic || "Studio Update").trim().slice(0, 120) || "Studio Update";

  const info = computeRestructuringCommMitigation(s, mode.id);
  if (info.cost > 0 && typeof pay === "function") {
    pay(s, null, "Operating Expenses · Corporate Communications · " + mode.label, -info.cost, true);
  }

  const moraleBoost = mode.id === "none" ? 0 : Math.min(3, Math.max(1, Math.round(1 + info.hrEffectiveness * 2)));
  if (moraleBoost > 0) {
    op.morale = clampNum(round1(op.morale + moraleBoost), 20, 100);
  }
  cl.leadershipConfidence = clampNum(round1(cl.leadershipConfidence + (mode.leadershipDelta || 0)), 10, 100);
  const beforeCulture = snapshotCulture(cl);
  applyCultureDelta(cl, COMMUNICATION_CULTURE_DELTA[mode.id] || {});
  recordCultureShift(s, {
    source: "communication",
    title: mode.label + " · " + cleanTopic,
    before: beforeCulture,
  });

  const entry = recordCorporateLifeHistory(s, {
    kind: "communication",
    title: mode.label + " · " + cleanTopic,
    detail:
      "Internal communication issued via " +
      mode.label +
      (info.cost > 0 ? " (Cost " + money(info.cost) + ")" : " ($0 cost)") +
      (moraleBoost > 0 ? " · Morale +" + moraleBoost : ""),
    cost: info.cost,
    moraleDelta: moraleBoost,
    communication: mode.label,
  });

  return { mode: mode.label, topic: cleanTopic, cost: info.cost, moraleDelta: moraleBoost, historyEntry: entry };
}

export function setDefaultRestructuringCommunication(s, { modeId }) {
  const cl = initCorporateLife(s);
  check(COMMUNICATION_MODE_MAP[modeId], "Select a valid restructuring communication mode");
  cl.pendingRestructuringComm = modeId;
  return { modeId, label: COMMUNICATION_MODE_MAP[modeId].label };
}

export function computeCultureProfileLabel(culture) {
  return computeCultureArchetype(culture).name;
}

export function setCultureInitiative(s, { initiativeId, enabled }) {
  const cl = initCorporateLife(s);
  check(isCorporateLifeEnabled(s), "Corporate Life is disabled in Sandbox Controls");
  const spec = CULTURE_INITIATIVE_MAP[initiativeId];
  check(spec, "Select a valid culture initiative");
  const next = enabled === true || enabled === "true" || enabled === "1" || enabled === 1 || enabled === "on";
  const prev = Boolean(cl.cultureInitiatives[spec.id]);
  if (prev === next) {
    return { initiativeId: spec.id, enabled: next, changed: false, summary: computeCultureInitiativesSummary(s) };
  }
  cl.cultureInitiatives[spec.id] = next;
  const beforeCulture = snapshotCulture(cl);
  if (next) applyCultureDelta(cl, spec.weeklyCulture, 2);
  else applyCultureDelta(cl, spec.weeklyCulture, -1);
  recordCultureShift(s, {
    source: "initiative",
    title: (next ? "Enabled " : "Ended ") + spec.name,
    before: beforeCulture,
  });
  const summary = computeCultureInitiativesSummary(s);
  recordCorporateLifeHistory(s, {
    kind: "initiative",
    title: (next ? "Culture Initiative Enabled · " : "Culture Initiative Ended · ") + spec.name,
    detail:
      spec.tradeoff +
      (next ? " · Weekly cost " + money(summary.initiatives.find((row) => row.id === spec.id)?.weeklyCost || 0) : " · Weekly cost $0"),
    cost: 0,
    moraleDelta: 0,
  });
  return { initiativeId: spec.id, enabled: next, changed: true, summary };
}

export function computeCorporateLifeSummary(s) {
  const cl = initCorporateLife(s);
  const op = ensureOpexState(s);
  const ben = computeBenefitsSummary(s);
  const hc = ben.headcount;
  const deptFx = departmentOperationalEffects(s);
  const hrEff = deptFx.byDept?.hr?.effectiveness || 0;
  const dr = getEventDiminishingReturns(s);
  const mods = getVenueAndHrModifiers(s);

  const cultureFx = cultureSimulationEffects(s);
  const archetype = computeCultureArchetype(cl.culture);
  const initiatives = computeCultureInitiativesSummary(s);
  const morale = round1(op.morale ?? 85);
  const satisfaction = round1(cl.workforceSatisfaction);
  const employerReputation = round1(cl.employerReputation);
  const leadershipConfidence = round1(cl.leadershipConfidence);
  const turnoverPct = round1(cl.annualizedTurnoverPct);
  const retentionPct = round1(100 - turnoverPct);
  const profileLabel = archetype.name;

  // Positive & Negative Drivers
  const positiveDrivers = [];
  const negativeDrivers = [];
  if (morale >= 80) positiveDrivers.push("Strong studio morale (" + morale + "/100)");
  else if (morale < 65) negativeDrivers.push("Depressed employee morale (" + morale + "/100)");

  if (ben.activeCount >= 3) positiveDrivers.push(ben.activeCount + " active benefit programs (+" + ben.retentionBonus + "% retention lift)");
  else if (hc.eligibleEmployees >= 5 && ben.activeCount === 0) negativeDrivers.push("No employee benefit policies configured for " + hc.eligibleEmployees + " direct staff");
  if (initiatives.activeCount > 0) {
    positiveDrivers.push(initiatives.activeCount + " culture initiative(s) active (" + money(initiatives.weeklyCost) + "/wk)");
  }
  if (cultureFx.enabled && cultureFx.retentionLiftPct > 0.4) {
    positiveDrivers.push("Collaborative Warmth is lifting retention by " + signedPts(cultureFx.retentionLiftPct) + "%");
  } else if (cultureFx.enabled && cultureFx.retentionLiftPct < -0.4) {
    negativeDrivers.push("Low Collaborative Warmth is weighing on retention (" + signedPts(cultureFx.retentionLiftPct) + "%)");
  }

  if (hrEff >= 0.45) positiveDrivers.push("Effective HR department (" + Math.round(hrEff * 100) + "% effectiveness, -" + Math.round(mods.hrDiscount * 100) + "% event overhead)");
  else if (hc.eligibleEmployees >= 15 && hrEff < 0.2) negativeDrivers.push("Understaffed HR department relative to " + hc.eligibleEmployees + " direct employees");

  if (hc.overcrowded) negativeDrivers.push("Office overcrowding (" + hc.officeUtilizationPct + "% seat utilization)");
  else if (hc.eligibleEmployees > 0) positiveDrivers.push("Comfortable workspace utilization (" + hc.officeUtilizationPct + "%)");

  if (mods.hasScreeningTheater) positiveDrivers.push("Screening & Premiere Theater reduces internal screening venue costs (-65%)");
  if (dr.recent26Count > 0 && !dr.atCap) positiveDrivers.push(dr.recent26Count + " corporate event(s) hosted in the last 26 weeks");
  if (dr.atCap) negativeDrivers.push("Event fatigue cap reached (" + dr.recent26Count + "/" + MAX_EVENTS_PER_26_WEEKS + " in 26 weeks)");

  const recentLayoffs = (op.restructuringLog || []).filter((r) => (s.week || 0) - (r.week || 0) < 26 && r.type === "Layoffs");
  if (recentLayoffs.length > 0) negativeDrivers.push(recentLayoffs.length + " recent layoff/downsizing event(s) weighing on sentiment");

  // Actionable HR / Executive Recommendations
  const recommendations = [];
  if (hc.eligibleEmployees === 0) {
    recommendations.push("Solo founder studio: benefits cost $0/wk. Hire direct department staff or executives when ready to build out studio culture and benefits.");
  } else {
    if (ben.activeCount === 0) recommendations.push("Enable foundational Health Insurance, Parental Leave, or PTO in Benefits to improve retention and employer reputation.");
    if (initiatives.activeCount === 0) recommendations.push("Turn on a Culture Initiative if you want a lasting weekly identity trade-off, not just one-off events.");
    if (morale < 75 && !dr.atCap) recommendations.push("Host a Town Hall or Employee Appreciation Day to restore morale and leadership confidence.");
    if (hc.overcrowded) recommendations.push("Upgrade Office Tier in OpEx & Restructuring or shift eligible departments to Hybrid/Remote to relieve overcrowding.");
    if (hc.eligibleEmployees >= 15 && hrEff < 0.35) recommendations.push("Staff the HR department to reduce event overhead, accelerate morale recovery, and strengthen restructuring communications.");
    if (recommendations.length === 0) recommendations.push("Workforce indicators are healthy. Maintain steady engagement and review benefits annually as headcount grows.");
  }

  return {
    enabled: isCorporateLifeEnabled(s),
    morale,
    workforceSatisfaction: satisfaction,
    employerReputation,
    leadershipConfidence,
    annualizedTurnoverPct: turnoverPct,
    retentionPct,
    profileLabel,
    culture: { ...cl.culture },
    archetype,
    initiatives,
    cultureShifts: cl.cultureShifts.slice(0, 8),
    headcount: hc,
    benefits: ben,
    diminishingReturns: dr,
    modifiers: mods,
    positiveDrivers,
    negativeDrivers,
    recommendations,
    pendingRestructuringComm: cl.pendingRestructuringComm,
    trendSnapshots: cl.trendSnapshots,
    historyCount: cl.history.length,
    cultureEffects: cultureFx,
  };
}

// Weekly simulation tick: gradual organic culture evolution, satisfaction/retention/reputation sync, quarterly/annual trend snapshots.
// NOTE: Benefits OpEx is charged ONCE inside opexWeek(s, pay) via computeOpexBreakdown — NEVER charged a second time here!
export function corporateLifeWeek(s) {
  const cl = initCorporateLife(s);
  if (!isCorporateLifeEnabled(s)) return;

  const op = ensureOpexState(s);
  const ben = computeBenefitsSummary(s);
  const hc = ben.headcount;
  const deptFx = departmentOperationalEffects(s);
  const hrEff = deptFx.byDept?.hr?.effectiveness || 0;
  const initiatives = computeCultureInitiativesSummary(s);
  const cultureFx = cultureSimulationEffects(s);

  // Prune old event timestamps beyond 26 weeks
  const now = s.week || 0;
  cl.recentEventWeeks = cl.recentEventWeeks.filter((w) => now - w < 26);

  if (ben.weeklyCost > 0) {
    cl.totalBenefitsSpend += ben.weeklyCost;
  }
  if (initiatives.weeklyCost > 0) {
    cl.totalInitiativeSpend += initiatives.weeklyCost;
  }

  // Target satisfaction & employer reputation driven organically by authoritative morale, benefits, workspace, and HR
  const crowdPenalty = hc.overcrowded ? 10 : 0;
  const targetSatisfaction = clampNum(
    op.morale * 0.65 + 22 + ben.moraleTargetBonus * 0.8 + (ben.satisfactionBonus || 0) + hrEff * 8 - crowdPenalty + (cultureFx.satisfactionBonus || 0),
    15,
    99,
  );
  cl.workforceSatisfaction = clampNum(round1(cl.workforceSatisfaction + (targetSatisfaction - cl.workforceSatisfaction) * 0.12), 10, 100);

  const targetRep = clampNum(
    50 + (op.morale - 65) * 0.45 + ben.reputationBonus + hrEff * 10 - crowdPenalty * 0.5,
    15,
    99,
  );
  cl.employerReputation = clampNum(round1(cl.employerReputation + (targetRep - cl.employerReputation) * 0.08), 10, 100);

  const targetLead = clampNum(
    55 + (op.morale - 65) * 0.4 + Math.min(12, (hc.executives + hc.departmentHeads) * 2) + hrEff * 6,
    15,
    99,
  );
  cl.leadershipConfidence = clampNum(round1(cl.leadershipConfidence + (targetLead - cl.leadershipConfidence) * 0.08), 10, 100);

  // Annualized turnover rate (lower is better; 3%..42%)
  const targetTurnover = clampNum(
    22 - (op.morale - 50) * 0.18 - ben.retentionBonus * 0.55 - hrEff * 3.5 + (hc.overcrowded ? 4.5 : 0) - (cultureFx.retentionLiftPct || 0),
    3.0,
    42.0,
  );
  cl.annualizedTurnoverPct = clampNum(round1(cl.annualizedTurnoverPct + (targetTurnover - cl.annualizedTurnoverPct) * 0.12), 3.0, 42.0);

  // Gentle morale floor/ceiling support from active benefits (syncs with authoritative op.morale)
  if (hc.eligibleEmployees > 0 && ben.moraleTargetBonus > 0) {
    const softCap = Math.min(96, 85 + Math.round(ben.moraleTargetBonus * 0.5));
    if (op.morale < softCap) {
      op.morale = clampNum(round1(op.morale + 0.25), 20, 100);
    }
  }
  if (hc.eligibleEmployees > 0 && cultureFx.moraleRecoveryBonus) {
    if (cultureFx.moraleRecoveryBonus > 0 && op.morale < 92) {
      op.morale = clampNum(round1(op.morale + cultureFx.moraleRecoveryBonus * 0.35), 20, 100);
    } else if (cultureFx.moraleRecoveryBonus < 0 && op.morale > 40) {
      op.morale = clampNum(round1(op.morale + cultureFx.moraleRecoveryBonus * 0.2), 20, 100);
    }
  }

  // Organic multi-trait culture drift based on studio activity
  const activeFilms = (s.films || []).filter((f) => ["Development", "Prep", "Filming", "Post"].includes(f.stage)).length;
  const releasedCount = (s.films || []).filter((f) => f.release != null && f.release <= now).length;
  if (activeFilms > 0) {
    cl.culture.creativeAutonomy = clampNum(round1(cl.culture.creativeAutonomy + 0.08), 10, 100);
    cl.culture.executionDiscipline = clampNum(round1(cl.culture.executionDiscipline + (hc.departmentHeads > 0 ? 0.1 : 0.04)), 10, 100);
  }
  if (releasedCount >= 3) {
    cl.culture.highStakesAmbition = clampNum(round1(cl.culture.highStakesAmbition + 0.06), 10, 100);
  }
  if (ben.activeCount >= 2 && !hc.overcrowded) {
    cl.culture.collaborativeWarmth = clampNum(round1(cl.culture.collaborativeWarmth + 0.08), 10, 100);
  }
  if (ben.cultureDrift && hc.eligibleEmployees > 0) {
    applyCultureDelta(cl, ben.cultureDrift);
  }
  if (initiatives.activeCount > 0) {
    applyCultureDelta(cl, initiatives.weeklyCulture);
  }

  // Quarterly & Annual trend snapshots (every 13 weeks)
  if (now > 0 && now % 13 === 0) {
    const sd = simDate(s);
    const quarter = Math.min(4, Math.floor(((now - 1) % 52) / 13) + 1);
    cl.trendSnapshots.unshift({
      week: now,
      year: sd.year,
      quarter,
      morale: round1(op.morale),
      satisfaction: round1(cl.workforceSatisfaction),
      employerReputation: round1(cl.employerReputation),
      leadershipConfidence: round1(cl.leadershipConfidence),
      turnoverPct: round1(cl.annualizedTurnoverPct),
      eligibleEmployees: hc.eligibleEmployees,
      weeklyBenefitsCost: ben.weeklyCost,
    });
    if (cl.trendSnapshots.length > 40) cl.trendSnapshots.length = 40;

    if (now % 52 === 0) {
      recordCorporateLifeHistory(s, {
        kind: "annual_summary",
        title: sd.year + " Annual Workforce & Culture Summary",
        detail:
          hc.eligibleEmployees +
          " direct employees · Morale " +
          round1(op.morale) +
          "/100 · Satisfaction " +
          round1(cl.workforceSatisfaction) +
          "/100 · Turnover " +
          round1(cl.annualizedTurnoverPct) +
          "% · Profile: " +
          computeCultureProfileLabel(cl.culture),
        cost: 0,
        moraleDelta: 0,
      });
    }
  }
}

// Sandbox override helper for Corporate Life
export function configureSandboxCorporateLife(s, { enabled, morale, employerReputation, leadershipConfidence }) {
  check(s.mode === "Sandbox", "Corporate Life sandbox settings require Sandbox mode");
  const cl = initCorporateLife(s);
  const op = ensureOpexState(s);
  if (enabled !== undefined && enabled !== "") {
    const val = enabled === true || enabled === "true" || enabled === "1" || enabled === 1 || enabled === "on";
    cl.enabled = val;
    if (s.rules) s.rules.noCorporateLife = !val;
  }
  if (morale !== undefined && morale !== "") {
    op.morale = clampNum(Number(morale), 20, 100);
  }
  if (employerReputation !== undefined && employerReputation !== "") {
    cl.employerReputation = clampNum(Number(employerReputation), 10, 100);
  }
  if (leadershipConfidence !== undefined && leadershipConfidence !== "") {
    cl.leadershipConfidence = clampNum(Number(leadershipConfidence), 10, 100);
  }
  return {
    enabled: isCorporateLifeEnabled(s),
    morale: op.morale,
    employerReputation: cl.employerReputation,
    leadershipConfidence: cl.leadershipConfidence,
  };
}

export function corporateLifeAction(s, a, d, pay, availableCash) {
  switch (a) {
    case "hostCorporateEvent":
      hostCorporateEvent(
        s,
        { eventId: d.eventId || d.id, scale: d.scale || "standard", filmId: d.filmId },
        pay,
        availableCash,
      );
      return true;
    case "setBenefitPolicy":
      setBenefitPolicy(s, { policyId: d.policyId || d.id, tierId: d.tierId });
      return true;
    case "setCultureInitiative":
      setCultureInitiative(s, {
        initiativeId: d.initiativeId || d.id,
        enabled: d.enabled !== undefined ? d.enabled : d.id === "1" || d.on === true || d.on === "1",
      });
      return true;
    case "issueCorporateCommunication":
      issueCorporateCommunication(s, { modeId: d.modeId || "town_hall", topic: d.topic }, pay);
      return true;
    case "setDefaultRestructuringComm":
      setDefaultRestructuringCommunication(s, { modeId: d.modeId || d.id });
      return true;
    case "configureSandboxCorporateLife":
      configureSandboxCorporateLife(s, d);
      return true;
    default:
      return false;
  }
}
