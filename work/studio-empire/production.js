import { renderMemo } from "./render-cache.js";
import { eligibleHistoricalFilms } from "./history.js";
import {
  assetFilmingSlots,
  assetPostSlots,
  assetInternalFilmingSlots,
  assetInternalPostSlots,
  initRealEstate,
  projectFacilityModifiers,
  realEstateBonuses,
  realEstateBookValue,
  reservedRivalFilmingSlots,
  reservedRivalPostSlots,
} from "./realestate.js";
import { studioIpAssetValue } from "./ip.js";
import { tvValuation } from "./tv.js";
import { talentAvailableWeek } from "./operating-division-benefits.js";
import { check, clamp, date, news, sum } from "./world.js";
import { isSoldStudioFilm } from "./sold-film.js";
import { novuxProductionModifiers } from "./novux.js";
import { operatingDivisionBenefits } from "./operating-division-benefits.js";

export const MAX_FACILITY = 10;

export const VIRTUAL_STAGES = [
  {
    tier: 0,
    name: "Practical Stages Only",
    cost: 0,
    upkeep: 0,
    costDiscount: 0,
    weekReduction: 0,
    qualityBonus: 0,
    bonusStages: 0,
    description: "Traditional soundstages and location shoots.",
  },
  {
    tier: 1,
    name: "LED Volume Stage",
    cost: 12000,
    upkeep: 120,
    costDiscount: 0.08,
    weekReduction: 1,
    qualityBonus: 3,
    bonusStages: 0,
    description:
      "In-camera LED backdrop stage: -8% shoot cost, -1 filming week, +3 visual craft.",
  },
  {
    tier: 2,
    name: "Dual LED Volume Complex",
    cost: 35000,
    upkeep: 280,
    costDiscount: 0.15,
    weekReduction: 2,
    qualityBonus: 6,
    bonusStages: 0,
    description:
      "Multi-stage virtual backlot: -15% shoot cost, -2 filming weeks, +6 visual craft.",
  },
  {
    tier: 3,
    name: "Novux Sphere",
    cost: 90000,
    upkeep: 550,
    costDiscount: 0.22,
    weekReduction: 3,
    qualityBonus: 10,
    bonusStages: 1,
    description:
      "Flagship 360-degree volumetric Novux Sphere stage: -22% shoot cost, -3 filming weeks, +10 visual craft, +1 virtual soundstage.",
  },
];

export const REMOVED_FICTIONAL_PRODUCERS = [
  { id: 0, name: "Elena Vance" },
  { id: 1, name: "Marcus Sterling" },
  { id: 2, name: "Priya Nair" },
  { id: 3, name: "Devon Brooks" },
  { id: 4, name: "Claire Moreau" },
  { id: 5, name: "Kenji Takahashi" },
  { id: 6, name: "Hannah Lindqvist" },
  { id: 7, name: "Rafael Ortiz" },
  { id: 8, name: "Tessa Holloway" },
  { id: 9, name: "Omar Al-Mansoor" },
  { id: 10, name: "Nadia Kowalski" },
  { id: 11, name: "Grant Callahan" },
];
const REMOVED_FICTIONAL_PRODUCER_NAMES = new Set(REMOVED_FICTIONAL_PRODUCERS.map((p) => p.name));

