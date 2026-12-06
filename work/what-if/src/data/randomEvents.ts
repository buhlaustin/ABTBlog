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
      "A indie podcast wants twenty minutes on your niche. Exposure or anxiety?",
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
      "Someone from high school texts like no time passed. You feel seventeen and thirty at once.",
    choices: [
      {
        id: "crush_catchup",
        label: "Catch up lightly; no fantasies",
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
];