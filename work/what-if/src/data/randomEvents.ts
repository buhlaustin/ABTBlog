import type { RandomEvent } from "@/engine/types";

export const RANDOM_EVENTS: RandomEvent[] = [
  {
    id: "flu_week",
    title: "Campus Flu Week",
    weight: 3,
    narrative:
      "Half your floor is sniffling. Classes still post attendance points. You hydrate aggressively.",
    prerequisites: [{ type: "monthMax", month: 48 }],
    choices: [
      {
        id: "flu_rest",
        label: "Rest and email professors",
        effects: { wellbeing: 8, education: -3 },
      },
      {
        id: "flu_push",
        label: "Attend anyway; sit in the back",
        effects: { education: 2, wellbeing: -8 },
      },
    ],
  },
  {
    id: "bike_upgrade",
    title: "Used Bike Deal",
    weight: 2,
    narrative:
      "A graduating senior sells a decent bike for the price of two burritos.",
    choices: [
      {
        id: "bike_buy",
        label: "Buy it; commute cheaper",
        effects: { money: -80, wellbeing: 6, growth: 2 },
      },
      {
        id: "bike_pass",
        label: "Keep walking",
        effects: { money: 10 },
      },
    ],
  },
  {
    id: "podcast_feature",
    title: "Podcast Invite",
    weight: 2,
    prerequisites: [{ type: "stat", key: "career", min: 40 }],
    narrative:
      "A local podcast wants twenty minutes on what you actually do all day. Exposure or anxiety?",
    choices: [
      {
        id: "pod_yes",
        label: "Record the episode",
        effects: { career: 6, social: 4, wellbeing: -2 },
      },
      {
        id: "pod_no",
        label: "Politely decline",
        effects: { wellbeing: 4 },
      },
    ],
  },
  {
    id: "old_crush_text",
    title: "Wrong Number Nostalgia",
    weight: 1,
    prerequisites: [{ type: "monthMin", month: 40 }],
    narrative:
      "Someone from high school texts like no time passed. For a second you're seventeen again.",
    choices: [
      {
        id: "crush_catchup",
        label: "Catch up for a few texts, then let it rest",
        effects: { social: 4, growth: 4 },
      },
      {
        id: "crush_ignore",
        label: "Leave it on read; protect your focus",
        effects: { wellbeing: 4, growth: 2 },
      },
    ],
  },
  {
    id: "bonus_check",
    title: "Unexpected Deposit",
    weight: 2,
    prerequisites: [{ type: "stat", key: "career", min: 35 }],
    narrative: "Payroll sends a modest bonus you didn't budget for.",
    choices: [
      {
        id: "bonus_save",
        label: "Move it to savings",
        effects: { money: 400, wellbeing: 4 },
      },
      {
        id: "bonus_treat",
        label: "Treat friends to dinner",
        effects: { money: 150, social: 8, wellbeing: 6 },
      },
    ],
  },
  {
    id: "roommate_conflict",
    title: "Thin Walls",
    weight: 2,
    prerequisites: [{ type: "monthMax", month: 40 }],
    narrative:
      "A 1 a.m. argument next door bleeds through the wall. {rm} knocks to see if you're okay.",
    choices: [
      {
        id: "conflict_earplugs",
        label: "Share earplugs; make tea",
        effects: { wellbeing: 4, social: 4 },
        npcEffects: { maya: { closeness: 6 } },
      },
      {
        id: "conflict_ra",
        label: "Report noise calmly to the RA",
        effects: { wellbeing: 2, growth: 4 },
      },
    ],
  },
  {
    id: "grant_email",
    title: "Small Grant Notice",
    weight: 1,
    prerequisites: [{ type: "anyFlag", ids: ["club_writing", "club_robotics"] }],
    narrative: "Student life forwards a $500 project micro-grant you forgot you applied for.",
    choices: [
      {
        id: "grant_spend",
        label: "Spend it on materials",
        effects: { money: 500, growth: 8, career: 4 },
      },
      {
        id: "grant_save",
        label: "Bank it for rent week",
        effects: { money: 500, wellbeing: 6 },
      },
    ],
  },
  {
    id: "burnout_weekend",
    title: "Empty Saturday",
    weight: 2,
    prerequisites: [{ type: "stat", key: "wellbeing", max: 50 }],
    narrative:
      "You wake up without plans and feel guilty about resting. The to-do list can wait one day.",
    choices: [
      {
        id: "burnout_rest",
        label: "Rest without earning it",
        effects: { wellbeing: 10, career: -3 },
      },
      {
        id: "burnout_hike",
        label: "Long hike, phone on silent",
        effects: { wellbeing: 12, growth: 4 },
      },
    ],
  },
  {
    id: "conference_talk",
    title: "Lightning Talk Slot",
    weight: 1,
    prerequisites: [{ type: "stat", key: "career", min: 55 }],
    narrative: "A meetup organizer needs a five-minute speaker tonight. No slide deck required.",
    choices: [
      {
        id: "lightning_yes",
        label: "Say yes; wing it with notes",
        effects: { career: 8, social: 4, wellbeing: -4 },
      },
      {
        id: "lightning_no",
        label: "Pass; network from the audience",
        effects: { social: 4, wellbeing: 2 },
      },
    ],
  },
  {
    id: "family_emergency",
    title: "Late-Night Call",
    weight: 1,
    prerequisites: [{ type: "monthMin", month: 36 }],
    narrative:
      "A relative is fine — but scared. They need someone calm on the phone, not a hero.",
    choices: [
      {
        id: "family_drive",
        label: "Drive home for the weekend",
        effects: { money: -150, wellbeing: -4, social: 6, growth: 6 },
        setFlags: ["family_showed_up"],
      },
      {
        id: "family_remote",
        label: "Stay on the phone; coordinate help",
        effects: { wellbeing: 4, growth: 8 },
      },
    ],
  },
  {
    id: "mentor_lunch",
    title: "Lunch with Prof. Ellis",
    weight: 1,
    prerequisites: [{ type: "npcCloseness", npcId: "ellis", min: 24 }],
    narrative:
      "Ellis buys sandwiches and asks what you're afraid of lately. Faculty gossip is off the record.",
    choices: [
      {
        id: "mentor_honest",
        label: "Answer honestly",
        effects: { growth: 10, wellbeing: 6 },
        npcEffects: { ellis: { closeness: 8, trust: 8 } },
      },
      {
        id: "mentor_deflect",
        label: "Keep it light",
        effects: { wellbeing: 2 },
      },
    ],
  },
  {
    id: "lost_wallet",
    title: "Lost Wallet Scare",
    weight: 1,
    narrative:
      "Your wallet is missing for an hour. It turns up in yesterday's jacket — but your heart doesn't know that yet.",
    choices: [
      {
        id: "wallet_budget",
        label: "Rebuild a tiny emergency buffer",
        effects: { money: -50, growth: 6, wellbeing: 4 },
      },
      {
        id: "wallet_shrug",
        label: "Shrug it off",
        effects: { wellbeing: -2 },
      },
    ],
  },
];