export const PRODUCER_ROSTER = [
  {
    id: 12,
    name: "Kevin Feige",
    genre: "Superhero",
    secondary: "Sci-Fi",
    skill: 97,
    budgetControl: 91,
    fee: 2600,
    rep: 97,
    studioAffiliation: "Marvel Studios",
    dualExecutive: true,
    executiveRole: "President, Marvel Studios",
    historicalTitles: ["Iron Man", "Iron Man 2", "Thor", "Captain America: The First Avenger", "The Avengers", "Iron Man 3", "Thor: The Dark World", "Captain America: The Winter Soldier", "Guardians of the Galaxy", "Avengers: Age of Ultron", "Ant-Man", "Captain America: Civil War", "Doctor Strange", "Guardians of the Galaxy Vol. 2", "Thor: Ragnarok", "Black Panther", "Avengers: Infinity War", "Ant-Man and the Wasp", "Captain Marvel", "Avengers: Endgame", "Shang-Chi and the Legend of the Ten Rings", "Doctor Strange in the Multiverse of Madness", "Black Panther: Wakanda Forever", "Guardians of the Galaxy Vol. 3", "Deadpool & Wolverine"],
    historicalAwards: [{ year: 2018, title: "Black Panther", category: "Best Picture", show: "Academy Awards", win: false }],
    bio: "Architect of the Marvel Cinematic Universe; serves as both President of Marvel Studios and credited lead producer.",
  },
  {
    id: 13,
    name: "Kathleen Kennedy",
    genre: "Sci-Fi",
    secondary: "Action",
    skill: 93,
    budgetControl: 86,
    fee: 2200,
    rep: 94,
    studioAffiliation: "Lucasfilm",
    dualExecutive: true,
    executiveRole: "President, Lucasfilm",
    historicalTitles: ["Jurassic Park", "Star Wars: Episode VII - The Force Awakens", "Rogue One: A Star Wars Story", "Star Wars: Episode VIII - The Last Jedi", "Star Wars: Episode IX - The Rise of Skywalker"],
    historicalAwards: [{ year: 1993, title: "Jurassic Park", category: "Producer of the Year", show: "Academy Awards", win: true }],
    bio: "Legendary blockbuster producer and President of Lucasfilm with decades of tentpole credits.",
  },
  {
    id: 14,
    name: "Jason Blum",
    genre: "Horror",
    secondary: "Thriller",
    skill: 92,
    budgetControl: 98,
    fee: 1500,
    rep: 92,
    studioAffiliation: "Blumhouse Productions",
    dualExecutive: true,
    executiveRole: "Founder & CEO, Blumhouse Productions",
    historicalTitles: ["Paranormal Activity", "Insidious", "The Purge", "Split", "Get Out", "Happy Death Day", "Halloween", "Us", "The Black Phone", "M3GAN", "Five Nights at Freddy's"],
    historicalAwards: [{ year: 2017, title: "Get Out", category: "Best Picture", show: "Academy Awards", win: false }],
    bio: "Micro-budget horror pioneer serving as Founder & CEO of Blumhouse and prolific credited film producer.",
  },
  {
    id: 15,
    name: "Emma Thomas",
    genre: "Sci-Fi",
    secondary: "Biopic",
    skill: 96,
    budgetControl: 94,
    fee: 2400,
    rep: 97,
    studioAffiliation: "Universal Pictures",
    dualExecutive: false,
    executiveRole: null,
    historicalTitles: ["The Dark Knight", "Inception", "The Dark Knight Rises", "Interstellar", "Dunkirk", "Oppenheimer"],
    historicalAwards: [{ year: 2023, title: "Oppenheimer", category: "Best Picture", show: "Academy Awards", win: true }, { year: 2023, title: "Oppenheimer", category: "Producer of the Year", show: "Academy Awards", win: true }],
    bio: "Academy Award-winning producer of large-format auteur blockbusters delivered on schedule and under budget.",
  },
  {
    id: 16,
    name: "Jerry Bruckheimer",
    genre: "Action",
    secondary: "Disaster",
    skill: 91,
    budgetControl: 87,
    fee: 2100,
    rep: 92,
    studioAffiliation: "Paramount Pictures",
    dualExecutive: false,
    executiveRole: null,
    historicalTitles: ["Pirates of the Caribbean: Dead Man's Chest", "Pirates of the Caribbean: At World's End", "Pirates of the Caribbean: On Stranger Tides", "Top Gun: Maverick"],
    historicalAwards: [{ year: 2022, title: "Top Gun: Maverick", category: "Best Picture", show: "Academy Awards", win: false }],
    bio: "High-concept spectacle producer behind some of Hollywood's biggest theatrical crowd-pleasers.",
  },
  {
    id: 17,
    name: "David Heyman",
    genre: "Fantasy",
    secondary: "Comedy",
    skill: 93,
    budgetControl: 90,
    fee: 2000,
    rep: 94,
    studioAffiliation: "Warner Bros. Pictures",
    dualExecutive: false,
    executiveRole: null,
    historicalTitles: ["Harry Potter and the Sorcerer's Stone", "Harry Potter and the Chamber of Secrets", "Harry Potter and the Goblet of Fire", "Harry Potter and the Order of the Phoenix", "Harry Potter and the Half-Blood Prince", "Harry Potter and the Deathly Hallows: Part I", "Harry Potter and the Deathly Hallows: Part II", "Barbie"],
    historicalAwards: [{ year: 2023, title: "Barbie", category: "Best Picture", show: "Academy Awards", win: false }],
    bio: "Franchise and prestige producer spanning Harry Potter, Gravity, and Barbie.",
  },
  {
    id: 18,
    name: "Chris Meledandri",
    genre: "Animation",
    secondary: "Comedy",
    skill: 93,
    budgetControl: 96,
    fee: 1900,
    rep: 92,
    studioAffiliation: "Illumination",
    dualExecutive: true,
    executiveRole: "Founder & CEO, Illumination",
    historicalTitles: ["Despicable Me 2", "Minions", "The Secret Life of Pets", "Despicable Me 3", "Minions: The Rise of Gru", "The Super Mario Bros. Movie"],
    historicalAwards: [{ year: 2023, title: "The Super Mario Bros. Movie", category: "Producer of the Year", show: "Critics Choice Awards", win: false }],
    bio: "Animation mogul who pairs disciplined budgets with billion-dollar global family hits.",
  },
  {
    id: 19,
    name: "Amy Pascal",
    genre: "Superhero",
    secondary: "Drama",
    skill: 91,
    budgetControl: 88,
    fee: 1850,
    rep: 91,
    studioAffiliation: "Columbia Pictures",
    dualExecutive: true,
    executiveRole: "Former Co-Chairman, Sony Pictures",
    historicalTitles: ["Spider-Man: Homecoming", "Spider-Man: Into the Spider-Verse", "Spider-Man: Far from Home", "Spider-Man: No Way Home", "Spider-Man: Across the Spider-Verse", "Challengers"],
    historicalAwards: [{ year: 2018, title: "Spider-Man: Into the Spider-Verse", category: "Producer of the Year", show: "Academy Awards", win: true }],
    bio: "Veteran producer bridging Sony-Marvel Spider-Man co-productions and prestige dramas.",
  },
  {
    id: 20,
    name: "Jon Landau",
    genre: "Sci-Fi",
    secondary: "Historical Epic",
    skill: 95,
    budgetControl: 85,
    fee: 2300,
    rep: 96,
    studioAffiliation: "20th Century Studios",
    dualExecutive: false,
    executiveRole: null,
    historicalTitles: ["Titanic", "Avatar", "Avatar: The Way of Water"],
    historicalAwards: [{ year: 1997, title: "Titanic", category: "Best Picture", show: "Academy Awards", win: true }, { year: 2009, title: "Avatar", category: "Best Picture", show: "Academy Awards", win: false }, { year: 2022, title: "Avatar: The Way of Water", category: "Best Picture", show: "Academy Awards", win: false }],
    bio: "Oscar-winning producer of the highest-grossing theatrical spectacles in cinema history.",
  },
  {
    id: 21,
    name: "Barbara Broccoli",
    genre: "Action",
    secondary: "Thriller",
    skill: 90,
    budgetControl: 88,
    fee: 1750,
    rep: 92,
    studioAffiliation: "Metro-Goldwyn-Mayer",
    dualExecutive: false,
    executiveRole: null,
    historicalTitles: ["Skyfall", "Spectre", "No Time to Die"],
    historicalAwards: [],
    bio: "Custodian of global espionage cinema and long-running theatrical tentpole franchises.",
  },
  {
    id: 22,
    name: "Frank Marshall",
    genre: "Action",
    secondary: "Sci-Fi",
    skill: 90,
    budgetControl: 89,
    fee: 1800,
    rep: 92,
    studioAffiliation: "Universal Pictures",
    dualExecutive: false,
    executiveRole: null,
    historicalTitles: ["Jurassic World", "Jurassic World: Fallen Kingdom", "Jurassic World: Dominion"],
    historicalAwards: [],
    bio: "Prolific adventure producer behind blockbuster Jurassic and Indiana Jones installments.",
  },
  {
    id: 23,
    name: "Peter Safran",
    genre: "Superhero",
    secondary: "Horror",
    skill: 88,
    budgetControl: 90,
    fee: 1600,
    rep: 88,
    studioAffiliation: "Warner Bros. Pictures",
    dualExecutive: false,
    executiveRole: null,
    historicalTitles: ["Aquaman"],
    historicalAwards: [],
    bio: "Versatile genre producer spanning superhero tentpoles and lucrative horror universes.",
  },
  {
    id: 24,
    name: "Dave Filoni",
    genre: "Sci-Fi",
    secondary: "Fantasy",
    skill: 90,
    budgetControl: 88,
    fee: 1650,
    rep: 91,
    studioAffiliation: "Lucasfilm",
    dualExecutive: true,
    executiveRole: "President & Chief Creative Officer, Lucasfilm",
    historicalTitles: ["Star Wars: The Mandalorian and Grogu"],
    historicalAwards: [],
    bio: "Lucasfilm storyteller bridging animated Star Wars sagas and live-action galactic adventure.",
  },
  {
    id: 25,
    name: "Jon Favreau",
    genre: "Sci-Fi",
    secondary: "Action",
    skill: 91,
    budgetControl: 87,
    fee: 1900,
    rep: 92,
    studioAffiliation: "Fairview Entertainment",
    dualExecutive: false,
    executiveRole: null,
    historicalTitles: ["The Jungle Book", "The Lion King"],
    historicalAwards: [],
    bio: "Genre filmmaker-producer behind Iron Man, photoreal remakes, and Star Wars television.",
  },
  {
    id: 26,
    name: "George Lucas",
    genre: "Sci-Fi",
    secondary: "Fantasy",
    skill: 96,
    budgetControl: 84,
    fee: 2500,
    rep: 98,
    studioAffiliation: "Lucasfilm",
    dualExecutive: true,
    executiveRole: "Founder, Lucasfilm",
    historicalTitles: ["Star Wars Ep. IV: A New Hope", "Star Wars Ep. V: The Empire Strikes Back", "Star Wars Ep. VI: Return of the Jedi", "Star Wars Ep. I: The Phantom Menace", "Star Wars Ep. II: Attack of the Clones", "Star Wars Ep. III: Revenge of the Sith", "Raiders of the Lost Ark", "Indiana Jones and the Temple of Doom", "Indiana Jones and the Last Crusade"],
    historicalAwards: [{ year: 1977, title: "Star Wars Ep. IV: A New Hope", category: "Best Picture", show: "Academy Awards", win: false }],
    bio: "Creator of Star Wars and Indiana Jones; founder of Lucasfilm and modern franchise filmmaking.",
  },
  {
    id: 27,
    name: "Steven Spielberg",
    genre: "Sci-Fi",
    secondary: "Action",
    skill: 97,
    budgetControl: 90,
    fee: 2600,
    rep: 99,
    studioAffiliation: "Amblin Entertainment",
    dualExecutive: true,
    executiveRole: "Founder, Amblin Entertainment",
    historicalTitles: ["Jaws", "ET: The Extra-Terrestrial", "Schindler’s List", "Saving Private Ryan", "Minority Report", "Catch Me if You Can", "War of the Worlds", "Lincoln", "Ready Player One"],
    historicalAwards: [{ year: 1993, title: "Schindler’s List", category: "Best Picture", show: "Academy Awards", win: true }, { year: 1998, title: "Saving Private Ryan", category: "Best Picture", show: "Academy Awards", win: false }],
    bio: "Defining Hollywood producer-director spanning event movies, prestige drama, and Amblin tentpoles.",
  },
  {
    id: 28,
    name: "James Cameron",
    genre: "Sci-Fi",
    secondary: "Action",
    skill: 96,
    budgetControl: 78,
    fee: 2550,
    rep: 98,
    studioAffiliation: "Lightstorm Entertainment",
    dualExecutive: true,
    executiveRole: "Founder, Lightstorm Entertainment",
    historicalTitles: ["Terminator 2: Judgment Day", "True Lies", "Titanic", "Avatar", "Avatar: The Way of Water"],
    historicalAwards: [{ year: 1997, title: "Titanic", category: "Best Picture", show: "Academy Awards", win: true }, { year: 2009, title: "Avatar", category: "Best Picture", show: "Academy Awards", win: false }],
    bio: "Visionary producer of record-breaking sci-fi spectacles built around groundbreaking visual effects.",
  },
  {
    id: 29,
    name: "Peter Jackson",
    genre: "Fantasy",
    secondary: "Action",
    skill: 94,
    budgetControl: 82,
    fee: 2200,
    rep: 95,
    studioAffiliation: "WingNut Films",
    dualExecutive: false,
    executiveRole: null,
    historicalTitles: ["The Lord of the Rings: The Fellowship of the Ring", "The Lord of the Rings: The Two Towers", "The Lord of the Rings: The Return of the King", "King Kong", "The Hobbit: An Unexpected Journey", "The Hobbit: The Desolation of Smaug", "The Hobbit: The Battle of the Five Armies"],
    historicalAwards: [{ year: 2003, title: "The Lord of the Rings: The Return of the King", category: "Best Picture", show: "Academy Awards", win: true }],
    bio: "Epic fantasy producer who turned Middle-earth into a global theatrical franchise.",
  },
  {
    id: 30,
    name: "J.J. Abrams",
    genre: "Sci-Fi",
    secondary: "Action",
    skill: 90,
    budgetControl: 85,
    fee: 2000,
    rep: 91,
    studioAffiliation: "Bad Robot",
    dualExecutive: true,
    executiveRole: "Founder, Bad Robot",
    historicalTitles: ["Star Trek", "Super 8", "Star Trek Into Darkness", "Star Wars: Episode VII - The Force Awakens", "Star Wars: Episode IX - The Rise of Skywalker"],
    historicalAwards: [],
    bio: "Mystery-box producer of Star Trek and Star Wars revivals with a loyal global fan base.",
  },
  {
    id: 31,
    name: "Ridley Scott",
    genre: "Sci-Fi",
    secondary: "Historical Epic",
    skill: 92,
    budgetControl: 86,
    fee: 2100,
    rep: 94,
    studioAffiliation: "Scott Free Productions",
    dualExecutive: true,
    executiveRole: "Founder, Scott Free Productions",
    historicalTitles: ["Gladiator", "American Gangster", "Robin Hood", "Prometheus", "The Martian", "Alien: Covenant", "Gladiator II"],
    historicalAwards: [{ year: 2000, title: "Gladiator", category: "Best Picture", show: "Academy Awards", win: true }, { year: 2015, title: "The Martian", category: "Best Picture", show: "Academy Awards", win: false }],
    bio: "Prolific producer-director of science-fiction worlds and large-scale historical epics.",
  },
  {
    id: 32,
    name: "Guillermo del Toro",
    genre: "Fantasy",
    secondary: "Horror",
    skill: 93,
    budgetControl: 83,
    fee: 1750,
    rep: 94,
    studioAffiliation: "Double Dare You",
    dualExecutive: false,
    executiveRole: null,
    historicalTitles: ["Pacific Rim", "The Shape of Water"],
    historicalAwards: [{ year: 2017, title: "The Shape of Water", category: "Best Picture", show: "Academy Awards", win: true }],
    bio: "Auteur producer of dark fantasy, creature features, and awards-caliber genre films.",
  },
  {
    id: 33,
    name: "Charles Roven",
    genre: "Superhero",
    secondary: "Action",
    skill: 90,
    budgetControl: 88,
    fee: 1850,
    rep: 90,
    studioAffiliation: "Atlas Entertainment",
    dualExecutive: false,
    executiveRole: null,
    historicalTitles: ["Batman Begins", "The Dark Knight", "The Dark Knight Rises", "Man of Steel", "Batman v Superman: Dawn of Justice", "Wonder Woman", "Suicide Squad", "Justice League", "American Hustle"],
    historicalAwards: [{ year: 2013, title: "American Hustle", category: "Best Picture", show: "Academy Awards", win: false }],
    bio: "Tentpole producer behind the Dark Knight trilogy and DC theatrical universe.",
  },
  {
    id: 34,
    name: "Lorenzo di Bonaventura",
    genre: "Action",
    secondary: "Sci-Fi",
    skill: 86,
    budgetControl: 87,
    fee: 1500,
    rep: 86,
    studioAffiliation: "di Bonaventura Pictures",
    dualExecutive: false,
    executiveRole: null,
    historicalTitles: ["Transformers", "Transformers: Revenge of the Fallen", "Transformers: Dark of the Moon", "G.I. Joe: The Rise of Cobra", "G.I. Joe: Retaliation", "Transformers: Age of Extinction"],
    historicalAwards: [],
    bio: "Action-franchise producer known for Transformers and other toy-and-game adaptations.",
  },
  {
    id: 35,
    name: "Neal H. Moritz",
    genre: "Action",
    secondary: "Comedy",
    skill: 85,
    budgetControl: 90,
    fee: 1400,
    rep: 85,
    studioAffiliation: "Original Film",
    dualExecutive: false,
    executiveRole: null,
    historicalTitles: ["xXx", "2 Fast 2 Furious", "Fast & Furious", "Fast Five", "Fast and Furious 6", "Furious 7"],
    historicalAwards: [],
    bio: "Commercial producer who built the Fast & Furious series into a global action brand.",
  },
  {
    id: 36,
    name: "Avi Arad",
    genre: "Superhero",
    secondary: "Animation",
    skill: 84,
    budgetControl: 86,
    fee: 1450,
    rep: 84,
    studioAffiliation: "Marvel Studios",
    dualExecutive: false,
    executiveRole: null,
    historicalTitles: ["X-Men", "Spider-Man", "Spider-Man 2", "Hulk", "Spider-Man 3", "Iron Man"],
    historicalAwards: [],
    bio: "Early Marvel film architect who launched the modern comic-book movie cycle.",
  },
  {
    id: 37,
    name: "Phil Lord & Christopher Miller",
    genre: "Comedy",
    secondary: "Animation",
    skill: 91,
    budgetControl: 89,
    fee: 1700,
    rep: 91,
    studioAffiliation: "Lord Miller Productions",
    dualExecutive: false,
    executiveRole: null,
    historicalTitles: ["Cloudy with a Chance of Meatballs", "22 Jump Street", "The Lego Movie", "Spider-Man: Into the Spider-Verse", "Spider-Man: Across the Spider-Verse"],
    historicalAwards: [{ year: 2018, title: "Spider-Man: Into the Spider-Verse", category: "Producer of the Year", show: "Academy Awards", win: true }],
    bio: "Producing duo behind inventive comedies, Lego animation, and the Spider-Verse films.",
  },
  {
    id: 38,
    name: "Shawn Levy",
    genre: "Comedy",
    secondary: "Action",
    skill: 87,
    budgetControl: 91,
    fee: 1550,
    rep: 87,
    studioAffiliation: "21 Laps Entertainment",
    dualExecutive: true,
    executiveRole: "Founder, 21 Laps Entertainment",
    historicalTitles: ["Night at the Museum", "Night at the Museum: Battle of the Smithsonian", "Real Steel", "Night at the Museum: Secret of the Tomb", "Free Guy", "Deadpool & Wolverine"],
    historicalAwards: [],
    bio: "Crowd-pleasing producer of family adventures, studio comedies, and Marvel tentpoles.",
  },
  {
    id: 39,
    name: "Christopher McQuarrie",
    genre: "Action",
    secondary: "Thriller",
    skill: 92,
    budgetControl: 88,
    fee: 1800,
    rep: 91,
    studioAffiliation: "Paramount Pictures",
    dualExecutive: false,
    executiveRole: null,
    historicalTitles: ["Mission: Impossible - Rogue Nation", "Mission: Impossible - Fallout", "Top Gun: Maverick", "Mission: Impossible - Dead Reckoning Part One"],
    historicalAwards: [{ year: 2022, title: "Top Gun: Maverick", category: "Best Picture", show: "Academy Awards", win: false }],
    bio: "Precision action producer steering Mission: Impossible and Top Gun: Maverick.",
  },
  {
    id: 40,
    name: "Ron Howard",
    genre: "Drama",
    secondary: "Historical Epic",
    skill: 90,
    budgetControl: 89,
    fee: 1750,
    rep: 92,
    studioAffiliation: "Imagine Entertainment",
    dualExecutive: true,
    executiveRole: "Co-Founder, Imagine Entertainment",
    historicalTitles: ["Apollo 13", "A Beautiful Mind", "The Da Vinci Code", "Solo: A Star Wars Story"],
    historicalAwards: [{ year: 2001, title: "A Beautiful Mind", category: "Best Picture", show: "Academy Awards", win: true }],
    bio: "Imagine Entertainment producer of awards dramas and studio event pictures.",
  },
  {
    id: 41,
    name: "Brian Grazer",
    genre: "Drama",
    secondary: "Comedy",
    skill: 89,
    budgetControl: 90,
    fee: 1700,
    rep: 91,
    studioAffiliation: "Imagine Entertainment",
    dualExecutive: true,
    executiveRole: "Co-Founder, Imagine Entertainment",
    historicalTitles: ["Apollo 13", "A Beautiful Mind", "The Da Vinci Code", "American Gangster"],
    historicalAwards: [{ year: 2001, title: "A Beautiful Mind", category: "Best Picture", show: "Academy Awards", win: true }],
    bio: "Imagine co-founder and Oscar-winning producer spanning comedy, drama, and franchise films.",
  },
  {
    id: 42,
    name: "Robert Zemeckis",
    genre: "Fantasy",
    secondary: "Comedy",
    skill: 90,
    budgetControl: 84,
    fee: 1800,
    rep: 92,
    studioAffiliation: "ImageMovers",
    dualExecutive: false,
    executiveRole: null,
    historicalTitles: ["Back to the Future", "Who Framed Roger Rabbit?", "Forrest Gump", "Cast Away", "The Polar Express"],
    historicalAwards: [{ year: 1994, title: "Forrest Gump", category: "Best Picture", show: "Academy Awards", win: true }],
    bio: "Producer of time-travel comedy, performance-capture experiments, and crowd-pleasing spectacles.",
  },
  {
    id: 43,
    name: "Pete Docter",
    genre: "Animation",
    secondary: "Comedy",
    skill: 95,
    budgetControl: 90,
    fee: 2000,
    rep: 96,
    studioAffiliation: "Pixar Animation Studios",
    dualExecutive: true,
    executiveRole: "Chief Creative Officer, Pixar Animation Studios",
    historicalTitles: ["Monsters, Inc.", "Up", "Inside Out", "Soul", "Inside Out 2"],
    historicalAwards: [{ year: 2015, title: "Inside Out", category: "Producer of the Year", show: "Academy Awards", win: true }],
    bio: "Pixar creative chief and producer of emotionally driven animated features.",
  },
  {
    id: 44,
    name: "Jeffrey Katzenberg",
    genre: "Animation",
    secondary: "Comedy",
    skill: 91,
    budgetControl: 88,
    fee: 1950,
    rep: 90,
    studioAffiliation: "DreamWorks Animation",
    dualExecutive: true,
    executiveRole: "Former CEO, DreamWorks Animation",
    historicalTitles: ["Shrek", "Shrek 2", "Madagascar", "Shrek the Third", "Kung Fu Panda", "How to Train Your Dragon", "Shrek Forever After"],
    historicalAwards: [],
    bio: "Animation executive-producer who scaled DreamWorks into a global family-film studio.",
  },
  {
    id: 45,
    name: "Toshio Suzuki",
    genre: "Animation",
    secondary: "Fantasy",
    skill: 94,
    budgetControl: 87,
    fee: 1600,
    rep: 95,
    studioAffiliation: "Studio Ghibli",
    dualExecutive: true,
    executiveRole: "Producer, Studio Ghibli",
    historicalTitles: ["Sen to Chihiro no Kamikakushi", "Hauru no ugoku shiro", "The Boy and the Heron"],
    historicalAwards: [],
    bio: "Studio Ghibli producer who shepherded the studio's worldwide animated classics.",
  },
  {
    id: 46,
    name: "Jennifer Lee",
    genre: "Animation",
    secondary: "Musical",
    skill: 90,
    budgetControl: 88,
    fee: 1650,
    rep: 90,
    studioAffiliation: "Walt Disney Pictures",
    dualExecutive: true,
    executiveRole: "Chief Creative Officer, Walt Disney Animation Studios",
    historicalTitles: ["Frozen", "Frozen II", "Moana", "Encanto", "Wish", "Moana 2"],
    historicalAwards: [],
    bio: "Disney Animation producer-writer behind Frozen, Moana, and the studio's modern musicals.",
  },
  {
    id: 47,
    name: "Bonnie Arnold",
    genre: "Animation",
    secondary: "Fantasy",
    skill: 88,
    budgetControl: 91,
    fee: 1400,
    rep: 88,
    studioAffiliation: "DreamWorks Animation",
    dualExecutive: false,
    executiveRole: null,
    historicalTitles: ["How to Train Your Dragon", "How to Train Your Dragon 2", "How to Train Your Dragon: The Hidden World"],
    historicalAwards: [],
    bio: "Animation producer of the How to Train Your Dragon trilogy and other family adventures.",
  },
  {
    id: 48,
    name: "Dede Gardner",
    genre: "Drama",
    secondary: "Biopic",
    skill: 93,
    budgetControl: 86,
    fee: 1550,
    rep: 94,
    studioAffiliation: "Plan B Entertainment",
    dualExecutive: true,
    executiveRole: "President, Plan B Entertainment",
    historicalTitles: ["Moonlight"],
    historicalAwards: [{ year: 2016, title: "Moonlight", category: "Best Picture", show: "Academy Awards", win: true }],
    bio: "Plan B producer of prestige dramas with a consistent awards-season track record.",
  },
  {
    id: 49,
    name: "Jeremy Kleiner",
    genre: "Drama",
    secondary: "Biopic",
    skill: 92,
    budgetControl: 86,
    fee: 1500,
    rep: 93,
    studioAffiliation: "Plan B Entertainment",
    dualExecutive: true,
    executiveRole: "President, Plan B Entertainment",
    historicalTitles: ["Moonlight"],
    historicalAwards: [{ year: 2016, title: "Moonlight", category: "Best Picture", show: "Academy Awards", win: true }],
    bio: "Plan B partner producing intimate dramas and culturally defining prestige films.",
  },
  {
    id: 50,
    name: "Megan Ellison",
    genre: "Drama",
    secondary: "Thriller",
    skill: 88,
    budgetControl: 80,
    fee: 1450,
    rep: 89,
    studioAffiliation: "Annapurna Pictures",
    dualExecutive: true,
    executiveRole: "Founder, Annapurna Pictures",
    historicalTitles: ["American Hustle", "Phantom Thread"],
    historicalAwards: [{ year: 2013, title: "American Hustle", category: "Best Picture", show: "Academy Awards", win: false }, { year: 2017, title: "Phantom Thread", category: "Best Picture", show: "Academy Awards", win: false }],
    bio: "Independent financier-producer backing auteur dramas and awards contenders.",
  },
  {
    id: 51,
    name: "David Ellison",
    genre: "Action",
    secondary: "Sci-Fi",
    skill: 86,
    budgetControl: 85,
    fee: 1750,
    rep: 87,
    studioAffiliation: "Skydance",
    dualExecutive: true,
    executiveRole: "CEO, Skydance",
    historicalTitles: ["Mission: Impossible—Ghost Protocol", "Star Trek Into Darkness", "Terminator Genisys", "Mission: Impossible - Rogue Nation", "Mission: Impossible - Fallout", "Top Gun: Maverick", "Mission: Impossible - Dead Reckoning Part One"],
    historicalAwards: [{ year: 2022, title: "Top Gun: Maverick", category: "Best Picture", show: "Academy Awards", win: false }],
    bio: "Skydance chief producing large-scale action franchises and studio tentpoles.",
  },
  {
    id: 52,
    name: "Christine Vachon",
    genre: "Drama",
    secondary: "Biopic",
    skill: 87,
    budgetControl: 92,
    fee: 900,
    rep: 90,
    studioAffiliation: "Killer Films",
    dualExecutive: true,
    executiveRole: "Founder, Killer Films",
    historicalTitles: [],
    historicalAwards: [],
    bio: "Independent producer known for bold dramas and director-driven specialty films.",
  },
  {
    id: 53,
    name: "Ryan Coogler",
    genre: "Drama",
    secondary: "Superhero",
    skill: 93,
    budgetControl: 87,
    fee: 1850,
    rep: 94,
    studioAffiliation: "Proximity Media",
    dualExecutive: true,
    executiveRole: "Founder, Proximity Media",
    historicalTitles: ["Black Panther: Wakanda Forever", "Sinners"],
    historicalAwards: [],
    bio: "Producer-director of culturally resonant dramas, sports films, and Marvel tentpoles.",
  },
  {
    id: 54,
    name: "Jordan Peele",
    genre: "Horror",
    secondary: "Thriller",
    skill: 92,
    budgetControl: 90,
    fee: 1700,
    rep: 93,
    studioAffiliation: "Monkeypaw Productions",
    dualExecutive: true,
    executiveRole: "Founder, Monkeypaw Productions",
    historicalTitles: ["Get Out", "Us"],
    historicalAwards: [{ year: 2017, title: "Get Out", category: "Best Picture", show: "Academy Awards", win: false }],
    bio: "Horror producer whose socially sharp thrillers became mainstream theatrical events.",
  },
  {
    id: 55,
    name: "Margot Robbie",
    genre: "Drama",
    secondary: "Comedy",
    skill: 86,
    budgetControl: 88,
    fee: 1500,
    rep: 90,
    studioAffiliation: "LuckyChap Entertainment",
    dualExecutive: true,
    executiveRole: "Founder, LuckyChap Entertainment",
    historicalTitles: ["I, Tonya", "Barbie"],
    historicalAwards: [{ year: 2023, title: "Barbie", category: "Best Picture", show: "Academy Awards", win: false }],
    bio: "Actor-producer developing star vehicles and original commercial dramas through LuckyChap.",
  },
  {
    id: 56,
    name: "Reese Witherspoon",
    genre: "Drama",
    secondary: "Comedy",
    skill: 85,
    budgetControl: 89,
    fee: 1450,
    rep: 89,
    studioAffiliation: "Hello Sunshine",
    dualExecutive: true,
    executiveRole: "Founder, Hello Sunshine",
    historicalTitles: ["Gone Girl", "The Housemaid"],
    historicalAwards: [],
    bio: "Producer championing literary adaptations and star-driven dramas for a wide audience.",
  },
  {
    id: 57,
    name: "Martin Scorsese",
    genre: "Drama",
    secondary: "Crime",
    skill: 96,
    budgetControl: 80,
    fee: 2300,
    rep: 98,
    studioAffiliation: "Sikelia Productions",
    dualExecutive: false,
    executiveRole: null,
    historicalTitles: ["Shutter Island", "The Wolf of Wall Street", "The Departed"],
    historicalAwards: [{ year: 2006, title: "The Departed", category: "Best Picture", show: "Academy Awards", win: true }],
    bio: "Master producer-director of crime epics and character-driven American dramas.",
  },
  {
    id: 58,
    name: "Francis Ford Coppola",
    genre: "Drama",
    secondary: "Crime",
    skill: 94,
    budgetControl: 76,
    fee: 2000,
    rep: 96,
    studioAffiliation: "American Zoetrope",
    dualExecutive: true,
    executiveRole: "Founder, American Zoetrope",
    historicalTitles: ["The Godfather"],
    historicalAwards: [{ year: 1972, title: "The Godfather", category: "Best Picture", show: "Academy Awards", win: true }],
    bio: "New Hollywood producer-director whose Zoetrope films reshaped American prestige cinema.",
  },
  {
    id: 59,
    name: "James Wan",
    genre: "Horror",
    secondary: "Thriller",
    skill: 90,
    budgetControl: 93,
    fee: 1600,
    rep: 90,
    studioAffiliation: "Atomic Monster",
    dualExecutive: true,
    executiveRole: "Founder, Atomic Monster",
    historicalTitles: ["The Conjuring", "The Conjuring 2", "Aquaman", "The Nun", "Aquaman and the Lost Kingdom"],
    historicalAwards: [],
    bio: "Horror architect who scaled The Conjuring universe and later DC spectacles.",
  },
  {
    id: 60,
    name: "Sam Raimi",
    genre: "Horror",
    secondary: "Superhero",
    skill: 89,
    budgetControl: 88,
    fee: 1550,
    rep: 90,
    studioAffiliation: "Ghost House Pictures",
    dualExecutive: false,
    executiveRole: null,
    historicalTitles: ["Spider-Man", "Spider-Man 2", "Spider-Man 3", "Doctor Strange in the Multiverse of Madness"],
    historicalAwards: [],
    bio: "Genre producer-director spanning splatstick horror and comic-book tentpoles.",
  },
  {
    id: 61,
    name: "Judd Apatow",
    genre: "Comedy",
    secondary: "Drama",
    skill: 86,
    budgetControl: 87,
    fee: 1300,
    rep: 87,
    studioAffiliation: "Apatow Productions",
    dualExecutive: false,
    executiveRole: null,
    historicalTitles: ["Bridesmaids"],
    historicalAwards: [],
    bio: "Comedy producer of ensemble hits built around improvisational casts.",
  },
  {
    id: 62,
    name: "Seth Rogen",
    genre: "Comedy",
    secondary: "Action",
    skill: 84,
    budgetControl: 86,
    fee: 1200,
    rep: 86,
    studioAffiliation: "Point Grey Pictures",
    dualExecutive: true,
    executiveRole: "Co-Founder, Point Grey Pictures",
    historicalTitles: ["Neighbors"],
    historicalAwards: [],
    bio: "Actor-producer of R-rated studio comedies through Point Grey Pictures.",
  },
  {
    id: 63,
    name: "Adam McKay",
    genre: "Comedy",
    secondary: "Satire",
    skill: 88,
    budgetControl: 85,
    fee: 1500,
    rep: 89,
    studioAffiliation: "Hyperobject Industries",
    dualExecutive: true,
    executiveRole: "Founder, Hyperobject Industries",
    historicalTitles: [],
    historicalAwards: [],
    bio: "Comedy producer who moved from broad studio laughs into sharp political satire.",
  },
  {
    id: 64,
    name: "Lorne Michaels",
    genre: "Comedy",
    secondary: "Satire",
    skill: 87,
    budgetControl: 90,
    fee: 1400,
    rep: 91,
    studioAffiliation: "Broadway Video",
    dualExecutive: true,
    executiveRole: "Founder, Broadway Video",
    historicalTitles: [],
    historicalAwards: [],
    bio: "Saturday Night Live producer who launched generations of comedy stars onto the big screen.",
  },
];

