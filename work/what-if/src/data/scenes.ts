import type { Scene } from "@/engine/types";

const collegeEarly = (month: number) => ({ type: "monthMax" as const, month });

export const SCENES: Scene[] = [
  {
    id: "orientation_day",
    title: "Orientation",
    location: "Marlowe University quad",
    narrative:
      "Heat radiates off the limestone steps. Upperclass volunteers shout directions over packing tape and parents crying in minivans. Someone hands you a lanyard the color of a storm cloud. Marlowe University is real now — not a brochure, not a promise in your inbox.",
    priority: 100,
    prerequisites: [{ type: "monthMin", month: 0 }],
    once: true,
    choices: [
      {
        id: "orient_social",
        label: "Join the icebreaker circle",
        detail: "Meet people before everyone settles into groups.",
        effects: { social: 8, wellbeing: 4 },
        npcEffects: { maya: { closeness: 6, status: "acquaintance" } },
        setFlags: ["orientation_social"],
        journalNote: "Started college by talking to strangers on purpose.",
      },
      {
        id: "orient_map",
        label: "Map campus alone with the paper schedule",
        detail: "Find the dining hall and your future mistakes quietly.",
        effects: { growth: 6, education: 4 },
        setFlags: ["orientation_solo"],
        journalNote: "Walked every quad corner before classes began.",
      },
      {
        id: "orient_help",
        label: "Help a family carry boxes into the dorm",
        detail: "Earn karma and a free granola bar.",
        effects: { wellbeing: 6, social: 4, money: -5 },
        npcEffects: { sam: { closeness: 8, status: "acquaintance" } },
        journalNote: "First Marlowe memory: elevator too slow, laughter too fast.",
      },
    ],
  },
  {
    id: "dorm_move_in",
    title: "Room 4B",
    location: "East Hall",
    narrative:
      "Your roommate {rm} has already claimed the desk by the window and labeled the mini-fridge shelves in painter's tape. \"I'm not obsessive,\" {rm_she} says, \"I just believe in boundaries.\" Through the cinderblock hallway you hear someone's speaker playing a song you will associate with this year forever.",
    priority: 95,
    prerequisites: [{ type: "sceneDone", sceneId: "orientation_day" }],
    once: true,
    npcFocus: ["maya"],
    choices: [
      {
        id: "dorm_talk",
        label: "Suggest a roommate dinner downtown",
        effects: { social: 6, money: -18, wellbeing: 5 },
        npcEffects: { maya: { closeness: 12, trust: 8, status: "friend" } },
        setFlags: ["maya_close"],
      },
      {
        id: "dorm_boundaries",
        label: "Set a quiet-hours plan upfront",
        effects: { wellbeing: 8, growth: 4 },
        npcEffects: { maya: { closeness: 4, trust: 10 } },
        setFlags: ["dorm_structured"],
      },
      {
        id: "dorm_party",
        label: "Accept Sam's invite to a hall welcome party",
        effects: { social: 10, education: -3, wellbeing: 3 },
        npcEffects: { sam: { closeness: 10, status: "friend" } },
        setFlags: ["party_early"],
        schedule: [{ id: "hangover_help", sceneId: "midterm_crunch", monthsLater: 2 }],
      },
    ],
  },
  {
    id: "first_week_classes",
    title: "Syllabus Week",
    location: "Humanities Building",
    narrative:
      "Prof. Ellis writes three words on the board: SPECIFIC. HONEST. KIND. Jordan leans over and whispers that 'kind' is doing a lot of work for a writing seminar. You have four courses, a meal plan you don't understand yet, and a campus map you keep folded in your back pocket so nobody sees you check it.",
    priority: 90,
    prerequisites: [{ type: "sceneDone", sceneId: "dorm_move_in" }],
    once: true,
    npcFocus: ["ellis", "jordan"],
    choices: [
      {
        id: "classes_front",
        label: "Sit front row in every lecture",
        effects: { education: 10, wellbeing: -2 },
        setFlags: ["academics_focus"],
        journalNote: "Committed to showing up visibly.",
      },
      {
        id: "classes_balance",
        label: "Block study hours like shifts",
        effects: { education: 6, wellbeing: 6, growth: 4 },
        setFlags: ["balanced_student"],
      },
      {
        id: "classes_skip_orientation_section",
        label: "Trade the optional review section for an afternoon in the stacks",
        effects: { growth: 8, education: 3 },
        setFlags: ["library_nerd"],
        npcEffects: { jordan: { closeness: 5 } },
      },
    ],
  },
  {
    id: "cafeteria_lunch",
    title: "The Lunch Line Pivot",
    location: "Marlowe Dining Hall",
    narrative:
      "The grilled cheese is either legendary or a felony depending on who you ask. Jordan waves you over to a table debating whether cities should ban cars. {rm} texts: \"Eating? Or hiding in the library again?\"",
    variants: [
      {
        when: [{"type": "flag", "id": "orientation_social"}],
        text: "Two people from the orientation icebreaker circle wave at you like you're old friends. It's been eight days.",
      },
      {
        when: [{"type": "flag", "id": "dorm_structured"}],
        text: "{rm}'s quiet-hours plan has made Room 4B weirdly peaceful; you probably owe {rm_him} a grilled cheese.",
      },
    ],
    priority: 85,
    prerequisites: [{ type: "sceneDone", sceneId: "first_week_classes" }],
    once: true,
    choices: [
      {
        id: "lunch_jordan",
        label: "Join Jordan's debate table",
        effects: { social: 6, education: 4, growth: 5 },
        npcEffects: { jordan: { closeness: 10, status: "friend" } },
        setFlags: ["jordan_friend"],
      },
      {
        id: "lunch_maya",
        label: "Eat with {rm} and tell {rm_him} how week one is really going",
        effects: { wellbeing: 8, social: 4 },
        npcEffects: { maya: { closeness: 8 } },
      },
      {
        id: "lunch_solo_book",
        label: "Eat alone with a novel and no guilt",
        effects: { wellbeing: 5, growth: 6 },
        setFlags: ["comfort_solo"],
      },
    ],
  },
  {
    id: "party_invitation",
    title: "Friday on Oak Street",
    location: "Off-campus house",
    narrative:
      "Sam's message is three voice notes long. Music leaks onto the sidewalk; someone is handing out sparkling water like it's contraband. You have an essay due Monday and a body that would like sleep.",
    priority: 80,
    prerequisites: [{ type: "sceneDone", sceneId: "cafeteria_lunch" }],
    once: true,
    choices: [
      {
        id: "party_go",
        label: "Go for one hour, then leave",
        effects: { social: 8, wellbeing: 2, education: -4 },
        npcEffects: { sam: { closeness: 6 } },
        setFlags: ["social_life"],
      },
      {
        id: "party_host",
        label: "Stay home; invite {rm} for tea and a movie",
        effects: { wellbeing: 10, social: 4 },
        npcEffects: { maya: { closeness: 10 } },
        setFlags: ["cozy_friday"],
      },
      {
        id: "party_study_group",
        label: "Turn it into a library study session with Jordan",
        effects: { education: 8, social: 4 },
        npcEffects: { jordan: { closeness: 8 } },
        setFlags: ["study_bond"],
      },
    ],
  },
  {
    id: "club_fair",
    title: "Club Fair Tent Row",
    location: "Student Union lawn",
    narrative:
      "Fold-out tables flap in the wind. A junior named Kit Halloran demos a shoebox-sized robot that delivers stickers and occasionally runs over your foot. Theo Castellano, a sophomore with a clipboard and grease on his sleeve, is recruiting for the student-run bike repair co-op. Prof. Ellis mentions the literary magazine is accepting essays.",
    priority: 88,
    prerequisites: [{ type: "sceneDone", sceneId: "party_invitation" }],
    once: true,
    choices: [
      {
        id: "club_robotics",
        label: "Sign up for robotics build nights",
        exclusiveGroup: "college_club",
        effects: { education: 6, career: 8, growth: 5 },
        npcEffects: { riley: { closeness: 14, status: "friend" } },
        setFlags: ["club_robotics"],
        schedule: [{ id: "riley_showcase", sceneId: "creative_showcase", monthsLater: 30 }],
      },
      {
        id: "club_literary",
        label: "Submit a draft to the literary magazine",
        exclusiveGroup: "college_club",
        effects: { education: 8, growth: 10, career: 4 },
        npcEffects: { ellis: { closeness: 10, trust: 8 } },
        setFlags: ["club_writing"],
        schedule: [{ id: "mag_publish", sceneId: "creative_showcase", monthsLater: 28 }],
      },
      {
        id: "club_marketplace",
        label: "Join Theo's bike repair co-op crew",
        exclusiveGroup: "college_club",
        effects: { career: 10, money: -50, social: 4 },
        npcEffects: { casey: { closeness: 12, status: "friend" } },
        setFlags: ["club_startup"],
        schedule: [{ id: "startup_seed", sceneId: "startup_fork", monthsLater: 36 }],
      },
      {
        id: "club_job",
        label: "Skip clubs; apply for the campus cafe job",
        exclusiveGroup: "college_club",
        effects: { money: 120, career: 4, education: -2 },
        setFlags: ["part_time_job"],
      },
    ],
  },
  {
    id: "midterm_crunch",
    title: "Midterm Season",
    location: "Library, floor 3",
    narrative:
      "Highlighters run dry. Someone cries quietly behind a ficus. Your calendar is mostly red ink, and the vending machine on floor three has been out of everything but pretzels since Tuesday.",
    variants: [
      {
        when: [{"type": "flag", "id": "party_early"}],
        text: "That hall party in week one is starting to feel like a loan coming due.",
      },
      {
        when: [{"type": "flag", "id": "academics_focus"}],
        text: "At least sitting front row since August means your professors know your face when you show up to office hours.",
      },
      {
        when: [{"type": "flag", "id": "library_nerd"}],
        text: "Your favorite carrel in the stacks has been claimed by a stranger with a sleeping bag. Betrayal.",
      },
    ],
    priority: 75,
    prerequisites: [
      { type: "sceneDone", sceneId: "club_fair" },
      collegeEarly(8),
    ],
    once: true,
    choices: [
      {
        id: "midterm_grind",
        label: "Grind it out; order pizza for the study pod",
        effects: { education: 12, wellbeing: -6, money: -22 },
        setFlags: ["midterm_survivor"],
      },
      {
        id: "midterm_tutor",
        label: "Ask Prof. Ellis for office-hour help",
        effects: { education: 10, growth: 6 },
        npcEffects: { ellis: { closeness: 8 } },
      },
      {
        id: "midterm_walk",
        label: "Take a nightly walk with {rm} instead of a fourth coffee",
        effects: { wellbeing: 10, education: 4 },
        npcEffects: { maya: { closeness: 8 } },
      },
    ],
  },
  {
    id: "winter_break_home",
    title: "Home for December",
    location: "Parents' kitchen",
    narrative:
      "Home to {hometown} smells like chili on the stove, and every relative has the same three questions. Drew texts: \"u back? diner at 9?\" College changed how you talk; home changed nothing and everything at once.",
    priority: 70,
    prerequisites: [{ type: "monthMin", month: 4 }],
    once: true,
    npcFocus: ["drew"],
    choices: [
      {
        id: "winter_drew",
        label: "Meet Drew at the all-night diner",
        effects: { social: 6, wellbeing: 5, growth: 4 },
        npcEffects: { drew: { closeness: 12, status: "friend" } },
        setFlags: ["drew_thread"],
      },
      {
        id: "winter_family",
        label: "Stay present with family; skip the reunion tour",
        effects: { wellbeing: 8, social: -2 },
        setFlags: ["family_grounded"],
      },
      {
        id: "winter_internship_prep",
        label: "Use break to prep internship applications",
        effects: { career: 10, education: 4, wellbeing: -3 },
        setFlags: ["career_early"],
      },
    ],
  },
  {
    id: "sophomore_year_fork",
    title: "Sophomore Registration",
    location: "Advisor's office",
    narrative:
      "Registration opens at 7 a.m. {rm} has a color-coded four-year plan; Jordan has rewritten {j_hers} twice since August. Your advisor slides a flowchart across the desk like a map of possible futures.",
    priority: 72,
    prerequisites: [{ type: "monthMin", month: 12 }],
    once: true,
    choices: [
      {
        id: "sophomore_double",
        label: "Double down on your major track",
        effects: { education: 10, career: 6 },
        setFlags: ["major_committed"],
      },
      {
        id: "sophomore_explore",
        label: "Add an interdisciplinary minor",
        effects: { education: 6, growth: 10 },
        setFlags: ["major_explorer"],
      },
      {
        id: "sophomore_lighter_load",
        label: "Take a lighter course load to protect your health",
        effects: { wellbeing: 12, education: -4, money: 40 },
        setFlags: ["health_priority"],
      },
    ],
  },
  {
    id: "summer_internship",
    title: "Summer Between Years",
    location: "City or hometown",
    narrative:
      "Three options are taped to your mirror: a paid office internship downtown, a summer running the co-op's repair stand with Theo for tips and free pizza, and {rm}'s half-serious plan for a road trip in {rm_his} aunt's minivan. Your bank account has opinions.",
    priority: 68,
    prerequisites: [{ type: "monthMin", month: 18 }],
    once: true,
    choices: [
      {
        id: "summer_corporate",
        label: "Take the paid internship downtown",
        effects: { career: 14, money: 800, wellbeing: -4 },
        setFlags: ["intern_corporate", "career_committed"],
        exclusiveGroup: "summer_path",
      },
      {
        id: "summer_startup",
        label: "Run the co-op's summer repair stand with Theo (tips only)",
        effects: { career: 10, growth: 8, money: -200 },
        npcEffects: { casey: { closeness: 10 } },
        setFlags: ["intern_startup"],
        exclusiveGroup: "summer_path",
        schedule: [{ id: "casey_pitch", sceneId: "startup_fork", monthsLater: 24 }],
      },
      {
        id: "summer_travel",
        label: "Road trip with friends; work part-time in the fall",
        effects: { wellbeing: 12, social: 10, money: -300 },
        setFlags: ["summer_travel"],
        exclusiveGroup: "summer_path",
      },
    ],
  },
  {
    id: "jordan_roof_talk",
    title: "The Roof Access Door",
    location: "East Hall roof, door propped with a shoe",
    narrative:
      "Jordan texts at 1 a.m.: \"roof? bring the good blanket.\" Up there, with the campus lights doing a decent impression of stars, Jordan stops performing. {j_He}'s on academic probation and hasn't told {j_his} parents — first in the family to go to college, the one every aunt brags about. \"I've never said that out loud,\" {j_he} says, not looking at you. \"Your turn. Something true.\"",
    priority: 66,
    prerequisites: [
      { type: "npcCloseness", npcId: "jordan", min: 25 },
      { type: "monthMin", month: 26 },
      { type: "monthMax", month: 66 },
    ],
    once: true,
    npcFocus: ["jordan"],
    choices: [
      {
        id: "roof_share",
        label: "Tell Jordan something true you've never said out loud either",
        detail: "It costs something. That's the point.",
        effects: { wellbeing: 4, growth: 6, social: 4 },
        npcEffects: { jordan: { closeness: 14, trust: 12, status: "close" } },
        setFlags: ["jordan_vulnerable"],
        journalNote: "Traded the truth with Jordan on the East Hall roof. Neither of us slept.",
      },
      {
        id: "roof_listen",
        label: "Listen well, but keep your own stuff to yourself",
        effects: { social: 4, growth: 2 },
        npcEffects: { jordan: { closeness: 6, trust: 6 } },
        setFlags: ["jordan_roof_listened"],
      },
      {
        id: "roof_deflect",
        label: "Make a joke about the cold and head back downstairs",
        effects: { wellbeing: 2 },
        npcEffects: { jordan: { closeness: -4, trust: -6 } },
        setFlags: ["jordan_roof_deflected"],
      },
    ],
  },
  {
    id: "junior_project_night",
    title: "All-Nighter Ethics",
    location: "Engineering lab / writing studio",
    narrative:
      "It's 2 a.m. and the project has stopped being an assignment and started being yours. The lab radiator clanks like it has notes.",
    variants: [
      {
        when: [{"type": "npcCloseness", "npcId": "jordan", "min": 25}],
        text: "Jordan is asleep on the beanbag with a pen still in hand, having promised to stay up \"for moral support.\"",
      },
      {
        when: [{"type": "flag", "id": "club_robotics"}],
        text: "Kit drops off a bag of gas-station donuts and leaves without a word, which from Kit is a love letter.",
      },
      {
        when: [{"type": "flag", "id": "club_startup"}],
        text: "Theo texts a photo of a rebuilt derailleur and the words \"you got this, also are you free Saturday.\"",
      },
    ],
    priority: 65,
    prerequisites: [{ type: "monthMin", month: 30 }],
    once: true,
    choices: [
      {
        id: "junior_ship",
        label: "Ship the imperfect version on time",
        effects: { career: 8, education: 6, wellbeing: -4 },
        setFlags: ["project_shipped"],
      },
      {
        id: "junior_polish",
        label: "Polish one more week; ask for an extension",
        effects: { education: 10, growth: 8, career: 4 },
        setFlags: ["project_polished"],
      },
      {
        id: "junior_collab",
        label: "Split credit; finish it with a classmate",
        effects: { social: 8, career: 6, education: 6 },
        npcEffects: { riley: { closeness: 6 }, jordan: { closeness: 6 } },
        setFlags: ["collab_style"],
      },
    ],
  },
  {
    id: "senior_capstone",
    title: "Capstone Presentation",
    location: "Auditorium B",
    narrative:
      "Families in the back. Classmates in the front trying not to check phones. Four years of work fits on twelve slides, and the clicker battery is down to one bar.",
    variants: [
      {
        when: [{"type": "flag", "id": "club_writing"}],
        text: "Your capstone is the long essay Prof. Ellis kept handing back with three words in the margin.",
      },
      {
        when: [{"type": "flag", "id": "club_robotics"}],
        text: "Kit's sticker robot makes a cameo and, for once, doesn't run over anybody's foot.",
      },
      {
        when: [{"type": "flag", "id": "club_startup"}],
        text: "Half your slides are the co-op's repair logs; Theo sits in row two silently mouthing the numbers.",
      },
      {
        when: [{"type": "flag", "id": "part_time_job"}],
        text: "You wrote most of it between cafe shifts, and your manager showed up anyway, still in her apron.",
      },
    ],
    priority: 64,
    prerequisites: [{ type: "monthMin", month: 42 }],
    once: true,
    choices: [
      {
        id: "capstone_pride",
        label: "Present boldly; invite questions",
        effects: { career: 10, growth: 8, social: 4 },
        setFlags: ["capstone_strong"],
      },
      {
        id: "capstone_humble",
        label: "Thank the people who helped you along the way",
        effects: { social: 10, career: 6 },
        npcEffects: { maya: { closeness: 4 }, riley: { closeness: 4 } },
      },
      {
        id: "capstone_private",
        label: "Keep the Q&A short; celebrate quietly after",
        effects: { wellbeing: 8, growth: 4 },
        setFlags: ["capstone_quiet"],
      },
    ],
  },
  {
    id: "graduation_day",
    title: "Commencement",
    location: "Marlowe stadium",
    narrative:
      "Mortarboards in spring air. Prof. Ellis nods from the faculty section. You scan the bleachers for the faces that matter — some found the right row, some couldn't make it, and one keeps waving at the wrong graduate.",
    priority: 80,
    prerequisites: [{ type: "monthMin", month: 46 }],
    once: true,
    choices: [
      {
        id: "grad_family",
        label: "Spend the day with family first",
        effects: { wellbeing: 8, social: 4 },
        setFlags: ["grad_family"],
        advanceMonths: 2,
      },
      {
        id: "grad_friends",
        label: "Take photos with your friend circle until sunset",
        effects: { social: 12, wellbeing: 6 },
        setFlags: ["grad_friends"],
        advanceMonths: 2,
      },
      {
        id: "grad_solo",
        label: "Walk campus alone before the ceremony",
        effects: { growth: 10, wellbeing: 4 },
        setFlags: ["grad_reflect"],
        advanceMonths: 2,
      },
    ],
  },
  {
    id: "first_apartment",
    title: "Lease Signing",
    location: "Third floor, no elevator",
    narrative:
      "First month's rent stings. The listing said 'cozy'; the radiator says 'industrial.' A friend from school needs a roommate, the studio across town is tiny but entirely yours, and moving back to {hometown} would be rent-free and full of opinions.",
    variants: [
      {
        when: [{"type": "npcStatus", "npcId": "maya", "oneOf": ["friend", "close"]}],
        text: "The friend who needs a roommate is {rm}, of course, and {rm_she} has already made a spreadsheet comparing radiators.",
      },
      {
        when: [{"type": "stat", "key": "money", "max": 600}],
        text: "Your savings would cover one of these options comfortably. It's not the one you want.",
      },
    ],
    priority: 60,
    prerequisites: [{ type: "sceneDone", sceneId: "graduation_day" }],
    once: true,
    choices: [
      {
        id: "apt_roommate",
        label: "Split a two-bedroom with a friend",
        effects: { money: -400, social: 8, wellbeing: 6 },
        setFlags: ["roommate_adult"],
      },
      {
        id: "apt_solo",
        label: "Stretch budget for a studio alone",
        effects: { money: -700, wellbeing: 8, growth: 6 },
        setFlags: ["solo_adult"],
      },
      {
        id: "apt_parents",
        label: "Move back home temporarily to save",
        effects: { money: 600, wellbeing: -4, growth: -2 },
        setFlags: ["boomerang"],
      },
    ],
  },
  {
    id: "job_interview",
    title: "The Interview Loop",
    location: "Midrise office tower",
    narrative:
      "Three rounds. A whiteboard question about routing delivery trucks. An interviewer named Dana Whitfield — who would sit two desks away if you take this — actually laughs at your nervous joke. You leave unsure whether they wanted you or the version of you in the cover letter.",
    priority: 58,
    prerequisites: [{ type: "sceneDone", sceneId: "first_apartment" }],
    once: true,
    choices: [
      {
        id: "job_accept",
        label: "Accept, after negotiating one extra week of PTO",
        effects: { career: 16, money: 400, wellbeing: 4 },
        setFlags: ["job_corporate"],
        npcEffects: { alex: { closeness: 10, status: "acquaintance" } },
      },
      {
        id: "job_decline",
        label: "Decline; something about the place felt wrong",
        effects: { growth: 8, career: -4, wellbeing: 6 },
        setFlags: ["job_picky"],
      },
      {
        id: "job_counter_startup",
        label: "Take a lower salary at a small nonprofit you believe in",
        effects: { career: 10, money: 150, growth: 8 },
        setFlags: ["job_startup"],
        npcEffects: { casey: { closeness: 6 } },
      },
    ],
  },
  {
    id: "startup_fork",
    title: "Pitch Night",
    location: "Warehouse co-working space",
    narrative:
      "Theo's slide deck has eleven fonts and one good idea: turn the campus co-op into a real repair shop in the empty hardware store on Linden Avenue. A small-business grant judge asks who the second customer is. Somehow you're the one holding the clicker.",
    priority: 55,
    prerequisites: [{ type: "flag", id: "club_startup" }],
    once: true,
    choices: [
      {
        id: "startup_full_time",
        label: "Go full-time on the shop with Theo",
        effects: { career: 12, money: -800, wellbeing: -6 },
        setFlags: ["startup_allin", "career_committed"],
        schedule: [{ id: "funding_round", sceneId: "promotion_moment", monthsLater: 18 }],
      },
      {
        id: "startup_side",
        label: "Keep it nights-and-weekends",
        effects: { career: 8, wellbeing: 4, money: -100 },
        setFlags: ["startup_side"],
      },
      {
        id: "startup_bow_out",
        label: "Wish Theo luck; return to your own path",
        effects: { growth: 6, wellbeing: 6 },
        npcEffects: { casey: { closeness: -4, status: "distant" } },
        setFlags: ["startup_declined"],
      },
    ],
  },
  {
    id: "grad_school_offer",
    title: "Grad School Envelope",
    location: "Your kitchen table",
    narrative:
      "A thin envelope from one program, a thick one from the master's program you applied to at 1 a.m. Prof. Ellis emails: \"Whatever you decide, I'll write the next letter too.\"",
    priority: 54,
    prerequisites: [
      { type: "stat", key: "education", min: 55 },
      { type: "monthMin", month: 50 },
    ],
    once: true,
    choices: [
      {
        id: "grad_accept",
        label: "Enroll; chase depth over paycheck",
        effects: { education: 18, money: -1200, career: -6 },
        setFlags: ["grad_school"],
      },
      {
        id: "grad_defer",
        label: "Defer; work first, study later",
        effects: { career: 8, growth: 6 },
        setFlags: ["grad_deferred"],
      },
      {
        id: "grad_decline",
        label: "Decline politely; you're done with classrooms for now",
        effects: { career: 6, wellbeing: 6, growth: 4 },
        setFlags: ["grad_declined"],
      },
    ],
  },
  {
    id: "drew_reconnect",
    title: "Messages Unsent",
    location: "Corner booth, all-night diner",
    narrative:
      "Drew slides into the booth with two coffees already ordered. Since that winter you've traded memes and birthday texts, not much else. Old friendship isn't a time machine — but it might be a bridge.",
    priority: 52,
    prerequisites: [{ type: "flag", id: "drew_thread" }, { type: "monthMin", month: 56 }],
    once: true,
    npcFocus: ["drew"],
    choices: [
      {
        id: "drew_honest",
        label: "Apologize for drifting; ask to rebuild slowly",
        effects: { social: 8, wellbeing: 8, growth: 6 },
        npcEffects: { drew: { closeness: 14, trust: 12, status: "close" } },
      },
      {
        id: "drew_boundaries",
        label: "Be kind but keep emotional distance",
        effects: { wellbeing: 4, growth: 4 },
        npcEffects: { drew: { closeness: 4, status: "acquaintance" } },
      },
      {
        id: "drew_unavailable",
        label: "Say you're not ready to revisit the past",
        effects: { wellbeing: 2 },
        npcEffects: { drew: { closeness: -6, status: "distant" } },
        setFlags: ["drew_closed"],
      },
    ],
  },
  {
    id: "wellbeing_check",
    title: "Burn Bright or Burn Out",
    location: "Your bedroom, 11 p.m.",
    narrative:
      "Your calendar pings you about \"free time\" and you laugh out loud, alone, at 11 p.m. You've reread the same email four times. Your jaw hurts from clenching it.",
    priority: 50,
    prerequisites: [{ type: "stat", key: "wellbeing", max: 45 }],
    once: true,
    choices: [
      {
        id: "wellbeing_therapy",
        label: "Book telehealth counseling",
        effects: { wellbeing: 14, money: -60, growth: 8 },
        setFlags: ["therapy_started"],
      },
      {
        id: "wellbeing_boundaries",
        label: "Cancel one commitment per week",
        effects: { wellbeing: 10, social: -4, career: -4 },
        setFlags: ["boundaries_set"],
      },
      {
        id: "wellbeing_push",
        label: "Push through; it'll ease after this sprint",
        effects: { career: 6, wellbeing: -8 },
        setFlags: ["push_through"],
      },
    ],
  },
  {
    id: "promotion_moment",
    title: "Title Change",
    location: "Small conference room",
    narrative:
      "The conversation starts with \"bigger role\" and ends with a number. More money, more meetings, more of your evenings. Somebody thinks you're ready. You wonder what it costs.",
    variants: [
      {
        when: [{"type": "flag", "id": "startup_allin"}],
        text: "At Theo's shop, \"bigger role\" means a second location and your name on the lease next to his.",
      },
      {
        when: [{"type": "flag", "id": "job_startup"}],
        text: "At the nonprofit, it means running the program you used to staff.",
      },
      {
        when: [{"type": "flag", "id": "job_corporate"}],
        text: "Dana hears before you do and leaves a donut on your desk without comment.",
      },
    ],
    priority: 48,
    prerequisites: [{ type: "stat", key: "career", min: 50 }, { type: "monthMin", month: 60 }],
    once: true,
    choices: [
      {
        id: "promo_accept",
        label: "Accept; negotiate remote flexibility",
        effects: { career: 12, money: 300, wellbeing: 2 },
        setFlags: ["promotion_taken"],
      },
      {
        id: "promo_decline",
        label: "Decline; keep your evenings yours",
        effects: { wellbeing: 10, growth: 8, career: -4 },
        setFlags: ["promotion_declined", "creative_priority"],
      },
      {
        id: "promo_ask_mentor",
        label: "Ask Prof. Ellis what they'd do",
        effects: { growth: 10, career: 4 },
        npcEffects: { ellis: { closeness: 6 } },
      },
    ],
  },
  {
    id: "family_weekend",
    title: "Family Weekend",
    location: "Parents' house",
    narrative:
      "Your mother saved your old soccer trophies, participation ones included. A cousin asks if you're \"still doing that thing\" and can't remember what the thing was. You are many things, compressed for small talk.",
    priority: 46,
    prerequisites: [{ type: "monthMin", month: 66 }],
    once: true,
    choices: [
      {
        id: "family_honest",
        label: "Explain your actual work and doubts",
        effects: { wellbeing: 8, social: 4, growth: 6 },
        setFlags: ["family_honest"],
      },
      {
        id: "family_deflect",
        label: "Deflect with humor; dodge the pressure",
        effects: { wellbeing: 2, social: -2 },
      },
      {
        id: "family_help",
        label: "Help cook; listen more than you speak",
        effects: { wellbeing: 10, growth: 4 },
        setFlags: ["family_listener"],
      },
    ],
  },
  {
    id: "creative_showcase",
    title: "Showcase Night",
    location: "Community arts hall",
    narrative:
      "The room smells like varnish and nervous sweat. The thing you've been making since school sits on a folding table under a card with your name spelled almost right, facing people who didn't live inside your head while you made it.",
    variants: [
      {
        when: [{"type": "flag", "id": "club_writing"}],
        text: "It's the essay collection that started as a literary magazine submission, now bound under a cover you redesigned six times.",
      },
      {
        when: [{"type": "flag", "id": "club_robotics"}],
        text: "It's the machine you and Kit kept rebuilding, now able to hand a stranger a sticker without flattening a toe.",
      },
      {
        when: [{"type": "flag", "id": "jordan_romance"}, {"type": "notFlag", "id": "jordan_drifted"}],
        text: "Jordan is in the front row, pretending not to have memorized your opening line.",
      },
    ],
    priority: 45,
    prerequisites: [
      { type: "monthMin", month: 70 },
      { type: "anyFlag", ids: ["club_writing", "club_robotics"] },
    ],
    once: true,
    choices: [
      {
        id: "showcase_proud",
        label: "Present the work warmly; take feedback",
        effects: { growth: 12, career: 8, social: 6 },
        setFlags: ["creative_masterwork"],
      },
      {
        id: "showcase_quiet",
        label: "Let the work speak; skip the speech",
        effects: { growth: 8, wellbeing: 6 },
      },
      {
        id: "showcase_skip",
        label: "Skip the event; send regrets",
        effects: { wellbeing: -4, growth: -4 },
        setFlags: ["showcase_missed"],
      },
    ],
  },
  {
    id: "crossroads_connection",
    title: "Not a Movie Scene",
    location: "Coffee shop on 7th",
    narrative:
      "Jordan has sent you a photo of terrible coffee every morning for months. Tonight {j_he} puts the phone face-down. \"I keep saving things to tell you first,\" {j_he} says. \"I think that means something. Does it mean something to you?\" Across town, {rm} has a job offer in Lisbon and the cursor blinking over Accept. Neither moment is a movie scene — just timing that doesn't rhyme.",
    variants: [
      {
        when: [{"type": "flag", "id": "jordan_vulnerable"}],
        text: "You think about the roof, years ago now, and how neither of you has pretended much since.",
      },
      {
        when: [{"type": "notFlag", "id": "jordan_vulnerable"}],
        text: "It catches you off guard. You'd filed Jordan under \"funny\" and never noticed {j_he} was keeping track of what mattered.",
      },
    ],
    priority: 44,
    prerequisites: [
      { type: "npcCloseness", npcId: "jordan", min: 40 },
      { type: "monthMin", month: 72 },
    ],
    once: true,
  choices: [
      {
        id: "cross_romantic_try",
        label: "Tell Jordan yes — it means something to you too",
        effects: { social: 6, wellbeing: 4, growth: 6 },
        npcEffects: { jordan: { closeness: 10, trust: 8, status: "close" } },
        setFlags: ["jordan_romance"],
      },
      {
        id: "cross_platonic",
        label: "Tell Jordan {j_he}'s your best friend, and you want to keep it that way",
        effects: { social: 8, wellbeing: 8 },
        npcEffects: { jordan: { closeness: 6, status: "close" } },
        setFlags: ["jordan_platonic"],
      },
      {
        id: "cross_jordan_reject",
        label: "Tell Jordan you don't feel the same, and step back for a while",
        effects: { wellbeing: 4, growth: 4 },
        npcEffects: { jordan: { closeness: -10, status: "strained" } },
        setFlags: ["jordan_rejected"],
      },
      {
        id: "cross_maya_support",
        label: "Set it aside for now; help {rm} decide about Lisbon",
        effects: { social: 10, wellbeing: 6 },
        npcEffects: { maya: { closeness: 12, status: "close" } },
        setFlags: ["maya_abroad_support"],
      },
    ],
  },
  {
    id: "jordan_distance",
    title: "Three Hours Apart",
    location: "Grocery store, produce aisle",
    narrative:
      "Jordan gets the offer {j_he}'s wanted since sophomore year: a two-year fellowship in Harberview, three hours away on a bus that's never on time. {j_He} tells you in the produce aisle, holding a bag of limes like it might go off. \"I'm not asking you to move,\" {j_he} says. \"I'm asking whether we try.\"",
    variants: [
      {
        when: [{ "type": "stat", "key": "career", "min": 55 }],
        text: "Your own work is finally picking up speed, and part of you does the math on weekends you don't have. Jordan sees you doing it. \"I'm not asking you to slow down either.\"",
      },
    ],
    priority: 69,
    prerequisites: [
      { type: "flag", id: "jordan_romance" },
      { type: "npcStatus", npcId: "jordan", oneOf: ["friend", "close"] },
      { type: "monthMin", month: 84 },
    ],
    once: true,
    npcFocus: ["jordan"],
    choices: [
      {
        id: "distance_try",
        label: "Try — and actually keep the Friday buses and Sunday calls",
        detail: "Two years of showing up when it's inconvenient.",
        effects: { money: -300, social: 4, growth: 6, wellbeing: -2 },
        npcEffects: { jordan: { closeness: 10, trust: 10 } },
        setFlags: ["jordan_followthrough"],
        journalNote: "Jordan took the Harberview fellowship. We bought a bus pass and kept every Friday.",
      },
      {
        id: "distance_ask_stay",
        label: "Ask Jordan to turn it down and stay",
        detail: "They might say yes. That's the problem.",
        effects: { wellbeing: 2 },
        npcEffects: { jordan: { closeness: -8, trust: -12 } },
        setFlags: ["jordan_resentment"],
      },
      {
        id: "distance_fade",
        label: "Say you'll try, then let the calls get shorter",
        effects: { wellbeing: 4, career: 2 },
        npcEffects: { jordan: { closeness: -10, status: "distant" } },
        setFlags: ["jordan_drifted"],
        clearFlags: ["jordan_romance"],
        journalNote: "Jordan moved to Harberview. The calls got shorter until they stopped.",
      },
    ],
  },
  {
    id: "jordan_lease",
    title: "The Lease Renewal",
    location: "Your kitchen counter",
    narrative:
      "The fellowship is over, and Jordan's boxes have been stacked in your hallway for a month, technically temporary. The lease renewal sits on the counter between two mugs. Jordan doesn't pick up the pen. \"I don't need a ring or a speech,\" {j_he} says. \"I need to know you're not keeping one foot out the door. Two years of buses taught me I can wait. I just don't want to wait for nothing.\"",
    variants: [
      {
        when: [{ "type": "stat", "key": "career", "min": 60 }],
        text: "Your calendar has gotten crowded, and you both know it. Jordan isn't asking you to want less from work. {j_He}'s asking to be in the plan, not squeezed around it.",
      },
      {
        when: [{ "type": "flag", "id": "jordan_public" }],
        text: "The wedding photo from Sam's cousin's reception is still stuck to the fridge: both of you mid-laugh, badly lit.",
      },
    ],
    priority: 72,
    prerequisites: [
      { type: "flag", id: "jordan_followthrough" },
      { type: "notFlag", id: "jordan_drifted" },
      { type: "npcCloseness", npcId: "jordan", min: 55 },
      { type: "monthMin", month: 110 },
    ],
    once: true,
    npcFocus: ["jordan"],
    choices: [
      {
        id: "lease_commit",
        label: "Sign it, then say the thing you've been rehearsing for a year",
        effects: { wellbeing: 10, social: 4, growth: 4 },
        npcEffects: { jordan: { closeness: 12, trust: 12, status: "close" } },
        setFlags: ["jordan_committed"],
        journalNote: "Signed the lease with Jordan. Said it out loud. Meant it.",
      },
      {
        id: "lease_commit_both",
        label: "Sign it, and rebuild your calendar together tonight so work fits around the two of you",
        detail: "Ambition stays. It just gets a co-author.",
        requires: [{ type: "stat", key: "career", min: 60 }],
        effects: { wellbeing: 6, career: 4, growth: 4 },
        npcEffects: { jordan: { closeness: 12, trust: 12, status: "close" } },
        setFlags: ["jordan_committed", "shared_calendar"],
        journalNote: "Signed the lease with Jordan, then rewrote both our calendars at the kitchen table.",
      },
      {
        id: "lease_wait",
        label: "Ask for one more year to be sure",
        effects: { wellbeing: -2 },
        npcEffects: { jordan: { closeness: -8, trust: -10 } },
        setFlags: ["jordan_hedged"],
        journalNote: "Asked Jordan for another year. {j_He} said okay. {j_He} didn't sound okay.",
      },
      {
        id: "lease_part",
        label: "Admit you want different lives, and say it kindly",
        effects: { growth: 8, wellbeing: -4 },
        npcEffects: { jordan: { closeness: -6, status: "distant" } },
        setFlags: ["jordan_parted"],
        clearFlags: ["jordan_romance"],
        journalNote: "Jordan and I ended it at the kitchen counter. Kindly. It still hurt.",
      },
    ],
  },
  {
    id: "tight_budget",
    title: "Rent Week",
    location: "Online banking app",
    narrative:
      "The number is red-adjacent. Toast for dinner. Pride negotiating with practicality.",
    variants: [
      {
        when: [{"type": "flag", "id": "startup_allin"}],
        text: "Theo's shop paid its suppliers before it paid either of you this month.",
      },
      {
        when: [{"type": "flag", "id": "job_startup"}],
        text: "The nonprofit salary looked fine on paper. Paper does not accept rent.",
      },
      {
        when: [{"type": "flag", "id": "grad_school"}],
        text: "Grad stipends were clearly designed by someone who has never seen a rent check.",
      },
    ],
    priority: 40,
    prerequisites: [{ type: "stat", key: "money", max: 400 }],
    once: true,
    choices: [
      {
        id: "budget_side_gig",
        label: "Pick up freelance shifts",
        effects: { money: 450, wellbeing: -6, career: 4 },
      },
      {
        id: "budget_ask_help",
        label: "Ask family for a loan with a repayment plan",
        effects: { money: 600, wellbeing: -4, growth: 4 },
        setFlags: ["family_loan"],
      },
      {
        id: "budget_cut",
        label: "Cut subscriptions; host a potluck week with friends",
        effects: { money: 120, social: 6, wellbeing: 4 },
        npcEffects: { maya: { closeness: 4 } },
      },
    ],
  },
  {
    id: "mentor_email",
    title: "Inbox: Prof. Ellis",
    location: "Email",
    narrative:
      "Subject: \"Proud, and a question.\" Ellis read your old essay again. They're starting a Thursday-night community writing workshop at the public library and need a second leader.",
    priority: 38,
    prerequisites: [{ type: "npcCloseness", npcId: "ellis", min: 30 }],
    once: true,
    choices: [
      {
        id: "mentor_yes",
        label: "Say yes; co-lead one season",
        effects: { education: 8, growth: 12, career: 6, money: 200 },
        setFlags: ["teaching"],
      },
      {
        id: "mentor_later",
        label: "Ask to revisit next year",
        effects: { growth: 4 },
      },
      {
        id: "mentor_no",
        label: "Decline; focus on your current season",
        effects: { wellbeing: 4, career: 4 },
      },
    ],
  },
  {
    id: "community_garden",
    title: "Saturday Soil",
    location: "Neighborhood garden",
    narrative:
      "Dana Whitfield — who you first met across an interview table — turns out to be a ruthless weeder. Kids paint crooked signs for the tomato beds. Nobody checks email for two hours.",
    variants: [
      {
        when: [{"type": "flag", "id": "job_corporate"}],
        text: "You've shared a hallway with Dana for years; you had no idea they owned gardening gloves.",
      },
      {
        when: [{"type": "notFlag", "id": "job_corporate"}],
        text: "You turned down the job, but Dana waves you over anyway. \"No hard feelings. Grab a trowel.\"",
      },
    ],
    priority: 36,
    prerequisites: [
      { type: "sceneDone", sceneId: "job_interview" },
      { type: "monthMin", month: 78 },
    ],
    once: true,
    choices: [
      {
        id: "garden_regular",
        label: "Volunteer monthly",
        effects: { wellbeing: 10, social: 8, growth: 6 },
        npcEffects: { alex: { closeness: 12, status: "friend" } },
        setFlags: ["community_rooted"],
      },
      {
        id: "garden_once",
        label: "Enjoy the day; move on",
        effects: { wellbeing: 6 },
        npcEffects: { alex: { closeness: 4 } },
      },
    ],
  },
  {
    id: "career_setback",
    title: "The Email You Feared",
    location: "Inbox",
    narrative:
      "Subject: \"Changes to your role.\" Three paragraphs, polite in all the ways that make it worse. Whatever you'd been building at work is ending sooner than planned, and you read it twice standing in line for coffee.",
    variants: [
      {
        when: [{"type": "flag", "id": "startup_allin"}],
        text: "For you, it arrives as Theo forwarding the landlord's notice: the building is being sold, and the shop's lease goes with it.",
      },
      {
        when: [{"type": "flag", "id": "job_startup"}],
        text: "The nonprofit's biggest grant didn't renew, and your program is the first line on the cut list.",
      },
    ],
    priority: 70,
    prerequisites: [
      { type: "stat", key: "career", min: 35 },
      { type: "monthMin", month: 84 },
    ],
    once: true,
    choices: [
      {
        id: "setback_rebuild",
        label: "Rebuild quietly; update your portfolio",
        effects: { career: 6, growth: 10, wellbeing: -4 },
        setFlags: ["setback_rebuild"],
      },
      {
        id: "setback_pivot",
        label: "Pivot industries with Dana's referral",
        requires: [{ type: "npcStatus", npcId: "alex", oneOf: ["acquaintance", "friend", "close"] }],
        effects: { career: 8, social: 4 },
        npcEffects: { alex: { closeness: 8 } },
        setFlags: ["career_pivot"],
      },
      {
        id: "setback_network",
        label: "Call old classmates and ask who's hiring",
        effects: { career: 6, social: 6, wellbeing: -2 },
        setFlags: ["career_pivot"],
      },
      {
        id: "setback_rest",
        label: "Take two weeks off; no heroics",
        effects: { wellbeing: 14, money: -200, career: -6 },
        setFlags: ["setback_rest"],
      },
    ],
  },
  {
    id: "age_29_reflection",
    title: "Almost Thirty",
    location: "Rooftop or porch",
    narrative:
      "Candles on a cake you almost forgot to buy. Friends spam the group chat. You list what surprised you: friendships that endured, risks you didn't take, kindness you didn't expect to need.",
    variants: [
      {
        when: [{"type": "flag", "id": "jordan_committed"}],
        text: "Jordan has hidden the candles somewhere \"safe\" again, which means nobody will find them until March.",
      },
    ],
    priority: 90,
    prerequisites: [{ type: "monthMin", month: 128 }],
    once: true,
    choices: [
      {
        id: "reflect_gratitude",
        label: "Message the people who shaped you",
        effects: { social: 10, wellbeing: 10 },
        setFlags: ["accepted_misses"],
      },
      {
        id: "reflect_roof",
        label: "Take the good blanket up to your building's roof with Jordan",
        requires: [{ type: "flag", id: "jordan_committed" }],
        effects: { wellbeing: 10, social: 4 },
        npcEffects: { jordan: { closeness: 6, trust: 4 } },
        setFlags: ["jordan_roof_again"],
        journalNote: "Almost thirty. Back on a roof with Jordan, telling each other something true.",
      },
      {
        id: "reflect_ambition",
        label: "Set one professional goal for the next decade",
        effects: { career: 8, growth: 6 },
      },
      {
        id: "reflect_rest",
        label: "Let the night be small and sufficient",
        effects: { wellbeing: 12 },
        setFlags: ["accepted_misses"],
      },
    ],
  },
  {
    id: "major_writing_retreat",
    title: "Weekend Writers' Retreat",
    location: "Lake cabin, three-hour bus ride",
    narrative:
      "Prof. Ellis co-leads a small cohort. No wifi, aggressive snacks, and the terrifying kindness of workshop feedback.",
    priority: 57,
    prerequisites: [
      { type: "major", oneOf: ["Creative Writing", "Undeclared"] },
      { type: "monthMin", month: 14 },
    ],
    once: true,
    choices: [
      {
        id: "retreat_submit",
        label: "Submit your messiest draft for critique",
        effects: { growth: 12, education: 8, wellbeing: -4 },
        npcEffects: { ellis: { closeness: 10, trust: 8 } },
        setFlags: ["writing_retreat"],
      },
      {
        id: "retreat_helper",
        label: "Help organize logistics; write at night",
        effects: { social: 8, growth: 6, education: 4 },
      },
    ],
  },
  {
    id: "major_engineering_hack",
    title: "48-Hour Build",
    location: "Engineering commons",
    narrative:
      "Coffee sponsors, zip ties, and a problem statement about wheelchair curb cuts. Your team has one working motor and zero sleep.",
    priority: 57,
    prerequisites: [
      { type: "major", oneOf: ["Mechanical Engineering", "Computer Science"] },
      { type: "monthMin", month: 16 },
    ],
    once: true,
    choices: [
      {
        id: "hack_lead",
        label: "Lead integration; document decisions",
        effects: { career: 10, education: 8, wellbeing: -6 },
        setFlags: ["hackathon_lead"],
        npcEffects: { riley: { closeness: 8 } },
      },
      {
        id: "hack_support",
        label: "Own one subsystem; ask for help early",
        effects: { education: 6, growth: 8, social: 4 },
        setFlags: ["hackathon_team"],
      },
    ],
  },
  {
    id: "major_psych_volunteer",
    title: "Peer Listening Shift",
    location: "Campus wellness center",
    narrative:
      "You're not a therapist — training says say that out loud. You are a human with a clipboard and a timer.",
    priority: 55,
    prerequisites: [
      { type: "major", oneOf: ["Psychology", "Undeclared"] },
      { type: "monthMin", month: 18 },
    ],
    once: true,
    choices: [
      {
        id: "volunteer_continue",
        label: "Take a recurring shift",
        effects: { growth: 10, social: 6, wellbeing: 4, education: 4 },
        setFlags: ["peer_listener"],
      },
      {
        id: "volunteer_one",
        label: "Try one shift; protect your bandwidth",
        effects: { growth: 6, wellbeing: 6 },
      },
    ],
  },
  {
    id: "major_urban_hearing",
    title: "City Council Hearing",
    location: "Municipal building",
    narrative:
      "A bus route cut threatens the night-shift workers you interviewed for class. Public comment sign-up is first come, first heard.",
    priority: 54,
    prerequisites: [
      { type: "major", oneOf: ["Urban Studies"] },
      { type: "monthMin", month: 22 },
    ],
    once: true,
    choices: [
      {
        id: "hearing_speak",
        label: "Read your two minutes at the mic",
        effects: { growth: 12, career: 6, social: 4, wellbeing: -4 },
        setFlags: ["civic_voice"],
      },
      {
        id: "hearing_notes",
        label: "Take notes for the coalition; back up a speaker",
        effects: { education: 6, social: 6 },
      },
    ],
  },
  {
    id: "quarter_life_brunch",
    title: "Saturday Brunch",
    location: "Noisy diner",
    narrative:
      "Half your friends have titles; half have question marks. Someone orders pancakes like a stability totem.",
    priority: 42,
    prerequisites: [{ type: "monthMin", month: 88 }],
    once: true,
    choices: [
      {
        id: "brunch_honest",
        label: "Admit you're still figuring it out",
        effects: { wellbeing: 10, social: 8, growth: 6 },
        setFlags: ["quarter_life_honest"],
      },
      {
        id: "brunch_network",
        label: "Trade job leads; keep it practical",
        effects: { career: 8, social: 4 },
      },
    ],
  },
  {
    id: "maya_reunion_visit",
    title: "{rm} Flies In",
    location: "Airport pickup lane",
    narrative:
      "{rm} visits your city for forty-eight hours. Friendship maintenance is scheduling plus laughter plus forgiving bad traffic.",
    variants: [
      {
        when: [{"type": "flag", "id": "maya_abroad_support"}],
        text: "{rm_She}'s flying in from Lisbon, jet-lagged and loud, and {rm_she} still tells people you're the reason {rm_she} clicked Accept.",
      },
      {
        when: [{"type": "flag", "id": "roommate_adult"}],
        text: "{rm_She} takes one look at your new place and reorganizes the spice rack without asking.",
      },
    ],
    priority: 41,
    prerequisites: [
      { type: "npcCloseness", npcId: "maya", min: 50 },
      { type: "monthMin", month: 96 },
    ],
    once: true,
    npcFocus: ["maya"],
    choices: [
      {
        id: "maya_tour",
        label: "Play tourist in your own town",
        effects: { social: 12, wellbeing: 10, money: -90 },
        npcEffects: { maya: { closeness: 10, status: "close" } },
      },
      {
        id: "maya_quiet",
        label: "Cook in; talk about the hard year",
        effects: { wellbeing: 12, growth: 8 },
        npcEffects: { maya: { closeness: 8 } },
      },
    ],
  },
  {
    id: "study_abroad_offer",
    title: "Semester Elsewhere",
    location: "Study abroad office",
    narrative:
      "A brochure promises cobblestones and a different version of your voice in another language. Credits transfer — mostly. Your friend group will keep going without you.",
    priority: 56,
    prerequisites: [
      { type: "monthMin", month: 20 },
      { type: "stat", key: "education", min: 48 },
    ],
    once: true,
    choices: [
      {
        id: "abroad_go",
        label: "Apply for the spring exchange",
        effects: { education: 12, growth: 10, social: -6, money: -400 },
        setFlags: ["studied_abroad"],
        advanceMonths: 6,
      },
      {
        id: "abroad_stay",
        label: "Stay; deepen roots on campus",
        effects: { social: 8, education: 4 },
        npcEffects: { maya: { closeness: 6 } },
        setFlags: ["stayed_campus"],
      },
    ],
  },
  {
    id: "alex_coffee",
    title: "Coffee with Dana",
    location: "Cafe on 4th",
    narrative:
      "Dana slides over an oat latte. \"You look like someone who needs a win that isn't on a performance review.\" They've been around long enough to know which teams in town are actually good.",
    priority: 50,
    prerequisites: [{ type: "flag", id: "job_corporate" }, { type: "monthMin", month: 54 }],
    once: true,
    npcFocus: ["alex"],
    choices: [
      {
        id: "alex_vent",
        label: "Vent about work; ask for advice",
        effects: { wellbeing: 8, career: 4 },
        npcEffects: { alex: { closeness: 10, status: "friend" } },
      },
      {
        id: "alex_refer",
        label: "Ask quietly about other teams",
        effects: { career: 8 },
        npcEffects: { alex: { closeness: 6 } },
        setFlags: ["alex_referral"],
      },
    ],
  },
  {
    id: "side_hustle_weekend",
    title: "Weekend Project Money",
    location: "Your kitchen table",
    narrative:
      "A neighbor offers cash if you'll photograph her bakery's new menu. The middle school down the street needs a Saturday chess coach. None of it is glamorous, but it pays and it's yours.",
    priority: 47,
    prerequisites: [{ type: "monthMin", month: 58 }],
    once: true,
    choices: [
      {
        id: "hustle_tutor",
        label: "Coach the Saturday chess club",
        effects: { money: 280, education: 4, wellbeing: -4 },
        setFlags: ["side_tutor"],
      },
      {
        id: "hustle_freelance",
        label: "Take photo gigs for local shops",
        effects: { money: 350, career: 6, wellbeing: -6 },
        setFlags: ["side_freelance"],
      },
      {
        id: "hustle_rest",
        label: "Protect weekends; pass for now",
        effects: { wellbeing: 10, growth: 4 },
      },
    ],
  },
  {
    id: "jordan_space",
    title: "Honest Distance",
    location: "Text thread",
    narrative:
      "Jordan sends a long message asking for clarity after your last talk. You can respond with kindness without reopening what you closed.",
    priority: 71,
    prerequisites: [
      { type: "flag", id: "jordan_rejected" },
      { type: "monthMin", month: 74 },
    ],
    once: true,
    npcFocus: ["jordan"],
    choices: [
      {
        id: "jordan_kind_boundary",
        label: "Wish {j_him} well; keep friendship off the table for now",
        effects: { growth: 8, wellbeing: 6 },
        npcEffects: { jordan: { status: "distant", closeness: -4 } },
        setFlags: ["jordan_boundary_respected"],
      },
      {
        id: "jordan_mute",
        label: "Block the number; no drama",
        effects: { wellbeing: 4 },
        npcEffects: { jordan: { status: "blocked" } },
        setFlags: ["jordan_blocked"],
      },
    ],
  },
  {
    id: "wedding_plus_one",
    title: "Plus-One Dilemma",
    location: "Inbox invitation",
    narrative:
      "Sam's cousin's wedding has an open bar and a poorly assigned seating chart. The invite allows a guest, and the RSVP card wants a name by Friday.",
    variants: [
      {
        when: [{"type": "flag", "id": "jordan_romance"}, {"type": "notFlag", "id": "jordan_drifted"}],
        text: "You and Jordan have been together long enough that people ask about {j_him} by name, and not so long that writing it on a card feels casual.",
      },
      {
        when: [{"type": "flag", "id": "jordan_followthrough"}],
        text: "Jordan would have to take the Friday bus in from Harberview. {j_He}'s already checked the schedule.",
      },
    ],
    priority: 43,
    prerequisites: [{ type: "monthMin", month: 76 }],
    once: true,
    choices: [
      {
        id: "wedding_friend",
        label: "Bring {rm}; take over the dance floor together",
        effects: { social: 10, money: -120, wellbeing: 6 },
        npcEffects: { maya: { closeness: 8 } },
      },
      {
        id: "wedding_jordan",
        label: "Write Jordan's name on the RSVP card",
        detail: "Your first official anything, together.",
        requires: [
          { type: "flag", id: "jordan_romance" },
          { type: "notFlag", id: "jordan_drifted" },
        ],
        effects: { social: 8, wellbeing: 8, money: -140 },
        npcEffects: { jordan: { closeness: 6, trust: 4 } },
        setFlags: ["jordan_public"],
        journalNote: "Brought Jordan to Sam's cousin's wedding. We closed down the dance floor.",
      },
      {
        id: "wedding_solo",
        label: "Go alone; dance badly with confidence",
        effects: { growth: 8, social: 6, wellbeing: 4 },
      },
      {
        id: "wedding_skip",
        label: "Send a gift; skip the travel",
        effects: { money: -80, wellbeing: 4, social: -2 },
      },
    ],
  },
  {
    id: "therapy_checkin",
    title: "Session Notes",
    location: "Telehealth window",
    narrative:
      "Your therapist asks what progress looks like when it's boring. You say: sleeping through the night, answering texts the same day, not rehearsing arguments in the shower. She writes it down like it matters. It does.",
    priority: 49,
    prerequisites: [
      { type: "flag", id: "therapy_started" },
      { type: "monthMin", month: 68 },
    ],
    once: true,
    choices: [
      {
        id: "therapy_continue",
        label: "Keep weekly sessions",
        effects: { wellbeing: 12, money: -80, growth: 8 },
      },
      {
        id: "therapy_spacing",
        label: "Move to biweekly",
        effects: { wellbeing: 8, money: -40 },
      },
    ],
  },
  {
    id: "riley_collab_reprise",
    title: "Kit's Late-Night Ping",
    location: "Workshop",
    narrative:
      "Kit's robot arm finally grips reliably — it picked up an egg tonight without making an omelet. They want a collaborator for a demo at the children's museum. Not forever, just a season.",
    priority: 46,
    prerequisites: [
      { type: "flag", id: "club_robotics" },
      { type: "monthMin", month: 72 },
    ],
    once: true,
    npcFocus: ["riley"],
    choices: [
      {
        id: "riley_yes",
        label: "Help ship the demo",
        effects: { career: 10, social: 6, growth: 8, wellbeing: -4 },
        npcEffects: { riley: { closeness: 10, status: "close" } },
        setFlags: ["riley_demo"],
      },
      {
        id: "riley_later",
        label: "Cheer from the audience instead",
        effects: { social: 4, wellbeing: 4 },
        npcEffects: { riley: { closeness: 2 } },
      },
    ],
  },
  {
    id: "life_continues",
    title: "Ordinary Tuesday",
    location: "Bus / desk / couch",
    narrative:
      "No montage music. Laundry, a half-finished text, weather you didn't dress for. Life continues between the scenes worth journaling.",
    priority: 5,
    once: false,
    advanceMonths: 0,
    choices: [
      {
        id: "continue_walk",
        label: "Take a long walk without podcasts",
        effects: { wellbeing: 6, growth: 4 },
        advanceMonths: 3,
      },
      {
        id: "continue_network",
        label: "Catch up with someone you miss",
        effects: { social: 6, wellbeing: 4 },
        advanceMonths: 3,
      },
      {
        id: "continue_skill",
        label: "Spend evenings on a skill course",
        effects: { education: 6, career: 4 },
        advanceMonths: 4,
      },
    ],
  },
  {
    id: "finale_threshold",
    title: "Thirty",
    location: "Wherever you are",
    narrative:
      "The timeline catches up. Not a finish line — a checkpoint. You breathe in. Before the candles and the photos, you flip back through the journal you've half-kept all decade.",
    priority: 99,
    prerequisites: [{ type: "monthMin", month: 140 }],
    once: true,
    choices: [
      {
        id: "finale_open_journal",
        label: "Read your journal before the epilogue",
        effects: { growth: 4 },
        setFlags: ["finale_ready"],
        advanceMonths: 1,
      },
    ],
  },
  {
    id: "ending_the_one_who_stayed",
    title: "The One Who Stayed",
    location: "Epilogue",
    isEnding: true,
    endingId: "the_one_who_stayed",
    priority: 0,
    narrative:
      "At thirty, Jordan still sends you a photo of terrible coffee every morning, even though most days you're standing right next to {j_him} when {j_he} takes it. You remember the roof at Marlowe and the first true thing you traded under fake stars. You remember the Friday buses to Harberview, the Sunday calls that ran past midnight, and the lease neither of you signed until you'd both said the thing out loud. None of it was a movie scene. It was a decade of choosing each other on ordinary days, especially the inconvenient ones. Jordan stayed. So did you.",
    variants: [
      {
        when: [{"type": "stat", "key": "career", "min": 70}, {"type": "flag", "id": "career_committed"}],
        text: "The work held, too. Your name is on things people rely on, and you got there without making Jordan the cost. {j_He} still comes to the launch nights, steals the good snacks, and asks the one question nobody in the room wanted asked. You built a career and a life at the same kitchen table, and neither had to lose for the other to count.",
      },
      {
        when: [{"type": "flag", "id": "shared_calendar"}],
        text: "The shared calendar is still color-coded, and the color for \"us\" still gets booked first.",
      },
      {
        when: [{"type": "flag", "id": "jordan_public"}],
        text: "In a drawer there's a photo from Sam's cousin's wedding — the first time you wrote Jordan's name on anything official.",
      },
      {
        when: [{"type": "flag", "id": "creative_masterwork"}],
        text: "Jordan was in the front row at the showcase and still quotes the card with your name spelled almost right.",
      },
      {
        when: [{"type": "npcStatus", "npcId": "maya", "oneOf": ["close"]}],
        text: "{rm} calls the two of you \"inevitable\" every time {rm_she} visits, which is annoying, because {rm_she}'s right.",
      },
      {
        when: [{"type": "flag", "id": "jordan_roof_again"}],
        text: "Some nights you still take the good blanket up to the roof and trade one true thing each. It never got old.",
      },
    ],
    choices: [
      {
        id: "end_stayed_ok",
        label: "Close this chapter",
        effects: { wellbeing: 4 },
      },
    ],
  },
  {
    id: "ending_career_arc",
    title: "Built Something Lasting",
    location: "Epilogue",
    isEnding: true,
    endingId: "career_arc",
    priority: 0,
    narrative:
      "At thirty, your name is on work people actually use. The promotions, the launches, and too many late nights turned into the kind of expertise people call you for. Some friendships thinned, and you noticed. You fund one small scholarship at Marlowe anyway, for students working two jobs. You didn't win everything. You built something that will outlast the version of you who doubted it.",
    variants: [
      {
        when: [{"type": "npcStatus", "npcId": "alex", "oneOf": ["friend", "close"]}],
        text: "Dana sends a one-word text whenever your work shows up somewhere unexpected: \"Called it.\"",
      },
      {
        when: [{"type": "flag", "id": "startup_allin"}],
        text: "Theo's shop has a second location now, and your names are painted side by side over the door.",
      },
    ],
    choices: [
      {
        id: "end_career_ok",
        label: "Close this chapter",
        effects: { growth: 4 },
      },
    ],
  },
  {
    id: "ending_found_family",
    title: "Chosen Family",
    location: "Epilogue",
    isEnding: true,
    endingId: "found_family",
    priority: 0,
    narrative:
      "Birthdays overlap on a shared calendar nobody remembers creating. The group thread has run unbroken for years. Someone's kid calls you by a nickname you didn't pick and can't escape. Love took a lot of shapes this decade, and the steadiest ones sat across from you at a potluck table. At thirty, home isn't an address. It's the people who still show up.",
    variants: [
      {
        when: [{"type": "npcStatus", "npcId": "maya", "oneOf": ["friend", "close"]}],
        text: "{rm} still runs the shared calendar, and still color-codes your birthday in a shade {rm_she} calls \"chaotic.\"",
      },
      {
        when: [{"type": "npcStatus", "npcId": "drew", "oneOf": ["friend", "close"]}],
        text: "Drew drives in from {hometown} for every potluck and always brings the same casserole.",
      },
      {
        when: [{"type": "npcStatus", "npcId": "jordan", "oneOf": ["friend", "close"]}, {"type": "notFlag", "id": "jordan_romance"}],
        text: "Jordan is the one who calls first when something good happens, and the one you call when it doesn't.",
      },
    ],
    choices: [{ id: "end_family_ok", label: "Close this chapter" }],
  },
  {
    id: "ending_creative_path",
    title: "The Work You Needed to Make",
    location: "Epilogue",
    isEnding: true,
    endingId: "creative_path",
    priority: 0,
    narrative:
      "Something finally made it out of your head and into the world, and strangers have held it in their hands. Money is tighter than it is for your friends with titles, but you own your Tuesdays. Prof. Ellis comes to the opening, stands in the back, and sends a one-line email afterward: \"Specific. Honest. Kind. Told you.\"",
    choices: [{ id: "end_creative_ok", label: "Close this chapter" }],
  },
  {
    id: "ending_quiet_acceptance",
    title: "Peace with the Detours",
    location: "Epilogue",
    isEnding: true,
    endingId: "quiet_acceptance",
    priority: 0,
    narrative:
      "You still wonder sometimes — about the road you didn't take, the person you didn't call back, the city you never moved to. Wonder isn't regret unless you feed it. Rest helped. Honest friends helped. Sunlight helped more than you expected. At thirty, you measure a good year in full nights of sleep and conversations where nobody pretended.",
    variants: [
      {
        when: [{"type": "flag", "id": "jordan_parted"}],
        text: "Sometimes you think about Jordan and the kitchen counter. It was the right call. Right calls can still ache.",
      },
    ],
    choices: [{ id: "end_quiet_ok", label: "Close this chapter" }],
  },
  {
    id: "ending_balanced_life",
    title: "A Life in Full",
    location: "Epilogue",
    isEnding: true,
    endingId: "balanced_life",
    priority: 0,
    narrative:
      "No single label fits, and you've stopped needing one. Work is steady, friends are imperfect and present, health is a project, not a trophy. A couple of wrong turns became the stories you tell best. Somewhere back at orientation, one small choice nudged everything after it. The butterfly effect is real — but so is your ability to keep walking.",
    choices: [{ id: "end_balanced_ok", label: "Close this chapter" }],
  },
];

export const SCENE_MAP: Record<string, Scene> = Object.fromEntries(
  SCENES.map((s) => [s.id, s])
);
