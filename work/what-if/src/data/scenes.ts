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
        detail: "Meet people before impostor syndrome sets in.",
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
      "Your roommate Maya has already claimed the desk by the window and labeled the mini-fridge shelves in painter's tape. \"I'm not obsessive,\" she says, \"I just believe in boundaries.\" Through the cinderblock hallway you hear someone's speaker playing a song you will associate with this year forever.",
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
      "Prof. Ellis writes three words on the board: SPECIFIC. HONEST. KIND. Jordan leans over and whispers that 'kind' is doing a lot of work for a writing seminar. You balance four courses, a meal plan, and the feeling that everyone else downloaded a secret manual.",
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
        label: "Skip one optional section to explore the library stacks",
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
      "The grilled cheese is either legendary or a felony depending on who you ask. Jordan waves you over to a table debating whether cities should ban cars. Maya texts asking if you're eating or spiraling about your major.",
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
        label: "Eat with Maya and actually answer the major question",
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
        label: "Stay home; invite Maya for tea and a movie",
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
      "Fold-out tables flap in the wind. Riley demonstrates a robot that delivers stickers. Casey hands you a flyer about a student marketplace app. Prof. Ellis mentions the literary magazine is accepting essays.",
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
        label: "Help Casey prototype the campus marketplace",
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
      "Highlighters run dry. Someone cries quietly behind a plant. Your calendar is a crime scene. This week will not define your entire life — but it will pretend to.",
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
        label: "Take a nightly walk with Maya instead of a fourth coffee",
        effects: { wellbeing: 10, education: 4 },
        npcEffects: { maya: { closeness: 8 } },
      },
    ],
  },
  {
    id: "winter_break_home",
    title: "Greyton in December",
    location: "Parents' kitchen",
    narrative:
      "Your hometown smells like wood stove and questions. Drew texts: \"u back?\" College changed your vocabulary; home changed nothing and everything at once.",
    priority: 70,
    prerequisites: [{ type: "monthMin", month: 4 }],
    once: true,
    npcFocus: ["drew"],
    choices: [
      {
        id: "winter_drew",
        label: "Meet Drew at the river overlook",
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
      "Registration opens at 7 a.m. Maya switched majors twice; Jordan declared three. Your advisor slides a flowchart across the desk like a map of possible futures.",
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
        id: "sophomore_leave_team",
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
      "Internship offers. Startup rumors. Maya invites you on a cheap road trip. Your bank account has opinions.",
    priority: 68,
    prerequisites: [{ type: "monthMin", month: 18 }],
    once: true,
    choices: [
      {
        id: "summer_corporate",
        label: "Take the paid corporate internship",
        effects: { career: 14, money: 800, wellbeing: -4 },
        setFlags: ["intern_corporate", "career_committed"],
        exclusiveGroup: "summer_path",
      },
      {
        id: "summer_startup",
        label: "Join Casey's summer build sprint unpaid",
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
    id: "junior_project_night",
    title: "All-Nighter Ethics",
    location: "Engineering lab / writing studio",
    narrative:
      "Whether it's code, prose, or a prototype chassis, the project stops being assignment and starts being yours. Riley yawns; Ellis leaves coffee money on the desk.",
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
        label: "Split credit; build it with Riley or Jordan",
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
      "Families in the back. Classmates in the front trying not to check phones. Your capstone is a lens on who you've been practicing becoming.",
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
        label: "Acknowledge the team's help on stage",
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
      "Mortarboards in spring air. Prof. Ellis nods from the faculty section. You scan for faces that matter — some who stayed, some who drifted, some who are only memory now.",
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
    location: "Downtown Greyton",
    narrative:
      "First month's rent stings. Maya might be a roommate again — or Jordan, if budgets align. Casey texts about a co-working space downtown.",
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
      "Three rounds. Whiteboard question. HR smile. You wonder if they're hiring a person or a projection of one.",
    priority: 58,
    prerequisites: [{ type: "sceneDone", sceneId: "first_apartment" }],
    once: true,
    choices: [
      {
        id: "job_accept",
        label: "Accept the offer with negotiating one PTO week",
        effects: { career: 16, money: 400, wellbeing: 4 },
        setFlags: ["job_corporate"],
        npcEffects: { alex: { closeness: 10, status: "acquaintance" } },
      },
      {
        id: "job_decline",
        label: "Decline; the culture fit felt off",
        effects: { growth: 8, career: -4, wellbeing: 6 },
        setFlags: ["job_picky"],
      },
      {
        id: "job_counter_startup",
        label: "Take a lower salary at a mission-driven startup",
        effects: { career: 10, money: 150, growth: 8 },
        setFlags: ["job_startup"],
        npcEffects: { casey: { closeness: 6 } },
      },
    ],
  },
  {
    id: "startup_fork",
    title: "The Pitch Night",
    location: "Warehouse co-working space",
    narrative:
      "Casey's slide deck has eleven fonts and one brilliant insight. An angel investor asks about churn. You hold the clicker — somehow you're on the stage too.",
    priority: 55,
    prerequisites: [{ type: "flag", id: "club_startup" }],
    once: true,
    choices: [
      {
        id: "startup_full_time",
        label: "Quit your day job plan; go all in",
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
        label: "Wish Casey luck; return to your own path",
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
      "A thin letter. A thicker letter. Prof. Ellis offers to write another recommendation if you defer.",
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
    location: "River overlook",
    narrative:
      "Drew shows up with two coffees. You haven't spoken honestly since high school. Old friendship isn't a time machine — but it might be a bridge.",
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
      "Your calendar notified you of \"free time\" and you laughed. Anxiety is not a personality. Sleep is not a moral failing.",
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
    location: "Office / Zoom",
    narrative:
      "Your manager uses the phrase \"next level.\" Whether it's a startup milestone or corporate ladder rung, someone believes you're ready. You wonder what you'll trade for it.",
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
        label: "Decline; protect evenings for your craft",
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
      "Your mother saved your old trophies. Your sibling asks whether you're \"still doing the robot thing\" or \"writing that blog.\" You are many things, compressed for small talk.",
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
      "The room smells like varnish and nervous sweat. Your writing, robot, or side project faces people who didn't live inside your head while you made it.",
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
      "Jordan asks if you've ever thought about \"us.\" Maya admits she's considering moving abroad. Neither moment is a rom-com climax — just two adults with timing that doesn't rhyme.",
    priority: 44,
    prerequisites: [
      { type: "npcCloseness", npcId: "jordan", min: 40 },
      { type: "monthMin", month: 72 },
    ],
    once: true,
  choices: [
      {
        id: "cross_romantic_try",
        label: "Explore romance with Jordan honestly",
        effects: { social: 6, wellbeing: 4, growth: 6 },
        npcEffects: { jordan: { closeness: 10, status: "close" } },
        setFlags: ["jordan_romance"],
      },
      {
        id: "cross_platonic",
        label: "Keep Jordan as a close friend; say so clearly",
        effects: { social: 8, wellbeing: 8 },
        npcEffects: { jordan: { closeness: 6, status: "close" } },
        setFlags: ["jordan_platinum"],
      },
      {
        id: "cross_jordan_reject",
        label: "Say you're not interested; mean it kindly",
        effects: { wellbeing: 4, growth: 4 },
        npcEffects: { jordan: { closeness: -10, status: "strained" } },
        setFlags: ["jordan_rejected"],
      },
      {
        id: "cross_maya_support",
        label: "Prioritize helping Maya plan her move",
        effects: { social: 10, wellbeing: 6 },
        npcEffects: { maya: { closeness: 12, status: "close" } },
        setFlags: ["maya_abroad_support"],
      },
    ],
  },
  {
    id: "tight_budget",
    title: "Rent Week",
    location: "Online banking app",
    narrative:
      "The number is red-adjacent. Toast for dinner. Pride negotiating with practicality.",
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
        label: "Cut subscriptions; roommate potluck week",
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
      "Subject: \"Proud, and a question.\" Ellis read your old essay again. They wonder if you'll teach a night class for returning students.",
    priority: 38,
    prerequisites: [{ type: "npcCloseness", npcId: "ellis", min: 30 }],
    once: true,
    choices: [
      {
        id: "mentor_yes",
        label: "Say yes; try teaching one term",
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
      "Alex from work pulls weeds beside you. Kids paint signs. Nobody checks email for two hours.",
    priority: 36,
    prerequisites: [{ type: "monthMin", month: 78 }],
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
      "Funding fell through, layoffs landed, or the launch flopped. The setback is real. The story you tell about it is still being written.",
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
        label: "Pivot industries with Alex's referral",
        effects: { career: 8, social: 4 },
        npcEffects: { alex: { closeness: 8 } },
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
        label: "Live-tweet notes; support a speaker",
        effects: { education: 6, social: 6 },
      },
    ],
  },
  {
    id: "quarter_life_brunch",
    title: "Quarter-Life Brunch",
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
    title: "Maya Flies In",
    location: "Airport pickup lane",
    narrative:
      "Maya visits your city for forty-eight hours. Friendship maintenance is scheduling plus laughter plus forgiving bad traffic.",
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
    title: "Coffee with Alex",
    location: "Cafe on 4th",
    narrative:
      "Alex Mercer slides over an oat latte. \"You look like a person who needs a win that's not on a performance review.\" Office gossip is optional; honesty is not.",
    priority: 50,
    prerequisites: [{ type: "monthMin", month: 54 }],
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
      "A neighbor pays you to fix a website. A former classmate wants tutoring. The gig economy is not glamorous — but it's flexible.",
    priority: 47,
    prerequisites: [{ type: "monthMin", month: 58 }],
    once: true,
    choices: [
      {
        id: "hustle_tutor",
        label: "Tutor intro courses online",
        effects: { money: 280, education: 4, wellbeing: -4 },
        setFlags: ["side_tutor"],
      },
      {
        id: "hustle_freelance",
        label: "Freelance creative tech gigs",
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
        label: "Wish them well; keep friendship off the table for now",
        effects: { growth: 8, wellbeing: 6 },
        npcEffects: { jordan: { status: "distant", closeness: -4 } },
        setFlags: ["jordan_boundary_respected"],
      },
      {
        id: "jordan_mute",
        label: "Mute the thread; no drama",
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
      "Sam's cousin's wedding has an open bar and a poorly assigned seating chart. The invite allows a guest — not a metaphor for your entire future.",
    priority: 43,
    prerequisites: [{ type: "monthMin", month: 76 }],
    once: true,
    choices: [
      {
        id: "wedding_friend",
        label: "Bring Maya as friends-only dates",
        effects: { social: 10, money: -120, wellbeing: 6 },
        npcEffects: { maya: { closeness: 8 } },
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
      "Your therapist asks what progress looks like when it's boring: fewer spirals, more sleep, telling the truth before it hardens.",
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
    title: "Riley's Late-Night Ping",
    location: "Workshop",
    narrative:
      "Riley's robot arm finally grips reliably. They want a collaborator for a community demo — not a commitment forever, just a season.",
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
      "The timeline catches up. Not a finish line — a checkpoint. You breathe in. The simulator is kind enough to let you look back.",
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
    id: "ending_career_arc",
    title: "Built Something Lasting",
    location: "Epilogue",
    isEnding: true,
    endingId: "career_arc",
    priority: 0,
    narrative:
      "At thirty, your name sits on work that outlived your doubts. Promotions, launches, and late nights accumulated into expertise. Some friendships thinned — you notice — but you donate to a scholarship fund anyway. Jordan sends a meme; Maya visits when she's in town. You didn't win everything. You built something that helps people you'll never meet.",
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
      "Birthdays overlap on a shared calendar. You are auntie-or-uncle by choice to someone's kid. Romance was episodic, friendship was the constant. Drew texts every Sunday. Riley ships you gadgets that beep for no reason. At thirty, home is a group thread and a potluck table — not a checklist you failed.",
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
      "The magazine piece, the robot, the unfinished novel — something made it out of your head. Teaching nights surprised you. Money is tighter than your corporate peers, but you own your Tuesdays. Prof. Ellis attends your reading and doesn't cry. (Much.)",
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
      "You still wonder about the startup, the romance, the city you never moved to. Wonder isn't regret unless you feed it. Therapy helped. Sunlight helped more than you expected. At thirty, you measure success in slept nights and honest conversations.",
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
      "No single label fits. Work steady, friends imperfect, health a project not a trophy. You made wrong turns that became inside jokes. The butterfly effect is real — but so is your ability to keep walking.",
    choices: [{ id: "end_balanced_ok", label: "Close this chapter" }],
  },
];

export const SCENE_MAP: Record<string, Scene> = Object.fromEntries(
  SCENES.map((s) => [s.id, s])
);