// New studios start with no owned facilities; legacy saves (created before the
// zero-facility start) keep the 2/2/2 baseline they were initialised with.
// Model v3 unifies all physical facilities into s.realEstate.assets while
// keeping s.facilities.crews as the dynamic production crew roster (no 10-crew ceiling).
export const FACILITY_MODEL_VERSION = 3;
const LEGACY_BASELINE = 2;
const clampNonNeg = (v, fallback) => {
  const n = Number(v);
  return Math.max(0, Math.floor(Number.isFinite(n) ? n : fallback));
};

// Synchronize & migrate legacy s.facilities counts into the single authoritative
// physical facilities inventory (s.realEstate.assets), preserving 100% of
// capacity, book value, and upkeep with zero double-counting.
export function syncUnifiedFacilities(s) {
  if (!s || !s.facilities) return s?.facilities;
  const f = s.facilities;
  const re = initRealEstate(s);

  const migrateCount = (kind, count, existingSynced) => {
    const delta = Math.max(0, count - existingSynced);
    if (delta <= 0) return [];
    const created = [];
    for (let i = 0; i < delta; i++) {
      const idx = existingSynced + i + 1;
      if (kind === "soundstages") {
        const asset = {
          id: re.nextId++,
          type: "soundstage",
          name: "Soundstage #" + idx,
          ownership: "Owned",
          status: "Operational",
          tier: 1,
          purchasedWeek: s.week || 0,
          buildTotal: 0,
          buildLeft: 0,
          costBasis: 0,
          filmingSlotsOverride: 1,
          postSlotsOverride: 0,
          bookValueOverride: 0,
          upkeepOverride: idx > LEGACY_BASELINE ? 45 : 0,
          migratedFromLegacy: "soundstages",
        };
        re.assets.push(asset);
        created.push(asset);
      } else if (kind === "postFacilities") {
        const asset = {
          id: re.nextId++,
          type: "post_facility",
          name: "Post-Production Suite #" + idx,
          ownership: "Owned",
          status: "Operational",
          tier: 1,
          purchasedWeek: s.week || 0,
          buildTotal: 0,
          buildLeft: 0,
          costBasis: 0,
          filmingSlotsOverride: 0,
          postSlotsOverride: 1,
          bookValueOverride: 0,
          upkeepOverride: idx > LEGACY_BASELINE ? 30 : 0,
          migratedFromLegacy: "postFacilities",
        };
        re.assets.push(asset);
        created.push(asset);
      }
    }
    return created;
  };

  if (!f.unifiedMigrated) {
    const migratedAssets = [];
    const legacyStages = clampNonNeg(f.soundstages, 0);
    const legacyPost = clampNonNeg(f.postFacilities, 0);
    const legacyVirt = Math.max(0, Math.min(VIRTUAL_STAGES.length - 1, Number(f.virtualStage) || 0));

    migratedAssets.push(...migrateCount("soundstages", legacyStages, 0));
    migratedAssets.push(...migrateCount("postFacilities", legacyPost, 0));

    if (legacyVirt > 0) {
      const vsSpec = VIRTUAL_STAGES[legacyVirt] || VIRTUAL_STAGES[1];
      const vpAsset = {
        id: re.nextId++,
        type: "virtual_production",
        name: vsSpec.name,
        ownership: "Owned",
        status: "Operational",
        tier: legacyVirt,
        virtualStageTier: legacyVirt,
        purchasedWeek: s.week || 0,
        buildTotal: 0,
        buildLeft: 0,
        costBasis: vsSpec.cost || 0,
        filmingSlotsOverride: vsSpec.bonusStages || 0,
        postSlotsOverride: 0,
        bookValueOverride: 0,
        upkeepOverride: vsSpec.upkeep || 0,
        migratedFromLegacy: "virtualStage",
      };
      re.assets.push(vpAsset);
      migratedAssets.push(vpAsset);
    }

    // Preserve 100% of legacy invested book value (Math.round(invested * 0.65))
    // on the migrated physical assets and clear f.invested to prevent double-counting.
    const legacyInvested = Math.max(0, Number(f.invested) || 0);
    if (legacyInvested > 0 && migratedAssets.length > 0) {
      const totalBook = Math.round(legacyInvested * 0.65);
      const perAsset = Math.floor(totalBook / migratedAssets.length);
      let rem = totalBook - perAsset * migratedAssets.length;
      for (const a of migratedAssets) {
        a.bookValueOverride = perAsset + (rem > 0 ? 1 : 0);
        if (rem > 0) rem--;
      }
      f.invested = 0;
    }

    f.unifiedMigrated = true;
    f.modelVersion = FACILITY_MODEL_VERSION;
  } else {
    // Reconcile any direct legacy mutations (e.g. Object.assign(s.facilities, { soundstages: 2 }))
    const prevStages = typeof f._syncedSoundstages === "number" ? f._syncedSoundstages : 0;
    const prevPost = typeof f._syncedPostFacilities === "number" ? f._syncedPostFacilities : 0;
    const prevVirt = typeof f._syncedVirtualStage === "number" ? f._syncedVirtualStage : 0;
    if ((Number(f.soundstages) || 0) > prevStages) {
      migrateCount("soundstages", clampNonNeg(f.soundstages, 0), prevStages);
    }
    if ((Number(f.postFacilities) || 0) > prevPost) {
      migrateCount("postFacilities", clampNonNeg(f.postFacilities, 0), prevPost);
    }
    const curVirt = Math.max(0, Math.min(VIRTUAL_STAGES.length - 1, Number(f.virtualStage) || 0));
    if (curVirt > prevVirt) {
      const existingVp = re.assets.find((a) => a.type === "virtual_production" && a.status === "Operational");
      const vsSpec = VIRTUAL_STAGES[curVirt] || VIRTUAL_STAGES[1];
      if (existingVp) {
        existingVp.tier = Math.max(existingVp.tier || 1, curVirt);
        existingVp.virtualStageTier = curVirt;
        existingVp.name = vsSpec.name;
        if (typeof existingVp.filmingSlotsOverride === "number") {
          existingVp.filmingSlotsOverride = vsSpec.bonusStages || 0;
        }
        if (typeof existingVp.upkeepOverride === "number") {
          existingVp.upkeepOverride = vsSpec.upkeep || 0;
        }
      } else {
        re.assets.push({
          id: re.nextId++,
          type: "virtual_production",
          name: vsSpec.name,
          ownership: "Owned",
          status: "Operational",
          tier: curVirt,
          virtualStageTier: curVirt,
          purchasedWeek: s.week || 0,
          buildTotal: 0,
          buildLeft: 0,
          costBasis: vsSpec.cost || 0,
          filmingSlotsOverride: vsSpec.bonusStages || 0,
          postSlotsOverride: 0,
          bookValueOverride: 0,
          upkeepOverride: vsSpec.upkeep || 0,
          migratedFromLegacy: "virtualStage",
        });
      }
    }
  }

  // Mirror unified inventory totals back onto s.facilities for backward compatibility
  const ops = re.assets.filter((a) => a.status === "Operational");
  const totalFilm = sum(ops, (a) => assetInternalFilmingSlots(s, a));
  const totalPost = sum(ops, (a) => assetInternalPostSlots(s, a));
  const maxVpTier = ops
    .filter((a) => a.type === "virtual_production")
    .reduce((m, a) => Math.max(m, Math.min(VIRTUAL_STAGES.length - 1, a.virtualStageTier || a.tier || 1)), 0);

  f.soundstages = totalFilm;
  f.postFacilities = totalPost;
  f.virtualStage = maxVpTier;
  f._syncedSoundstages = totalFilm;
  f._syncedPostFacilities = totalPost;
  f._syncedVirtualStage = maxVpTier;
  return f;
}

export function initFacilities(s) {
  if (!s) return s;
  if (!s.facilities || typeof s.facilities !== "object") {
    // Legacy saves created before facilities existed keep their historical 2/2/2.
    // New studios get explicit zero facilities at creation (see world.js create()).
    s.facilities = {
      soundstages: LEGACY_BASELINE,
      crews: LEGACY_BASELINE,
      postFacilities: LEGACY_BASELINE,
      virtualStage: 0,
      invested: 0,
      modelVersion: 1,
      unifiedMigrated: false,
    };
    return syncUnifiedFacilities(s);
  }
  const f = s.facilities;
  // Saves from before modelVersion 2 always stored at least 2 per category.
  const preZeroLegacy = !f.modelVersion || f.modelVersion < 2;
  const fallback = preZeroLegacy ? LEGACY_BASELINE : 0;
  f.soundstages = clampNonNeg(f.soundstages, fallback);
  f.crews = clampNonNeg(f.crews, fallback);
  f.postFacilities = clampNonNeg(f.postFacilities, fallback);
  if (preZeroLegacy) {
    f.soundstages = Math.max(LEGACY_BASELINE, f.soundstages);
    f.crews = Math.max(LEGACY_BASELINE, f.crews);
    f.postFacilities = Math.max(LEGACY_BASELINE, f.postFacilities);
  }
  f.virtualStage = Math.max(
    0,
    Math.min(VIRTUAL_STAGES.length - 1, Number(f.virtualStage) || 0),
  );
  f.invested = Math.max(0, Number(f.invested) || 0);
  if (f.modelVersion === 2 && !f.unifiedMigrated) {
    // v2 saves with zero physical facilities are already clean; non-zero ones migrate cleanly
    syncUnifiedFacilities(s);
  } else {
    syncUnifiedFacilities(s);
  }
  return s.facilities;
}

function isRemovedFictionalProducer(p) {
  return Boolean(p) && Number(p.id) < 12 && REMOVED_FICTIONAL_PRODUCER_NAMES.has(p.name);
}

function fictionalProducerLockedOnActiveJob(s, p) {
  if (!p) return false;
  if (p.job != null) return true;
  return (s.films || []).some(
    (f) => f && f.producer === p.id && (f.stage === "Filming" || f.stage === "Post" || f.stage === "Finishing"),
  );
}

export function findProducer(s, id) {
  if (id == null || id === "") return null;
  const live = initProducers(s).find((p) => p.id === id || String(p.id) === String(id));
  if (live) return live;
  const removed = REMOVED_FICTIONAL_PRODUCERS.find((p) => p.id === id || String(p.id) === String(id));
  if (!removed) return null;
  return {
    id: removed.id,
    name: removed.name,
    genre: "Drama",
    secondary: "Thriller",
    skill: 70,
    budgetControl: 70,
    fee: 0,
    rep: 50,
    studioAffiliation: "Independent",
    dualExecutive: false,
    executiveRole: null,
    job: null,
    credits: [],
    awards: [],
    milestones: [],
    retiredFromRoster: true,
  };
}

function customProducerRecord(p) {
  return {
    id: p.id,
    name: p.name,
    genre: p.genre || "Drama",
    secondary: p.secondary || "Thriller",
    skill: p.skill ?? 88,
    budgetControl: p.budgetControl ?? 85,
    fee: p.fee ?? 1200,
    rep: p.rep ?? 85,
    bio: p.bio || "",
    studioAffiliation: p.studioAffiliation || "Independent",
    dualExecutive: Boolean(p.dualExecutive),
    executiveRole: p.executiveRole || null,
    until: p.until ?? 0,
    job: p.job ?? null,
    credits: Array.isArray(p.credits) ? p.credits : [],
    awards: Array.isArray(p.awards) ? p.awards : [],
    milestones: Array.isArray(p.milestones) ? p.milestones : [],
    custom: true,
  };
}

function restoreCustomProducers(s) {
  const saved = [
    ...(Array.isArray(s.sandboxWorld?.customProducers) ? s.sandboxWorld.customProducers : []),
    ...(Array.isArray(s.producers) ? s.producers.filter((p) => p && p.custom) : []),
  ];
  const seen = new Set((s.producers || []).map((p) => p.id));
  for (const custom of saved) {
    if (!custom || custom.id == null || seen.has(custom.id)) continue;
    s.producers.push(customProducerRecord(custom));
    seen.add(custom.id);
  }
}

export function initProducers(s) {
  if (!Array.isArray(s.producers) || !s.producers.length) {
    s.producers = PRODUCER_ROSTER.map((p) => ({
      id: p.id, name: p.name, genre: p.genre, secondary: p.secondary, skill: p.skill, budgetControl: p.budgetControl, fee: p.fee, rep: p.rep, bio: p.bio,
      studioAffiliation: p.studioAffiliation || "Independent",
      dualExecutive: Boolean(p.dualExecutive),
      executiveRole: p.executiveRole || null,
      until: 0,
      job: null,
      credits: [],
      awards: [],
      milestones: [],
    }));
    restoreCustomProducers(s);
    return s.producers;
  }
  const existingIds = new Set(s.producers.map((p) => p.id));
  for (const baseP of PRODUCER_ROSTER) {
    if (!existingIds.has(baseP.id)) {
      s.producers.push({
        id: baseP.id, name: baseP.name, genre: baseP.genre, secondary: baseP.secondary, skill: baseP.skill, budgetControl: baseP.budgetControl, fee: baseP.fee, rep: baseP.rep, bio: baseP.bio,
        studioAffiliation: baseP.studioAffiliation || "Independent",
        dualExecutive: Boolean(baseP.dualExecutive),
        executiveRole: baseP.executiveRole || null,
        until: 0,
        job: null,
        credits: [],
        awards: [],
        milestones: [],
      });
    }
  }
  for (const p of s.producers) {
    const tpl = PRODUCER_ROSTER.find((x) => x.id === p.id);
    p.credits ??= [];
    p.awards ??= [];
    p.milestones ??= [];
    p.studioAffiliation ??= tpl?.studioAffiliation || "Independent";
    p.dualExecutive ??= Boolean(tpl?.dualExecutive);
    if (p.executiveRole === undefined) p.executiveRole = tpl?.executiveRole || null;
    delete p.historicalTitles;
    delete p.historicalAwards;
  }
  s.producers = s.producers.filter(
    (p) => p?.custom || !isRemovedFictionalProducer(p) || fictionalProducerLockedOnActiveJob(s, p),
  );
  restoreCustomProducers(s);
  for (const p of s.producers) {
    if (p?.custom) p.custom = true;
  }
  return s.producers;
}

export function virtualStageInfo(s) {
  const tier = initFacilities(s).virtualStage || 0;
  return VIRTUAL_STAGES[tier] || VIRTUAL_STAGES[0];
}

export function totalPhysicalFilmingSlots(s) {
  initFacilities(s);
  const re = initRealEstate(s);
  return sum(
    re.assets.filter((a) => a.status === "Operational"),
    (a) => assetInternalFilmingSlots(s, a),
  );
}

export function availablePhysicalFilmingSlots(s) {
  return Math.max(0, totalPhysicalFilmingSlots(s) - reservedRivalFilmingSlots(s));
}

export function totalPhysicalPostSlots(s) {
  initFacilities(s);
  const re = initRealEstate(s);
  return sum(
    re.assets.filter((a) => a.status === "Operational"),
    (a) => assetInternalPostSlots(s, a),
  );
}

export function availablePhysicalPostSlots(s) {
  return Math.max(0, totalPhysicalPostSlots(s) - reservedRivalPostSlots(s));
}

// Dynamic production crew cap: scales with total operational filming facilities
// (owned + leased) with a baseline minimum of 2 for early indie starts — NO 10-crew ceiling.
export function maxProductionCrews(s) {
  return Math.max(2, totalPhysicalFilmingSlots(s));
}

export function ownedFilmingCapacity(s) {
  return availablePhysicalFilmingSlots(s);
}

export function filmingCapacity(s) {
  const totalPhys = totalPhysicalFilmingSlots(s);
  // Day-1 indie fallback: 0 physical facilities -> 1 rented location/stage slot
  if (totalPhys <= 0) return 1;
  // Studios with physical facilities respect timed rival lease reservations (no instant free eviction)
  return Math.max(0, totalPhys - reservedRivalFilmingSlots(s));
}

export function inHouseFilmingCapacity(s) {
  const f = initFacilities(s);
  return Math.min(availablePhysicalFilmingSlots(s), f.crews);
}

export function contractedCrewSlots(s) {
  const f = initFacilities(s);
  return Math.max(0, filmingCapacity(s) - f.crews);
}

export function usesRentalFilming(s) {
  return totalPhysicalFilmingSlots(s) <= 0;
}

export function usesContractedCrew(s) {
  const f = initFacilities(s);
  return activeFilming(s) >= f.crews;
}

export function ownedPostCapacity(s) {
  return availablePhysicalPostSlots(s);
}

export function usesRentalPost(s) {
  return totalPhysicalPostSlots(s) <= 0;
}

// Modest per-film fees for renting stages / contracted freelance crews / outside post houses ($K).
export const RENTAL_FEES = { stage: 140, crew: 90, post: 75 };
export function filmingRentalFee(s) {
  const stageFee = usesRentalFilming(s) ? RENTAL_FEES.stage : 0;
  const crewFee = usesContractedCrew(s) ? RENTAL_FEES.crew : 0;
  return stageFee + crewFee;
}
export function filmingRentalLabel(s) {
  const stage = usesRentalFilming(s);
  const crew = usesContractedCrew(s);
  if (stage && crew) return "Rented stages & contracted crew";
  if (stage) return "Rented stage / location fee";
  if (crew) return "Contracted production crew";
  return "";
}
export const postRentalFee = (s) => (usesRentalPost(s) ? RENTAL_FEES.post : 0);

// Owned core facilities add a small craft lift (diminishing, capped at +3).
export function ownedFacilityCraftBonus(s) {
  const f = initFacilities(s);
  const owned = Math.min(totalPhysicalFilmingSlots(s), f.crews) + totalPhysicalPostSlots(s);
  return Math.min(3, Math.round(Math.sqrt(Math.max(0, owned)) * 10) / 10);
}

export function facilityCountLabel(s, kind) {
  const f = initFacilities(s);
  const n = f[kind];
  if (kind === "crews") {
    const cap = maxProductionCrews(s);
    const note = n === 0 ? " (contracted crews: $90K/shoot)" : "";
    return n + " / " + cap + " crews" + note;
  }
  const rental =
    kind === "postFacilities" ? usesRentalPost(s) : usesRentalFilming(s);
  const note =
    n === 0
      ? rental
        ? kind === "postFacilities"
          ? " (outside post house rental: 1 title at a time)"
          : " (1 rental/location slot)"
        : " (covered by real estate)"
      : "";
  return n + " / " + MAX_FACILITY + " owned" + note;
}

export function postCapacity(s) {
  const totalPost = totalPhysicalPostSlots(s);
  const houseBonus = operatingDivisionBenefits(s).postCapacityBonus || 0;
  // Outside post-house baseline keeps a zero-facility studio able to finish its first film.
  if (totalPost <= 0) return 1 + houseBonus;
  return Math.max(0, totalPost - reservedRivalPostSlots(s)) + houseBonus;
}

export function activeFilming(s) {
  return (s.films || []).filter((f) => f.stage === "Filming" && !f.hold).length;
}

export function activePost(s) {
  return (s.films || []).filter((f) => f.stage === "Finishing" && !f.hold)
    .length;
}

export function facilityUpgradeCost(s, kind) {
  const f = initFacilities(s);
  if (kind === "virtualStage") {
    const next = VIRTUAL_STAGES[f.virtualStage + 1];
    return next ? next.cost : null;
  }
  const current = f[kind];
  if (current == null) return null;
  if (kind === "crews") {
    const cap = maxProductionCrews(s);
    if (current >= cap) return null;
    if (current <= 5) {
      return Math.round(2800 * Math.pow(1.4, Math.max(0, current - 2)));
    }
    return Math.round(2800 * Math.pow(1.4, 3) + (current - 5) * 1800);
  }
  const base = kind === "soundstages" ? 3500 : 2400;
  const rate = kind === "soundstages" ? 1.45 : 1.38;
  const exp = Math.min(4, Math.max(0, current - 2));
  const linear = Math.max(0, current - 6) * (kind === "soundstages" ? 2500 : 1800);
  return Math.round(base * Math.pow(rate, exp) + linear);
}

// Weekly upkeep for in-house production crews only (all physical facility upkeep
// is accounted for in realEstateWeeklyUpkeep with zero double-counting).
export function facilityWeeklyUpkeep(s) {
  const f = initFacilities(s);
  const crewUpkeep = Math.max(0, f.crews - 2) * 35;
  const greenDisc = novuxProductionModifiers(s).facilityUpkeepDisc || 0;
  return Math.max(0, Math.round(crewUpkeep * (1 - greenDisc)));
}

export function upgradeFacility(s, kind, pay, availableCash) {
  const f = initFacilities(s);
  const re = initRealEstate(s);
  check(
    ["soundstages", "crews", "postFacilities", "virtualStage"].includes(kind),
    "Choose a valid studio facility",
  );
  const cost = facilityUpgradeCost(s, kind);
  if (kind === "crews") {
    check(
      cost != null,
      "Production crews are at your current facility cap (" +
        maxProductionCrews(s) +
        "). Acquire or lease additional filming facilities to hire more crews.",
    );
  } else {
    check(cost != null, "Facility is already at maximum tier");
  }
  if (!s.rules?.unlimited)
    check(cost <= availableCash, "Insufficient available cash for expansion");
  else if (cost > availableCash)
    pay(s, null, "Sandbox capital", cost - availableCash);

  if (kind === "crews") {
    f.crews += 1;
    const label = "Production Crew #" + f.crews;
    pay(s, null, "Facility · " + label, -cost);
    f.invested = (f.invested || 0) + cost;
    news(s, s.studio + " hired " + label);
    return f;
  }

  if (kind === "virtualStage") {
    const nextTier = Math.min(VIRTUAL_STAGES.length - 1, (f.virtualStage || 0) + 1);
    const info = VIRTUAL_STAGES[nextTier];
    const existingVp = re.assets.find((a) => a.type === "virtual_production" && a.ownership === "Owned");
    if (existingVp) {
      existingVp.tier = Math.max(existingVp.tier || 1, nextTier);
      existingVp.virtualStageTier = nextTier;
      existingVp.name = info.name;
      existingVp.status = "Operational";
      existingVp.costBasis = (existingVp.costBasis || 0) + cost;
      existingVp.filmingSlotsOverride = info.bonusStages || 0;
      existingVp.upkeepOverride = info.upkeep || 0;
      existingVp.bookValueOverride = Math.round(existingVp.costBasis * 0.65);
    } else {
      re.assets.push({
        id: re.nextId++,
        type: "virtual_production",
        name: info.name,
        ownership: "Owned",
        status: "Operational",
        tier: nextTier,
        virtualStageTier: nextTier,
        purchasedWeek: s.week || 0,
        buildTotal: 0,
        buildLeft: 0,
        costBasis: cost,
        filmingSlotsOverride: info.bonusStages || 0,
        postSlotsOverride: 0,
        bookValueOverride: Math.round(cost * 0.65),
        upkeepOverride: info.upkeep || 0,
      });
    }
    pay(s, null, "Facility · " + info.name, -cost);
    syncUnifiedFacilities(s);
    news(s, s.studio + " commissions " + info.name + " virtual production stage");
    return f;
  }

  if (kind === "soundstages") {
    const nextNum = f.soundstages + 1;
    const label = "Soundstage #" + nextNum;
    re.assets.push({
      id: re.nextId++,
      type: "soundstage",
      name: label,
      ownership: "Owned",
      status: "Operational",
      tier: 1,
      purchasedWeek: s.week || 0,
      buildTotal: 0,
      buildLeft: 0,
      costBasis: cost,
      filmingSlotsOverride: 1,
      postSlotsOverride: 0,
      bookValueOverride: Math.round(cost * 0.65),
      upkeepOverride: nextNum > LEGACY_BASELINE ? 45 : 0,
    });
    pay(s, null, "Facility · " + label, -cost);
    syncUnifiedFacilities(s);
    news(s, s.studio + " expands studio capacity: " + label);
    return f;
  }

  // kind === "postFacilities"
  const nextNum = f.postFacilities + 1;
  const label = "Post-Production Suite #" + nextNum;
  re.assets.push({
    id: re.nextId++,
    type: "post_facility",
    name: label,
    ownership: "Owned",
    status: "Operational",
    tier: 1,
    purchasedWeek: s.week || 0,
    buildTotal: 0,
    buildLeft: 0,
    costBasis: cost,
    filmingSlotsOverride: 0,
    postSlotsOverride: 1,
    bookValueOverride: Math.round(cost * 0.65),
    upkeepOverride: nextNum > LEGACY_BASELINE ? 30 : 0,
  });
  pay(s, null, "Facility · " + label, -cost);
  syncUnifiedFacilities(s);
  news(s, s.studio + " expands studio capacity: " + label);
  return f;
}

// Outstanding corporate bonds & acquisition debt (kept separate from s.debt).
export function activeBondPrincipalOf(s) {
  const bonds = s.ownership?.bonds;
  if (!Array.isArray(bonds)) return 0;
  return bonds.filter((b) => b.status === "Active").reduce((n, b) => n + (b.remainingPrincipal || 0), 0);
}

// Comprehensive studio valuation that properly credits work-in-progress
// productions, facilities, IP/brands, and film library alongside cash & debt.
export function studioValuation(s) {
  return renderMemo("studioValuation", () => computeStudioValuation(s));
}

function computeStudioValuation(s) {
  const cash = s.cash || 0;
  const liabilities = (s.debt || 0) + activeBondPrincipalOf(s);
  const wip = sum(
    (s.films || []).filter(
      (f) => !["Library", "Cancelled"].includes(f.stage) && !f.writtenOff && !isSoldStudioFilm(f),
    ),
    (f) => {
      const spend = Math.max(0, f.cost || 0);
      if (f.stage === "Shelved") return Math.round(spend * 0.6);
      const qualityLift =
        f.quality != null && f.quality > 70 ? 1 + (f.quality - 70) / 150 : 1;
      return Math.round(spend * qualityLift);
    },
  );
  const library = sum(
    (s.films || []).filter((f) => f.stage === "Library" && !isSoldStudioFilm(f)),
    (f) => Math.round((f.revenue || 0) * 0.25),
  );
  const facilities =
    Math.round((initFacilities(s).invested || 0) * 0.65) +
    realEstateBookValue(s);
  const tvVal = tvValuation(s);
  const totalWip = wip + tvVal.wip;
  const totalLibrary = library + tvVal.library;
  // One IP total: universes, non-universe franchises, and standalones. Acquisition
  // cost is carried in full so a purchased mega-IP is not written off or halved.
  const ip = studioIpAssetValue(s);
  const releasedFilmsCount = (s.films || []).filter((f) => f.stage === "Library" && !isSoldStudioFilm(f)).length;
  const airedTvSeasons = (s.television?.series || s.tv?.series || []).reduce(
    (n, ser) => n + (ser.seasons || []).filter((se) => se.aired || (se.episodesAired || 0) > 0).length,
    0,
  );
  const awardCount = Array.isArray(s.awards) ? s.awards.length : Number(s.awards) || 0;
  const earnedTrackRecord = releasedFilmsCount + airedTvSeasons + awardCount;
  const goodwill =
    earnedTrackRecord > 0
      ? Math.max(0, Math.round(Math.max(0, (s.rep || 0) - 6) * 200 * Math.min(1, earnedTrackRecord / 3)))
      : 0;
  // Book value (net assets): can legitimately be negative when debt exceeds assets.
  const book = Math.round(
    cash + totalWip + totalLibrary + facilities + ip + goodwill - liabilities,
  );
  // Company (market) valuation: a priced equity round anchors an implied post-money
  // valuation; later performance moves it by the change in book value since the round.
  const priced = latestPricedRound(s);
  let market = book;
  if (priced) {
    const baseline = priced.bookAtRound != null ? priced.bookAtRound : priced.amount;
    market = Math.round(priced.postMoney + (book - baseline));
  }
  const pub = s.ownership?.publicCompany;
  if (pub?.isPublic) {
    // Public issuance must not re-price the studio. Legacy public saves keep the
    // valuation they already had, then move only with book value.
    if (pub.publicValueAnchor == null || pub.publicBookAtAnchor == null) {
      pub.publicValueAnchor = Math.max(0, Math.round(market));
      pub.publicBookAtAnchor = book;
    }
    market = Math.round(pub.publicValueAnchor + (book - pub.publicBookAtAnchor));
  }
  const total = Math.max(0, market);
  return {
    total,
    book,
    marketUnfloored: market,
    pricedPostMoney: priced ? priced.postMoney : null,
    pricedRoundName: priced ? priced.name : null,
    cash,
    wip: totalWip,
    library: totalLibrary,
    facilities,
    ip,
    goodwill,
    liabilities,
  };
}


// Latest priced equity round (investment for a known equity stake) and its implied post-money valuation.
// Non-dilutive money (grants, crowdfunding) never sets a price.
export function latestPricedRound(s) {
  const o = s.ownership;
  if (!o || !Array.isArray(o.shareholders)) return null;
  const cands = [];
  for (const r of o.rounds || []) {
    if ((r.amount || 0) > 0 && (r.postMoney || 0) > 0 && (r.equityPct || 0) > 0)
      cands.push({ week: r.week || 0, postMoney: r.postMoney, amount: r.amount, name: r.roundName || r.stage || r.type, bookAtRound: r.bookAtRound ?? null });
  }
  for (const inv of s.corporate?.investors || []) {
    if ((inv.investedAmount || 0) > 0 && (inv.valuationAtRound || 0) > 0 && (inv.equityPct || 0) > 0)
      cands.push({ week: inv.week || 0, postMoney: inv.valuationAtRound, amount: inv.investedAmount, name: inv.round || inv.name, bookAtRound: inv.bookAtRound ?? null });
  }
  const totalShares = o.totalShares || 0;
  for (const h of o.shareholders) {
    if (h.category === "Founder" || !(h.investedAmount > 0) || !(h.shares > 0) || !totalShares) continue;
    if (h.postMoneyAtEntry > 0) {
      cands.push({ week: h.week || 0, postMoney: h.postMoneyAtEntry, amount: h.investedAmount, name: h.round || h.name, bookAtRound: h.bookAtRound ?? null });
      continue;
    }
    // Legacy saves: infer the stake this holder received from their invested capital.
    const pct = h.shares / totalShares;
    if (pct <= 0 || pct >= 1) continue;
    cands.push({ week: h.week || 0, postMoney: Math.round(h.investedAmount / pct), amount: h.investedAmount, name: h.round || h.name, bookAtRound: h.bookAtRound ?? null });
  }
  if (!cands.length) return null;
  cands.sort((a, b) => a.week - b.week || a.postMoney - b.postMoney);
  return cands[cands.length - 1];
}

// Historical industry conditions by active calendar year (e.g. 2016 vs 2026).
export function eraConditions(s) {
  const currentYear = (s?.year || 2026) + Math.floor((s?.week || 0) / 52);
  const clamped = Math.max(1980, Math.min(2050, currentYear));
  const yearsFrom2026 = clamped - 2026;
  // ~2.4% annual ticket inflation around 2026's ~$11.00 baseline (~$8.65 in 2016).
  const ticketPrice = Number(
    Math.max(4.5, Math.min(18, 11.0 * Math.pow(1.024, yearsFrom2026))).toFixed(
      2,
    ),
  );
  // Market gross index relative to 2026 baseline (2016 ≈ 0.87, 2026 = 1.00).
  const marketMultiplier = Number(
    Math.max(0.55, Math.min(1.25, 1 + yearsFrom2026 * 0.013)).toFixed(3),
  );
  // Streaming share maturity: ~36% in 2016 -> ~72% in 2021 -> 100% in 2026+.
  const streamingShare = Number(
    Math.max(0.18, Math.min(1.15, 0.36 + (clamped - 2016) * 0.064)).toFixed(2),
  );
  const theatricalBoost =
    clamped <= 2019 ? 1.06 : clamped <= 2021 ? 0.94 : 1.0;
  const eraLabel =
    clamped < 2016
      ? "Pre-streaming theatrical era"
      : clamped <= 2019
        ? "Peak theatrical & early streaming (2016–2019)"
        : clamped <= 2023
          ? "Streaming expansion & theatrical recovery (2020–2023)"
          : "Modern theatrical & streaming era (2024+)";
  return {
    year: clamped,
    ticketPrice,
    marketMultiplier,
    streamingShare,
    theatricalBoost,
    eraLabel,
  };
}

// Calibrate talent ages, debuts, and early-career popularity when starting
// before 2026 (e.g. 2016). Leaves 2026+ starts untouched for full parity.
export function calibrateHistoricalRoster(s) {
  if (!s || s.eraCalibrated || !Array.isArray(s.people) || !s.people.length)
    return;
  s.eraCalibrated = true;
  const y = s.year || 2026;
  if (y >= 2026) return;
  const shift = Math.min(20, 2026 - y);
  const modernHistorical = y >= 2005;
  for (const p of s.people) {
    if (p.bio != null || p.generic) continue; // Keep custom sandbox talent and generic actors intact
    if (!modernHistorical) {
      // Pre-2005 retro starts scale fees to historical market levels while keeping the roster playable.
      p.fee = Math.max(20, Math.round(p.fee * 0.72));
      continue;
    }
    const adjustedAge = p.age - shift;
    p.age = Math.max(12, adjustedAge);
    p.retireAt = Math.max(72, p.age + 6);
    if (adjustedAge < 18) {
      // Talent has not debuted yet in this starting year.
      p.debutWeek = (18 - adjustedAge) * 52;
      p.careerStatus = "Pre-debut";
      p.pop = Math.max(12, Math.round(p.pop * 0.55));
      p.rep = Math.max(15, Math.round(p.rep * 0.6));
      p.fee = Math.max(20, Math.round(p.fee * 0.35));
    } else if (adjustedAge < 27) {
      // Rising early-career talent in earlier era.
      const factor = 0.68 + ((adjustedAge - 18) / 9) * 0.27;
      p.careerStatus = "Rising";
      p.pop = clamp(Math.round(p.pop * factor));
      p.rep = clamp(Math.round(p.rep * (0.75 + ((adjustedAge - 18) / 9) * 0.2)));
      p.fee = Math.max(20, Math.round(p.fee * Math.pow(factor, 1.8)));
    } else {
      p.careerStatus = adjustedAge >= 55 ? "Veteran" : "Established";
    }
  }
}

export function actorAvailability(s, personId) {
  const p = s.people?.[personId];
  if (!p) return { available: false, status: "Unknown", freeWeek: s.week };
  if (p.retired && !s.rules?.available)
    return { available: false, status: "Retired", freeWeek: Infinity };
  if (p.debutWeek > s.week && !s.rules?.available)
    return {
      available: false,
      status: "Debuts " + date(s, p.debutWeek),
      freeWeek: p.debutWeek,
    };
  const currentFilm = p.job
    ? (s.films || []).find((f) => f.id === p.job)
    : null;
  const queuedFilm = (s.films || []).find(
    (f) =>
      f.stage === "Queued" &&
      (f.queuedCast?.includes(p.id) || f.cast?.includes(p.id)),
  );
  if (currentFilm) {
    const freeWeek = s.week + (currentFilm.left || 1);
    return {
      available: false,
      status: "Filming " + currentFilm.title + " until " + date(s, freeWeek),
      freeWeek,
      filmId: currentFilm.id,
      filmTitle: currentFilm.title,
    };
  }
  const availableWeek = talentAvailableWeek(s, p.until);
  if (availableWeek > s.week && !s.rules?.available) {
    return {
      available: false,
      status: "Booked until " + date(s, availableWeek),
      freeWeek: availableWeek,
    };
  }
  if (queuedFilm) {
    const endWeek = (queuedFilm.queueStart || s.week) + (queuedFilm.queueWeeks || 6);
    return {
      available: true,
      queuedConflict: true,
      status:
        "Queued for " +
        queuedFilm.title +
        " (" +
        date(s, queuedFilm.queueStart || s.week) +
        ")",
      freeWeek: endWeek,
      filmId: queuedFilm.id,
      filmTitle: queuedFilm.title,
    };
  }
  return { available: true, status: "Available now", freeWeek: s.week };
}

export function checkSchedulingConflicts(s, castIds) {
  const conflicts = [];
  let earliestFreeWeek = s.week;
  for (const id of castIds) {
    const info = actorAvailability(s, id);
    if (!info.available) {
      conflicts.push({
        id,
        name: s.people[id]?.name || "Talent #" + id,
        status: info.status,
        freeWeek: info.freeWeek,
      });
      if (Number.isFinite(info.freeWeek) && info.freeWeek > earliestFreeWeek) {
        earliestFreeWeek = info.freeWeek;
      }
    }
  }
  return {
    hasConflicts: conflicts.length > 0,
    conflicts,
    earliestFreeWeek,
  };
}


export function producerCareerStats(s, producer) {
  const isFounder = producer?.id === "founder";
  const histFilms = eligibleHistoricalFilms(s);
  const histByTitle = new Map();
  for (const h of histFilms) {
    const k = h.title.toLowerCase();
    if (!histByTitle.has(k) || h.gross > histByTitle.get(k).gross) histByTitle.set(k, h);
  }
  const filmography = [];
  const seen = new Set();
  const cutoffYear = s.timeline === "fictional" ? 0 : s.timeline === "historical" ? s.year + Math.floor(s.week / 52) : s.year - 1;

  const tpl = !isFounder ? PRODUCER_ROSTER.find((x) => x.id === producer.id) : null;
  const histTitles = tpl?.historicalTitles || [];
  if (!isFounder && histTitles.length) {
    for (const t of histTitles) {
      const h = histByTitle.get(t.toLowerCase());
      if (!h || seen.has(h.key)) continue;
      seen.add(h.key);
      filmography.push({
        id: h.id,
        title: h.title,
        year: h.year,
        studio: h.studio,
        gross: h.gross,
        historical: true,
        estimated: Boolean(h.estimated),
      });
    }
  }

  for (const f of s.films || []) {
    if (f.release == null || f.release > s.week || f.stage === "Cancelled") continue;
    const credited = isFounder
      ? true
      : f.producer === producer.id ||
        (f.coProduction?.eligibleProducers || []).some((ep) => ep.name === producer.name);
    if (!credited) continue;
    const key = "sim:" + f.id;
    if (seen.has(key)) continue;
    seen.add(key);
    filmography.push({
      id: f.id,
      title: f.title,
      year: s.year + Math.floor(f.release / 52),
      studio: s.studio,
      gross: (f.dom || 0) + (f.int || 0),
      historical: false,
      coProduction: Boolean(f.coProduction),
    });
  }

  const simAwards = isFounder
    ? (s.awards || []).filter((a) => a.category === "Best Picture" || a.category === "Producer of the Year")
    : (producer.awards || []);
  const histAwards = !isFounder && Array.isArray(tpl?.historicalAwards)
    ? tpl.historicalAwards.filter((a) => a.year <= cutoffYear)
    : [];
  const allAwards = [...histAwards, ...simAwards];

  const lifetimeGross = filmography.reduce((n, x) => n + (x.gross || 0), 0);
  const creditsCount = filmography.length;
  const averageGross = creditsCount ? Math.round(lifetimeGross / creditsCount) : 0;
  const highestGrossingFilm = filmography.slice().sort((a, b) => b.gross - a.gross)[0] || null;
  const bestPictureWins = allAwards.filter((a) => a.category === "Best Picture" && a.win).length;
  const bestPictureNods = allAwards.filter((a) => a.category === "Best Picture" && !a.win).length;
  const producerAwardWins = allAwards.filter((a) => a.category === "Producer of the Year" && a.win).length;
  const producerAwardNods = allAwards.filter((a) => a.category === "Producer of the Year" && !a.win).length;
  const totalWins = allAwards.filter((a) => a.win).length;
  const totalNods = allAwards.filter((a) => !a.win).length;

  const milestones = [...(producer.milestones || [])];
  if (lifetimeGross >= 10000000) milestones.push("$10B+ Career Box Office");
  else if (lifetimeGross >= 1000000) milestones.push("$1B+ Career Box Office");
  if (bestPictureWins > 0) milestones.push(bestPictureWins + "x Best Picture Winner");
  if (producerAwardWins > 0) milestones.push(producerAwardWins + "x Producer of the Year");
  if (producer.dualExecutive && producer.executiveRole) milestones.push("Dual-Hat: " + producer.executiveRole);

  return {
    id: producer.id,
    name: producer.name,
    studioAffiliation: isFounder ? s.studio : (producer.studioAffiliation || "Independent"),
    dualExecutive: Boolean(producer.dualExecutive),
    executiveRole: producer.executiveRole || null,
    genre: producer.genre || "Drama",
    secondary: producer.secondary || "Thriller",
    skill: producer.skill ?? 85,
    rep: producer.rep ?? (s.rep || 50),
    creditsCount,
    lifetimeGross,
    averageGross,
    highestGrossingFilm,
    bestPictureWins,
    bestPictureNods,
    producerAwardWins,
    producerAwardNods,
    totalWins,
    totalNods,
    awards: allAwards,
    filmography: filmography.sort((a, b) => b.gross - a.gross || b.year - a.year),
    milestones: [...new Set(milestones)],
    bio: producer.bio || "",
  };
}

export const PRODUCER_SORTS = [
  ["lifetimeGross", "Lifetime WW Box Office"],
  ["averageGross", "Average Gross"],
  ["credits", "Credits"],
  ["bestPictureWins", "Best Picture Wins"],
  ["nominations", "Award Nominations"],
  ["name", "Name"],
];

export function producerLeaderboard(s, sortBy = "lifetimeGross") {
  const list = initProducers(s).map((p) => producerCareerStats(s, p));
  list.push(
    producerCareerStats(s, {
      id: "founder",
      name: s.producer + " (You)",
      studioAffiliation: s.studio,
      dualExecutive: true,
      executiveRole: "Founder & President, " + s.studio,
      genre: "Variety",
      secondary: "Drama",
      skill: 85,
      rep: s.rep || 50,
      bio: "Founder and lead producer of " + s.studio + ".",
    }),
  );
  const comparators = {
    lifetimeGross: (a, b) => b.lifetimeGross - a.lifetimeGross || b.creditsCount - a.creditsCount,
    averageGross: (a, b) => b.averageGross - a.averageGross || b.lifetimeGross - a.lifetimeGross,
    credits: (a, b) => b.creditsCount - a.creditsCount || b.lifetimeGross - a.lifetimeGross,
    bestPictureWins: (a, b) => b.bestPictureWins - a.bestPictureWins || b.totalWins - a.totalWins || b.lifetimeGross - a.lifetimeGross,
    nominations: (a, b) => (b.totalNods + b.totalWins) - (a.totalNods + a.totalWins) || b.bestPictureWins - a.bestPictureWins,
    name: (a, b) => String(a.name).localeCompare(String(b.name)),
  };
  return list.sort(comparators[sortBy] || comparators.lifetimeGross);
}
