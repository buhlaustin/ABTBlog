import { TALENT_FILMOGRAPHY } from "./talent-credits.js";
// Historically grounded multi-role eligibility and date-filtered real-world
// career records for NPC talent and industry legends.
// All monetary values are in $K (thousands of USD) to match Studio Empire currency.

export const MULTI_ROLE_CATALOG = {
  "Christopher Nolan": {
    bio: "British-American auteur known for large-format, nonlinear thrillers and sci-fi epics.",
    roles: [
      { role: "Director", since: 1998, skill: 98 },
      { role: "Writer", since: 1998, skill: 94 },
      { role: "Producer", since: 2000, skill: 92 },
    ],
  },
  "Ben Affleck": {
    bio: "Actor, screenwriter, director, and producer whose career spans indie drama and major studio thrillers.",
    roles: [
      { role: "Actor", since: 1992, skill: 82 },
      { role: "Writer", since: 1997, skill: 87 },
      { role: "Producer", since: 2002, skill: 82 },
      { role: "Director", since: 2007, skill: 88 },
    ],
  },
  "Robert Downey Jr.": {
    bio: "Veteran performer and producer who anchored modern superhero cinema and prestige drama.",
    roles: [
      { role: "Actor", since: 1985, skill: 93 },
      { role: "Producer", since: 2010, skill: 78 },
    ],
  },
  "James Gunn": {
    bio: "Writer-director and studio architect known for irreverent genre ensemble films.",
    roles: [
      { role: "Director", since: 2006, skill: 89 },
      { role: "Writer", since: 1996, skill: 87 },
      { role: "Producer", since: 2012, skill: 85 },
    ],
  },
  "Margot Robbie": {
    bio: "Acclaimed actor and co-founder of a major filmmaker-driven production banner.",
    roles: [
      { role: "Actor", since: 2011, skill: 91 },
      { role: "Producer", since: 2014, skill: 84 },
    ],
  },
  "Aaron Sorkin": {
    bio: "Playwright, screenwriter, television creator, and director known for rapid-fire dramatic dialogue.",
    roles: [
      { role: "Writer", since: 1992, skill: 96 },
      { role: "Showrunner", since: 1999, skill: 93 },
      { role: "Producer", since: 1999, skill: 83 },
      { role: "Director", since: 2017, skill: 80 },
    ],
  },
  "Greta Gerwig": {
    bio: "Actor, screenwriter, and director celebrated for character-driven comedies and literary adaptations.",
    roles: [
      { role: "Actor", since: 2006, skill: 81 },
      { role: "Writer", since: 2007, skill: 88 },
      { role: "Director", since: 2017, skill: 90 },
    ],
  },
  "Jordan Peele": {
    bio: "Comedian turned genre auteur, screenwriter, and producer specializing in social thrillers.",
    roles: [
      { role: "Actor", since: 2003, skill: 81 },
      { role: "Writer", since: 2012, skill: 89 },
      { role: "Producer", since: 2014, skill: 85 },
      { role: "Director", since: 2017, skill: 90 },
    ],
  },
  "Steven Spielberg": {
    bio: "Pioneering blockbuster director and prolific studio producer across five decades.",
    roles: [
      { role: "Director", since: 1971, skill: 99 },
      { role: "Producer", since: 1978, skill: 96 },
    ],
  },
  "James Cameron": {
    bio: "Writer-director and technical innovator behind multiple all-time global box-office records.",
    roles: [
      { role: "Director", since: 1981, skill: 97 },
      { role: "Writer", since: 1984, skill: 89 },
      { role: "Producer", since: 1991, skill: 93 },
    ],
  },
  "Quentin Tarantino": {
    bio: "Writer-director famed for nonlinear crime dramas, sharp dialogue, and genre homages.",
    roles: [
      { role: "Director", since: 1992, skill: 96 },
      { role: "Writer", since: 1992, skill: 97 },
      { role: "Producer", since: 1994, skill: 82 },
      { role: "Actor", since: 1992, skill: 64 },
    ],
  },
  "Martin Scorsese": {
    bio: "Master filmmaker and producer renowned for American crime epics and character studies.",
    roles: [
      { role: "Director", since: 1967, skill: 99 },
      { role: "Producer", since: 1990, skill: 90 },
      { role: "Writer", since: 1973, skill: 84 },
    ],
  },
  "Ridley Scott": {
    bio: "Visual stylist and prolific producer behind landmark sci-fi and historical epics.",
    roles: [
      { role: "Director", since: 1977, skill: 92 },
      { role: "Producer", since: 1995, skill: 88 },
    ],
  },
  "Denis Villeneuve": {
    bio: "Director and screenwriter acclaimed for atmospheric sci-fi and taut thrillers.",
    roles: [
      { role: "Director", since: 1998, skill: 96 },
      { role: "Writer", since: 1998, skill: 86 },
      { role: "Producer", since: 2016, skill: 84 },
    ],
  },
  "Ryan Coogler": {
    bio: "Writer-director and producer bridging intimate indie drama and global franchise cinema.",
    roles: [
      { role: "Director", since: 2013, skill: 91 },
      { role: "Writer", since: 2013, skill: 88 },
      { role: "Producer", since: 2018, skill: 84 },
    ],
  },
  "Damien Chazelle": {
    bio: "Writer-director recognized for kinetic musical dramas and period spectacles.",
    roles: [
      { role: "Director", since: 2009, skill: 92 },
      { role: "Writer", since: 2009, skill: 88 },
      { role: "Producer", since: 2018, skill: 80 },
    ],
  },
  "Taika Waititi": {
    bio: "Writer-director, actor, and producer blending offbeat comedy with studio tentpoles.",
    roles: [
      { role: "Director", since: 2007, skill: 86 },
      { role: "Writer", since: 2007, skill: 87 },
      { role: "Actor", since: 2007, skill: 74 },
      { role: "Producer", since: 2014, skill: 80 },
    ],
  },
  "Tom Cruise": {
    bio: "Global action star and hands-on franchise producer.",
    roles: [
      { role: "Actor", since: 1981, skill: 94 },
      { role: "Producer", since: 1996, skill: 89 },
    ],
  },
  "Leonardo DiCaprio": {
    bio: "Prestige leading actor and environmental/film producer.",
    roles: [
      { role: "Actor", since: 1991, skill: 98 },
      { role: "Producer", since: 2004, skill: 84 },
    ],
  },
  "Scarlett Johansson": {
    bio: "Versatile leading actor across studio franchises and independent cinema.",
    roles: [
      { role: "Actor", since: 1994, skill: 89 },
      { role: "Producer", since: 2019, skill: 78 },
    ],
  },
  "Meryl Streep": {
    bio: "Widely regarded as one of the most decorated screen actors in cinema history.",
    roles: [{ role: "Actor", since: 1977, skill: 99 }],
  },
  "Tom Hanks": {
    bio: "Beloved dramatic and comedic actor who also produces, writes, and directs.",
    roles: [
      { role: "Actor", since: 1980, skill: 99 },
      { role: "Producer", since: 1998, skill: 88 },
      { role: "Director", since: 1996, skill: 76 },
      { role: "Writer", since: 1996, skill: 75 },
    ],
  },
  "Denzel Washington": {
    bio: "Commanding screen actor, director, and producer of American drama.",
    roles: [
      { role: "Actor", since: 1981, skill: 99 },
      { role: "Director", since: 2002, skill: 83 },
      { role: "Producer", since: 2002, skill: 82 },
    ],
  },
  "Brad Pitt": {
    bio: "Leading man and Academy Award-winning studio producer.",
    roles: [
      { role: "Actor", since: 1987, skill: 92 },
      { role: "Producer", since: 2001, skill: 91 },
    ],
  },
  "Matt Damon": {
    bio: "Actor, Academy Award-winning screenwriter, and producer.",
    roles: [
      { role: "Actor", since: 1988, skill: 91 },
      { role: "Writer", since: 1997, skill: 86 },
      { role: "Producer", since: 2002, skill: 83 },
    ],
  },
  "Bradley Cooper": {
    bio: "Actor turned writer-director and producer of prestige studio dramas.",
    roles: [
      { role: "Actor", since: 2001, skill: 90 },
      { role: "Producer", since: 2011, skill: 84 },
      { role: "Director", since: 2018, skill: 86 },
      { role: "Writer", since: 2018, skill: 81 },
    ],
  },
  "George Clooney": {
    bio: "Actor, director, writer, and producer known for political thrillers and capers.",
    roles: [
      { role: "Actor", since: 1987, skill: 89 },
      { role: "Producer", since: 2000, skill: 86 },
      { role: "Director", since: 2002, skill: 82 },
      { role: "Writer", since: 2005, skill: 79 },
    ],
  },
  "Clint Eastwood": {
    bio: "Iconic western/action star turned Oscar-winning director and producer.",
    roles: [
      { role: "Actor", since: 1955, skill: 90 },
      { role: "Director", since: 1971, skill: 94 },
      { role: "Producer", since: 1971, skill: 88 },
    ],
  },
  "Jon Favreau": {
    bio: "Actor, writer, director, and showrunner who launched modern franchise filmmaking.",
    roles: [
      { role: "Director", since: 2001, skill: 86 },
      { role: "Actor", since: 1993, skill: 76 },
      { role: "Writer", since: 1996, skill: 82 },
      { role: "Producer", since: 2008, skill: 88 },
      { role: "Showrunner", since: 2019, skill: 87 },
    ],
  },
  "John Krasinski": {
    bio: "Actor turned genre writer-director and producer.",
    roles: [
      { role: "Actor", since: 2002, skill: 82 },
      { role: "Director", since: 2009, skill: 84 },
      { role: "Writer", since: 2009, skill: 81 },
      { role: "Producer", since: 2012, skill: 80 },
    ],
  },
  "Michael B. Jordan": {
    bio: "Dramatic and action leading actor expanding into producing and directing.",
    roles: [
      { role: "Actor", since: 2001, skill: 85 },
      { role: "Producer", since: 2018, skill: 79 },
      { role: "Director", since: 2023, skill: 80 },
    ],
  },
  "Emma Stone": {
    bio: "Two-time Academy Award-winning actor and creative producer.",
    roles: [
      { role: "Actor", since: 2007, skill: 95 },
      { role: "Producer", since: 2020, skill: 82 },
    ],
  },
  "Viola Davis": {
    bio: "EGOT-winning actor and producer of prestige film and television.",
    roles: [
      { role: "Actor", since: 1996, skill: 97 },
      { role: "Producer", since: 2016, skill: 82 },
    ],
  },
  "Reese Witherspoon": {
    bio: "Oscar-winning actor and prolific book-to-screen producer.",
    roles: [
      { role: "Actor", since: 1991, skill: 88 },
      { role: "Producer", since: 2003, skill: 88 },
    ],
  },
  "Ryan Reynolds": {
    bio: "Comedic action star, writer, and franchise producer.",
    roles: [
      { role: "Actor", since: 1993, skill: 82 },
      { role: "Producer", since: 2016, skill: 84 },
      { role: "Writer", since: 2018, skill: 76 },
    ],
  },
  "Dwayne Johnson": {
    bio: "Global blockbuster star and action franchise producer.",
    roles: [
      { role: "Actor", since: 2001, skill: 76 },
      { role: "Producer", since: 2012, skill: 80 },
    ],
  },
  "Will Smith": {
    bio: "Box-office leading man and studio producer.",
    roles: [
      { role: "Actor", since: 1992, skill: 88 },
      { role: "Producer", since: 2002, skill: 82 },
    ],
  },
  "Seth Rogen": {
    bio: "Comedic actor, screenwriter, producer, and co-director.",
    roles: [
      { role: "Actor", since: 2001, skill: 78 },
      { role: "Writer", since: 2007, skill: 84 },
      { role: "Producer", since: 2007, skill: 85 },
      { role: "Director", since: 2013, skill: 79 },
    ],
  },
  "Donald Glover": {
    bio: "Multi-hyphenate actor, writer, showrunner, and producer.",
    roles: [
      { role: "Actor", since: 2009, skill: 84 },
      { role: "Writer", since: 2006, skill: 87 },
      { role: "Showrunner", since: 2016, skill: 89 },
      { role: "Producer", since: 2016, skill: 83 },
    ],
  },
  "Vince Gilligan": {
    bio: "Acclaimed television showrunner, writer, and director of prestige crime drama.",
    roles: [
      { role: "Writer", since: 1993, skill: 95 },
      { role: "Showrunner", since: 2008, skill: 97 },
      { role: "Director", since: 2008, skill: 87 },
      { role: "Producer", since: 2008, skill: 91 },
    ],
  },
  "Shonda Rhimes": {
    bio: "Prolific television creator, showrunner, writer, and executive producer.",
    roles: [
      { role: "Writer", since: 1999, skill: 88 },
      { role: "Showrunner", since: 2005, skill: 94 },
      { role: "Producer", since: 2005, skill: 92 },
    ],
  },
  "Taylor Sheridan": {
    bio: "Actor turned screenwriter, neo-western director, and television showrunner.",
    roles: [
      { role: "Writer", since: 2015, skill: 90 },
      { role: "Actor", since: 2005, skill: 72 },
      { role: "Director", since: 2017, skill: 83 },
      { role: "Showrunner", since: 2018, skill: 90 },
      { role: "Producer", since: 2018, skill: 86 },
    ],
  },
  "Phoebe Waller-Bridge": {
    bio: "Playwright, screenwriter, showrunner, and performer.",
    roles: [
      { role: "Writer", since: 2016, skill: 91 },
      { role: "Actor", since: 2009, skill: 85 },
      { role: "Showrunner", since: 2016, skill: 90 },
      { role: "Producer", since: 2016, skill: 82 },
    ],
  },
  "Christopher McQuarrie": {
    bio: "Oscar-winning screenwriter, action director, and franchise producer.",
    roles: [
      { role: "Writer", since: 1995, skill: 91 },
      { role: "Director", since: 2000, skill: 90 },
      { role: "Producer", since: 2015, skill: 86 },
    ],
  },
  "Noah Baumbach": {
    bio: "Writer-director and producer of sharp contemporary domestic dramas.",
    roles: [
      { role: "Writer", since: 1995, skill: 91 },
      { role: "Director", since: 1995, skill: 88 },
      { role: "Producer", since: 2005, skill: 81 },
    ],
  },
  "J. J. Abrams": {
    bio: "Writer-director, television creator, and blockbuster producer.",
    roles: [
      { role: "Director", since: 2006, skill: 86 },
      { role: "Writer", since: 1991, skill: 84 },
      { role: "Producer", since: 2001, skill: 90 },
      { role: "Showrunner", since: 1998, skill: 87 },
    ],
  },
  "Guillermo del Toro": {
    bio: "Oscar-winning writer-director and producer of dark fantasy cinema.",
    roles: [
      { role: "Director", since: 1993, skill: 93 },
      { role: "Writer", since: 1993, skill: 88 },
      { role: "Producer", since: 2001, skill: 86 },
    ],
  },
  "Alfonso Cuarón": {
    bio: "Writer-director and producer celebrated for technical ambition and intimate drama.",
    roles: [
      { role: "Director", since: 1991, skill: 95 },
      { role: "Writer", since: 1991, skill: 88 },
      { role: "Producer", since: 2001, skill: 86 },
    ],
  },
  "Bong Joon-ho": {
    bio: "South Korean auteur blending social satire, thriller tension, and genre craft.",
    roles: [
      { role: "Director", since: 2000, skill: 96 },
      { role: "Writer", since: 2000, skill: 93 },
      { role: "Producer", since: 2014, skill: 84 },
    ],
  },
  "Peter Jackson": {
    bio: "Director, writer, and producer of landmark fantasy epics.",
    roles: [
      { role: "Director", since: 1987, skill: 93 },
      { role: "Writer", since: 1987, skill: 86 },
      { role: "Producer", since: 1994, skill: 89 },
    ],
  },
  "Rian Johnson": {
    bio: "Writer-director and producer of neo-noir mysteries and genre films.",
    roles: [
      { role: "Director", since: 2005, skill: 89 },
      { role: "Writer", since: 2005, skill: 91 },
      { role: "Producer", since: 2019, skill: 83 },
    ],
  },
  "Wes Anderson": {
    bio: "Stylized writer-director and producer of ensemble comedies.",
    roles: [
      { role: "Director", since: 1996, skill: 92 },
      { role: "Writer", since: 1996, skill: 90 },
      { role: "Producer", since: 2001, skill: 83 },
    ],
  },
  "Paul Thomas Anderson": {
    bio: "Writer-director and producer of acclaimed American character epics.",
    roles: [
      { role: "Director", since: 1996, skill: 97 },
      { role: "Writer", since: 1996, skill: 95 },
      { role: "Producer", since: 2002, skill: 85 },
    ],
  },
  "Matt Reeves": {
    bio: "Writer-director and producer of grounded genre blockbusters.",
    roles: [
      { role: "Director", since: 1996, skill: 89 },
      { role: "Writer", since: 1996, skill: 85 },
      { role: "Producer", since: 2014, skill: 83 },
    ],
  },
  "Sam Raimi": {
    bio: "Horror innovator, superhero director, writer, and prolific genre producer.",
    roles: [
      { role: "Director", since: 1981, skill: 88 },
      { role: "Writer", since: 1981, skill: 81 },
      { role: "Producer", since: 1992, skill: 87 },
    ],
  },
  "Edgar Wright": {
    bio: "Writer-director known for rhythmic genre comedies and action.",
    roles: [
      { role: "Director", since: 2004, skill: 89 },
      { role: "Writer", since: 2004, skill: 88 },
      { role: "Producer", since: 2013, skill: 79 },
    ],
  },
  "Alex Garland": {
    bio: "Novelist and screenwriter turned sci-fi director.",
    roles: [
      { role: "Writer", since: 2002, skill: 89 },
      { role: "Director", since: 2014, skill: 87 },
    ],
  },
  "Spike Lee": {
    bio: "Auteur director, writer, producer, and occasional performer.",
    roles: [
      { role: "Director", since: 1986, skill: 92 },
      { role: "Writer", since: 1986, skill: 89 },
      { role: "Producer", since: 1986, skill: 86 },
      { role: "Actor", since: 1986, skill: 70 },
    ],
  },
  "M. Night Shyamalan": {
    bio: "Writer-director and self-financing thriller producer.",
    roles: [
      { role: "Director", since: 1992, skill: 83 },
      { role: "Writer", since: 1992, skill: 82 },
      { role: "Producer", since: 1999, skill: 84 },
    ],
  },
  "Adam McKay": {
    bio: "Comedy writer-director turned satirical drama filmmaker and producer.",
    roles: [
      { role: "Director", since: 2004, skill: 86 },
      { role: "Writer", since: 2004, skill: 88 },
      { role: "Producer", since: 2008, skill: 87 },
    ],
  },
  "Judd Apatow": {
    bio: "Comedy writer, director, and powerhouse producer.",
    roles: [
      { role: "Director", since: 2005, skill: 82 },
      { role: "Writer", since: 1995, skill: 85 },
      { role: "Producer", since: 2004, skill: 90 },
    ],
  },
  "Sylvester Stallone": {
    bio: "Action icon, Oscar-nominated screenwriter, director, and producer.",
    roles: [
      { role: "Actor", since: 1976, skill: 82 },
      { role: "Writer", since: 1976, skill: 80 },
      { role: "Director", since: 1978, skill: 76 },
      { role: "Producer", since: 1985, skill: 79 },
    ],
  },
  "Ron Howard": {
    bio: "Former child actor turned Oscar-winning studio director and producer.",
    roles: [
      { role: "Director", since: 1977, skill: 88 },
      { role: "Producer", since: 1986, skill: 89 },
      { role: "Actor", since: 1960, skill: 74 },
    ],
  },
  "Tim Burton": {
    bio: "Gothic fantasy director and producer.",
    roles: [
      { role: "Director", since: 1985, skill: 87 },
      { role: "Producer", since: 1993, skill: 82 },
    ],
  },
  "Zack Snyder": {
    bio: "Stylized action director, writer, and producer.",
    roles: [
      { role: "Director", since: 2004, skill: 81 },
      { role: "Producer", since: 2010, skill: 80 },
      { role: "Writer", since: 2006, skill: 74 },
    ],
  },
  "Charlize Theron": {
    bio: "Oscar-winning dramatic and action actor and genre producer.",
    roles: [
      { role: "Actor", since: 1996, skill: 92 },
      { role: "Producer", since: 2003, skill: 82 },
    ],
  },
  "Nicole Kidman": {
    bio: "Oscar-winning actor and prolific film/TV producer.",
    roles: [
      { role: "Actor", since: 1989, skill: 93 },
      { role: "Producer", since: 2010, skill: 84 },
    ],
  },
  "Tobey Maguire": {
    bio: "Leading actor known for dramatic roles and the original Spider-Man films, who also produces.",
    roles: [
      { role: "Actor", since: 1989, skill: 83 },
      { role: "Producer", since: 2002, skill: 78 },
    ],
  },
};

// Curated dated historical filmography & awards records.
// Each legend/star has:
//   - roles: default career roles (filtered by since year where applicable)
//   - reputation: baseline industry reputation
//   - hallOfFameSince / lifetimeAchievementSince: earliest real-world year honor applies
//   - baseline: optional pre-era summary for prolific early-career catalogs
//     { maxYear, credits, gross, avgQuality, wins, nominations, roles }
//   - films: dated releases [{ title, year, roles, gross ($K), critics, audience, wins, nominations, estimated? }]
export const HISTORICAL_CAREER_RECORDS = {
  "Kevin Feige": {
    isLegend: true,
    roles: ["Producer", "Executive Producer"],
    reputation: 96,
    hallOfFameSince: 2018,
    lifetimeAchievementSince: 2019,
    films: [
      { title: "Iron Man", year: 2008, roles: ["Producer"], gross: 585796, critics: 94, audience: 91, wins: 0, nominations: 0 },
      { title: "The Incredible Hulk", year: 2008, roles: ["Producer"], gross: 264770, critics: 67, audience: 70, wins: 0, nominations: 0 },
      { title: "Iron Man 2", year: 2010, roles: ["Producer"], gross: 623933, critics: 72, audience: 71, wins: 0, nominations: 0 },
      { title: "Thor", year: 2011, roles: ["Producer"], gross: 449326, critics: 77, audience: 76, wins: 0, nominations: 0 },
      { title: "Captain America: The First Avenger", year: 2011, roles: ["Producer"], gross: 370569, critics: 80, audience: 75, wins: 0, nominations: 0 },
      { title: "The Avengers", year: 2012, roles: ["Producer"], gross: 1518815, critics: 91, audience: 91, wins: 0, nominations: 0 },
      { title: "Iron Man 3", year: 2013, roles: ["Producer"], gross: 1215577, critics: 79, audience: 78, wins: 0, nominations: 0 },
      { title: "Thor: The Dark World", year: 2013, roles: ["Producer"], gross: 644783, critics: 67, audience: 75, wins: 0, nominations: 0 },
      { title: "Captain America: The Winter Soldier", year: 2014, roles: ["Producer"], gross: 714421, critics: 90, audience: 92, wins: 0, nominations: 0 },
      { title: "Guardians of the Galaxy", year: 2014, roles: ["Producer"], gross: 773350, critics: 92, audience: 92, wins: 0, nominations: 0 },
      { title: "Avengers: Age of Ultron", year: 2015, roles: ["Producer"], gross: 1405018, critics: 76, audience: 82, wins: 0, nominations: 0 },
      { title: "Ant-Man", year: 2015, roles: ["Producer"], gross: 519311, critics: 83, audience: 85, wins: 0, nominations: 0 },
      { title: "Captain America: Civil War", year: 2016, roles: ["Producer"], gross: 1155046, critics: 90, audience: 89, wins: 0, nominations: 0 },
      { title: "Doctor Strange", year: 2016, roles: ["Producer"], gross: 677796, critics: 89, audience: 86, wins: 0, nominations: 0, month: 11 },
      { title: "Guardians of the Galaxy Vol. 2", year: 2017, roles: ["Producer"], gross: 863756, critics: 85, audience: 87, wins: 0, nominations: 0 },
      { title: "Spider-Man: Homecoming", year: 2017, roles: ["Producer"], gross: 880166, critics: 92, audience: 87, wins: 0, nominations: 0 },
      { title: "Thor: Ragnarok", year: 2017, roles: ["Producer"], gross: 853983, critics: 93, audience: 87, wins: 0, nominations: 0 },
      { title: "Black Panther", year: 2018, roles: ["Producer"], gross: 1349926, critics: 96, audience: 79, wins: 0, nominations: 1 },
      { title: "Avengers: Infinity War", year: 2018, roles: ["Producer"], gross: 2052415, critics: 85, audience: 92, wins: 0, nominations: 0 },
      { title: "Ant-Man and the Wasp", year: 2018, roles: ["Producer"], gross: 622674, critics: 87, audience: 80, wins: 0, nominations: 0 },
      { title: "Captain Marvel", year: 2019, roles: ["Producer"], gross: 1131416, critics: 79, audience: 45, wins: 0, nominations: 0 },
      { title: "Avengers: Endgame", year: 2019, roles: ["Producer"], gross: 2799439, critics: 94, audience: 90, wins: 0, nominations: 0 },
      { title: "Spider-Man: Far From Home", year: 2019, roles: ["Producer"], gross: 1132679, critics: 90, audience: 95, wins: 0, nominations: 0 },
      { title: "Shang-Chi and the Legend of the Ten Rings", year: 2021, roles: ["Producer"], gross: 432243, critics: 91, audience: 98, wins: 0, nominations: 0 },
      { title: "Spider-Man: No Way Home", year: 2021, roles: ["Producer"], gross: 1921847, critics: 93, audience: 98, wins: 0, nominations: 0 },
      { title: "Doctor Strange in the Multiverse of Madness", year: 2022, roles: ["Producer"], gross: 955775, critics: 73, audience: 85, wins: 0, nominations: 0 },
      { title: "Thor: Love and Thunder", year: 2022, roles: ["Producer"], gross: 760928, critics: 63, audience: 77, wins: 0, nominations: 0 },
      { title: "Black Panther: Wakanda Forever", year: 2022, roles: ["Producer"], gross: 859208, critics: 84, audience: 94, wins: 0, nominations: 0 },
      { title: "Guardians of the Galaxy Vol. 3", year: 2023, roles: ["Producer"], gross: 845555, critics: 82, audience: 94, wins: 0, nominations: 0 },
      { title: "Deadpool & Wolverine", year: 2024, roles: ["Producer"], gross: 1338073, critics: 78, audience: 94, wins: 0, nominations: 1 },
    ],
  },
  "Christopher Nolan": {
    isLegend: true,
    roles: ["Director", "Writer", "Producer"],
    reputation: 97,
    hallOfFameSince: 2018,
    lifetimeAchievementSince: 2024,
    films: [
      { title: "Following", year: 1998, roles: ["Director", "Writer"], gross: 48, critics: 81, audience: 84, wins: 0, nominations: 0 },
      { title: "Memento", year: 2000, roles: ["Director", "Writer"], gross: 39723, critics: 94, audience: 94, wins: 0, nominations: 1 },
      { title: "Insomnia", year: 2002, roles: ["Director"], gross: 113714, critics: 92, audience: 77, wins: 0, nominations: 0 },
      { title: "Batman Begins", year: 2005, roles: ["Director", "Writer"], gross: 373661, critics: 85, audience: 94, wins: 0, nominations: 0 },
      { title: "The Prestige", year: 2006, roles: ["Director", "Writer", "Producer"], gross: 109676, critics: 76, audience: 92, wins: 0, nominations: 0 },
      { title: "The Dark Knight", year: 2008, roles: ["Director", "Writer", "Producer"], gross: 1006234, critics: 94, audience: 94, wins: 0, nominations: 0 },
      { title: "Inception", year: 2010, roles: ["Director", "Writer", "Producer"], gross: 836848, critics: 87, audience: 91, wins: 0, nominations: 2 },
      { title: "The Dark Knight Rises", year: 2012, roles: ["Director", "Writer", "Producer"], gross: 1081169, critics: 87, audience: 90, wins: 0, nominations: 0 },
      { title: "Interstellar", year: 2014, roles: ["Director", "Writer", "Producer"], gross: 701729, critics: 73, audience: 86, wins: 0, nominations: 0 },
      { title: "Dunkirk", year: 2017, roles: ["Director", "Writer", "Producer"], gross: 527016, critics: 92, audience: 81, wins: 0, nominations: 2 },
      { title: "Tenet", year: 2020, roles: ["Director", "Writer", "Producer"], gross: 365294, critics: 69, audience: 76, wins: 0, nominations: 0 },
      { title: "Oppenheimer", year: 2023, roles: ["Director", "Writer", "Producer"], gross: 975594, critics: 93, audience: 91, wins: 2, nominations: 3 },
    ],
  },
  "Jordan Peele": {
    isLegend: true,
    roles: ["Director", "Writer", "Producer", "Actor"],
    reputation: 90,
    hallOfFameSince: 2099,
    lifetimeAchievementSince: 2099,
    films: [
      { title: "Key & Peele (Series)", year: 2012, roles: ["Actor", "Writer", "Producer"], gross: 0, critics: 95, audience: 92, wins: 0, nominations: 0, kind: "Series" },
      { title: "Keanu", year: 2016, roles: ["Actor", "Writer", "Producer"], gross: 20700, critics: 78, audience: 64, wins: 0, nominations: 0 },
      { title: "Get Out", year: 2017, roles: ["Director", "Writer", "Producer"], gross: 255745, critics: 98, audience: 86, wins: 1, nominations: 3 },
      { title: "BlacKkKlansman", year: 2018, roles: ["Producer"], gross: 93400, critics: 96, audience: 83, wins: 0, nominations: 1 },
      { title: "Us", year: 2019, roles: ["Director", "Writer", "Producer"], gross: 256067, critics: 93, audience: 60, wins: 0, nominations: 0 },
      { title: "Candyman", year: 2021, roles: ["Writer", "Producer"], gross: 77411, critics: 84, audience: 72, wins: 0, nominations: 0 },
      { title: "Nope", year: 2022, roles: ["Director", "Writer", "Producer"], gross: 172325, critics: 83, audience: 69, wins: 0, nominations: 0 },
    ],
  },
  "Greta Gerwig": {
    isLegend: true,
    roles: ["Director", "Writer", "Actor"],
    reputation: 91,
    hallOfFameSince: 2099,
    lifetimeAchievementSince: 2099,
    films: [
      { title: "Greenberg", year: 2010, roles: ["Actor"], gross: 6490, critics: 76, audience: 49, wins: 0, nominations: 0 },
      { title: "Frances Ha", year: 2012, roles: ["Actor", "Writer"], gross: 11260, critics: 92, audience: 78, wins: 0, nominations: 0 },
      { title: "Mistress America", year: 2015, roles: ["Actor", "Writer"], gross: 4900, critics: 82, audience: 69, wins: 0, nominations: 0 },
      { title: "Jackie", year: 2016, roles: ["Actor"], gross: 24500, critics: 87, audience: 61, wins: 0, nominations: 0 },
      { title: "20th Century Women", year: 2016, roles: ["Actor"], gross: 7300, critics: 89, audience: 79, wins: 0, nominations: 0 },
      { title: "Lady Bird", year: 2017, roles: ["Director", "Writer"], gross: 78966, critics: 99, audience: 79, wins: 0, nominations: 2 },
      { title: "Little Women", year: 2019, roles: ["Director", "Writer"], gross: 218843, critics: 95, audience: 92, wins: 0, nominations: 1 },
      { title: "Barbie", year: 2023, roles: ["Director", "Writer"], gross: 1447138, critics: 88, audience: 83, wins: 0, nominations: 1 },
    ],
  },
  "Steven Spielberg": {
    isLegend: true,
    roles: ["Director", "Producer", "Executive Producer"],
    reputation: 98,
    hallOfFameSince: 1995,
    lifetimeAchievementSince: 2000,
    baseline: { maxYear: 2004, credits: 22, gross: 7250000, avgQuality: 85, wins: 3, nominations: 7, estimated: true },
    films: [
      { title: "Jaws", year: 1975, roles: ["Director"], gross: 476512, critics: 97, audience: 90, wins: 0, nominations: 0, inBaseline: true },
      { title: "E.T. the Extra-Terrestrial", year: 1982, roles: ["Director", "Producer"], gross: 792910, critics: 99, audience: 72, wins: 0, nominations: 2, inBaseline: true },
      { title: "Jurassic Park", year: 1993, roles: ["Director"], gross: 1034199, critics: 91, audience: 91, wins: 0, nominations: 0, inBaseline: true },
      { title: "Schindler's List", year: 1993, roles: ["Director", "Producer"], gross: 322161, critics: 98, audience: 97, wins: 2, nominations: 2, inBaseline: true },
      { title: "Saving Private Ryan", year: 1998, roles: ["Director", "Producer"], gross: 482349, critics: 94, audience: 95, wins: 1, nominations: 2, inBaseline: true },
      { title: "War of the Worlds", year: 2005, roles: ["Director"], gross: 603873, critics: 75, audience: 42, wins: 0, nominations: 0 },
      { title: "Indiana Jones and the Kingdom of the Crystal Skull", year: 2008, roles: ["Director"], gross: 790653, critics: 77, audience: 53, wins: 0, nominations: 0 },
      { title: "Lincoln", year: 2012, roles: ["Director", "Producer"], gross: 275293, critics: 89, audience: 80, wins: 0, nominations: 2 },
      { title: "Bridge of Spies", year: 2015, roles: ["Director", "Producer"], gross: 165478, critics: 91, audience: 87, wins: 0, nominations: 1 },
      { title: "The Post", year: 2017, roles: ["Director", "Producer"], gross: 179769, critics: 88, audience: 73, wins: 0, nominations: 1 },
      { title: "Ready Player One", year: 2018, roles: ["Director", "Producer"], gross: 607274, critics: 72, audience: 77, wins: 0, nominations: 0 },
      { title: "West Side Story", year: 2021, roles: ["Director", "Producer"], gross: 76016, critics: 91, audience: 93, wins: 0, nominations: 2 },
      { title: "The Fabelmans", year: 2022, roles: ["Director", "Writer", "Producer"], gross: 45643, critics: 92, audience: 83, wins: 0, nominations: 3 },
    ],
  },
  "James Cameron": {
    isLegend: true,
    roles: ["Director", "Writer", "Producer"],
    reputation: 96,
    hallOfFameSince: 2010,
    lifetimeAchievementSince: 2012,
    films: [
      { title: "The Terminator", year: 1984, roles: ["Director", "Writer"], gross: 78371, critics: 100, audience: 89, wins: 0, nominations: 0 },
      { title: "Aliens", year: 1986, roles: ["Director", "Writer"], gross: 131060, critics: 94, audience: 94, wins: 0, nominations: 0 },
      { title: "The Abyss", year: 1989, roles: ["Director", "Writer"], gross: 90000, critics: 89, audience: 83, wins: 0, nominations: 0 },
      { title: "Terminator 2: Judgment Day", year: 1991, roles: ["Director", "Writer", "Producer"], gross: 520881, critics: 91, audience: 95, wins: 0, nominations: 0 },
      { title: "True Lies", year: 1994, roles: ["Director", "Writer", "Producer"], gross: 378882, critics: 70, audience: 76, wins: 0, nominations: 0 },
      { title: "Titanic", year: 1997, roles: ["Director", "Writer", "Producer"], gross: 2264751, critics: 88, audience: 69, wins: 3, nominations: 3 },
      { title: "Avatar", year: 2009, roles: ["Director", "Writer", "Producer"], gross: 2923706, critics: 82, audience: 82, wins: 0, nominations: 3 },
      { title: "Avatar: The Way of Water", year: 2022, roles: ["Director", "Writer", "Producer"], gross: 2320631, critics: 76, audience: 92, wins: 0, nominations: 1 },
    ],
  },
  "Kathleen Kennedy": {
    isLegend: true,
    roles: ["Producer", "Executive Producer"],
    reputation: 92,
    hallOfFameSince: 2015,
    lifetimeAchievementSince: 2018,
    baseline: { maxYear: 2014, credits: 35, gross: 8950000, avgQuality: 80, wins: 0, nominations: 8, estimated: true },
    films: [
      { title: "Star Wars: The Force Awakens", year: 2015, roles: ["Producer"], gross: 2068224, critics: 93, audience: 85, wins: 0, nominations: 0 },
      { title: "Rogue One: A Star Wars Story", year: 2016, roles: ["Producer"], gross: 1056057, critics: 84, audience: 87, wins: 0, nominations: 0, month: 12 },
      { title: "Star Wars: The Last Jedi", year: 2017, roles: ["Producer"], gross: 1332540, critics: 91, audience: 42, wins: 0, nominations: 0 },
      { title: "Solo: A Star Wars Story", year: 2018, roles: ["Producer"], gross: 392924, critics: 69, audience: 63, wins: 0, nominations: 0 },
      { title: "Star Wars: The Rise of Skywalker", year: 2019, roles: ["Producer"], gross: 1074144, critics: 51, audience: 86, wins: 0, nominations: 0 },
    ],
  },
  "Quentin Tarantino": {
    isLegend: true,
    roles: ["Director", "Writer", "Cameo"],
    reputation: 94,
    hallOfFameSince: 2015,
    lifetimeAchievementSince: 2019,
    films: [
      { title: "Reservoir Dogs", year: 1992, roles: ["Director", "Writer", "Actor"], gross: 2913, critics: 90, audience: 94, wins: 0, nominations: 0 },
      { title: "Pulp Fiction", year: 1994, roles: ["Director", "Writer", "Actor"], gross: 213928, critics: 92, audience: 96, wins: 1, nominations: 2 },
      { title: "Jackie Brown", year: 1997, roles: ["Director", "Writer"], gross: 74731, critics: 87, audience: 85, wins: 0, nominations: 0 },
      { title: "Kill Bill: Vol. 1", year: 2003, roles: ["Director", "Writer"], gross: 180906, critics: 85, audience: 81, wins: 0, nominations: 0 },
      { title: "Kill Bill: Vol. 2", year: 2004, roles: ["Director", "Writer"], gross: 154116, critics: 84, audience: 89, wins: 0, nominations: 0 },
      { title: "Inglourious Basterds", year: 2009, roles: ["Director", "Writer"], gross: 321455, critics: 89, audience: 88, wins: 0, nominations: 2 },
      { title: "Django Unchained", year: 2012, roles: ["Director", "Writer", "Cameo"], gross: 426074, critics: 87, audience: 92, wins: 1, nominations: 1 },
      { title: "The Hateful Eight", year: 2015, roles: ["Director", "Writer"], gross: 156480, critics: 74, audience: 76, wins: 0, nominations: 0 },
      { title: "Once Upon a Time in Hollywood", year: 2019, roles: ["Director", "Writer", "Producer"], gross: 377617, critics: 86, audience: 70, wins: 0, nominations: 3 },
    ],
  },
  "Stan Lee": {
    isLegend: true,
    roles: ["Executive Producer", "Cameo"],
    reputation: 95,
    hallOfFameSince: 2008,
    lifetimeAchievementSince: 2012,
    baseline: { maxYear: 2015, credits: 26, gross: 16400000, avgQuality: 74, wins: 0, nominations: 0, estimated: true },
    films: [
      { title: "Captain America: Civil War", year: 2016, roles: ["Executive Producer", "Cameo"], gross: 1155046, critics: 90, audience: 89, wins: 0, nominations: 0 },
      { title: "Black Panther", year: 2018, roles: ["Executive Producer", "Cameo"], gross: 1349926, critics: 96, audience: 79, wins: 0, nominations: 0 },
      { title: "Avengers: Infinity War", year: 2018, roles: ["Executive Producer", "Cameo"], gross: 2052415, critics: 85, audience: 92, wins: 0, nominations: 0 },
      { title: "Avengers: Endgame", year: 2019, roles: ["Executive Producer", "Cameo"], gross: 2799439, critics: 94, audience: 90, wins: 0, nominations: 0 },
    ],
  },
  "Alfred Hitchcock": {
    isLegend: true,
    roles: ["Director", "Producer", "Cameo"],
    reputation: 97,
    hallOfFameSince: 1968,
    lifetimeAchievementSince: 1968,
    baseline: { maxYear: 1976, credits: 53, gross: 1450000, avgQuality: 84, wins: 1, nominations: 5, estimated: true },
    films: [
      { title: "Rear Window", year: 1954, roles: ["Director", "Producer", "Cameo"], gross: 37032, critics: 98, audience: 95, wins: 0, nominations: 1, inBaseline: true },
      { title: "Vertigo", year: 1958, roles: ["Director", "Producer", "Cameo"], gross: 7796, critics: 92, audience: 93, wins: 0, nominations: 0, inBaseline: true },
      { title: "Psycho", year: 1960, roles: ["Director", "Producer", "Cameo"], gross: 50000, critics: 96, audience: 95, wins: 0, nominations: 1, inBaseline: true },
    ],
  },
  "Tom Cruise": {
    isLegend: true,
    roles: ["Actor", "Producer"],
    reputation: 95,
    hallOfFameSince: 2012,
    lifetimeAchievementSince: 2022,
    baseline: { maxYear: 2014, credits: 36, gross: 8450000, avgQuality: 76, wins: 0, nominations: 3, estimated: true },
    films: [
      { title: "Top Gun", year: 1986, roles: ["Actor"], gross: 357288, critics: 58, audience: 83, wins: 0, nominations: 0, inBaseline: true },
      { title: "Jerry Maguire", year: 1996, roles: ["Actor"], gross: 273552, critics: 84, audience: 78, wins: 0, nominations: 1, inBaseline: true },
      { title: "Mission: Impossible - Rogue Nation", year: 2015, roles: ["Actor", "Producer"], gross: 682716, critics: 94, audience: 87, wins: 0, nominations: 0 },
      { title: "Mission: Impossible - Fallout", year: 2018, roles: ["Actor", "Producer"], gross: 791657, critics: 97, audience: 88, wins: 0, nominations: 0 },
      { title: "Top Gun: Maverick", year: 2022, roles: ["Actor", "Producer"], gross: 1495696, critics: 96, audience: 99, wins: 0, nominations: 1 },
      { title: "Mission: Impossible - Dead Reckoning", year: 2023, roles: ["Actor", "Producer"], gross: 567535, critics: 96, audience: 94, wins: 0, nominations: 0 },
    ],
  },
  "Scarlett Johansson": {
    isLegend: true,
    roles: ["Actor", "Producer"],
    reputation: 93,
    hallOfFameSince: 2020,
    lifetimeAchievementSince: 2099,
    baseline: { maxYear: 2015, credits: 28, gross: 6200000, avgQuality: 74, wins: 0, nominations: 0, estimated: true },
    films: [
      { title: "Lost in Translation", year: 2003, roles: ["Actor"], gross: 118685, critics: 95, audience: 85, wins: 0, nominations: 0, inBaseline: true },
      { title: "The Avengers", year: 2012, roles: ["Actor"], gross: 1518815, critics: 91, audience: 91, wins: 0, nominations: 0, inBaseline: true },
      { title: "Captain America: Civil War", year: 2016, roles: ["Actor"], gross: 1155046, critics: 90, audience: 89, wins: 0, nominations: 0 },
      { title: "Avengers: Infinity War", year: 2018, roles: ["Actor"], gross: 2052415, critics: 85, audience: 92, wins: 0, nominations: 0 },
      { title: "Avengers: Endgame", year: 2019, roles: ["Actor"], gross: 2799439, critics: 94, audience: 90, wins: 0, nominations: 0 },
      { title: "Marriage Story", year: 2019, roles: ["Actor"], gross: 2300, critics: 95, audience: 85, wins: 0, nominations: 1 },
      { title: "Jojo Rabbit", year: 2019, roles: ["Actor"], gross: 90335, critics: 80, audience: 94, wins: 0, nominations: 1 },
      { title: "Black Widow", year: 2021, roles: ["Actor", "Producer"], gross: 379751, critics: 79, audience: 91, wins: 0, nominations: 0 },
    ],
  },
  "Meryl Streep": {
    isLegend: true,
    roles: ["Actor"],
    reputation: 98,
    hallOfFameSince: 2004,
    lifetimeAchievementSince: 2012,
    baseline: { maxYear: 2015, credits: 44, gross: 3450000, avgQuality: 81, wins: 3, nominations: 19, estimated: true },
    films: [
      { title: "The Devil Wears Prada", year: 2006, roles: ["Actor"], gross: 326706, critics: 75, audience: 76, wins: 0, nominations: 1, inBaseline: true },
      { title: "The Iron Lady", year: 2011, roles: ["Actor"], gross: 115592, critics: 52, audience: 64, wins: 1, nominations: 1, inBaseline: true },
      { title: "Florence Foster Jenkins", year: 2016, roles: ["Actor"], gross: 56000, critics: 87, audience: 65, wins: 0, nominations: 1 },
      { title: "The Post", year: 2017, roles: ["Actor"], gross: 179769, critics: 88, audience: 73, wins: 0, nominations: 1 },
      { title: "Little Women", year: 2019, roles: ["Actor"], gross: 218843, critics: 95, audience: 92, wins: 0, nominations: 0 },
    ],
  },
  "Aaron Sorkin": {
    isLegend: true,
    roles: ["Writer", "Showrunner", "Producer", "Director"],
    reputation: 91,
    hallOfFameSince: 2099,
    lifetimeAchievementSince: 2099,
    films: [
      { title: "A Few Good Men", year: 1992, roles: ["Writer"], gross: 243240, critics: 84, audience: 89, wins: 0, nominations: 0 },
      { title: "The West Wing (Series)", year: 1999, roles: ["Writer", "Showrunner", "Producer"], gross: 0, critics: 93, audience: 95, wins: 0, nominations: 0, kind: "Series" },
      { title: "The Social Network", year: 2010, roles: ["Writer"], gross: 224920, critics: 96, audience: 87, wins: 1, nominations: 1 },
      { title: "Moneyball", year: 2011, roles: ["Writer"], gross: 110206, critics: 94, audience: 86, wins: 0, nominations: 1 },
      { title: "Steve Jobs", year: 2015, roles: ["Writer"], gross: 34441, critics: 85, audience: 73, wins: 0, nominations: 0 },
      { title: "Molly's Game", year: 2017, roles: ["Director", "Writer"], gross: 59284, critics: 82, audience: 84, wins: 0, nominations: 1 },
      { title: "The Trial of the Chicago 7", year: 2020, roles: ["Director", "Writer"], gross: 1200, critics: 89, audience: 91, wins: 0, nominations: 1 },
    ],
  },
  "Vince Gilligan": {
    isLegend: true,
    roles: ["Showrunner", "Writer", "Producer", "Director"],
    reputation: 94,
    hallOfFameSince: 2014,
    lifetimeAchievementSince: 2099,
    films: [
      { title: "Hancock", year: 2008, roles: ["Writer"], gross: 629443, critics: 42, audience: 59, wins: 0, nominations: 0 },
      { title: "Breaking Bad (Series)", year: 2008, roles: ["Showrunner", "Writer", "Director", "Producer"], gross: 0, critics: 96, audience: 97, wins: 2, nominations: 8, kind: "Series" },
      { title: "Better Call Saul (Series)", year: 2015, roles: ["Showrunner", "Writer", "Director", "Producer"], gross: 0, critics: 98, audience: 96, wins: 0, nominations: 4, kind: "Series" },
    ],
  },
  "Shonda Rhimes": {
    isLegend: true,
    roles: ["Showrunner", "Writer", "Producer"],
    reputation: 92,
    hallOfFameSince: 2017,
    lifetimeAchievementSince: 2099,
    films: [
      { title: "Grey's Anatomy (Series)", year: 2005, roles: ["Showrunner", "Writer", "Producer"], gross: 0, critics: 84, audience: 82, wins: 1, nominations: 4, kind: "Series" },
      { title: "Scandal (Series)", year: 2012, roles: ["Showrunner", "Writer", "Producer"], gross: 0, critics: 93, audience: 81, wins: 1, nominations: 2, kind: "Series" },
      { title: "Bridgerton (Series)", year: 2020, roles: ["Producer"], gross: 0, critics: 87, audience: 79, wins: 0, nominations: 2, kind: "Series" },
    ],
  },
  "Robert Downey Jr.": {
    roles: ["Actor", "Producer"],
    reputation: 96,
    films: [
      { title: "Chaplin", year: 1992, roles: ["Actor"], gross: 9500, critics: 61, audience: 84, wins: 0, nominations: 1 },
      { title: "Iron Man", year: 2008, roles: ["Actor"], gross: 585796, critics: 94, audience: 91, wins: 0, nominations: 0 },
      { title: "Tropic Thunder", year: 2008, roles: ["Actor"], gross: 195702, critics: 82, audience: 71, wins: 0, nominations: 1 },
      { title: "Sherlock Holmes", year: 2009, roles: ["Actor"], gross: 524028, critics: 69, audience: 77, wins: 0, nominations: 0 },
      { title: "The Avengers", year: 2012, roles: ["Actor"], gross: 1518815, critics: 91, audience: 91, wins: 0, nominations: 0 },
      { title: "Iron Man 3", year: 2013, roles: ["Actor"], gross: 1215577, critics: 79, audience: 78, wins: 0, nominations: 0 },
      { title: "The Judge", year: 2014, roles: ["Actor", "Producer"], gross: 84419, critics: 49, audience: 73, wins: 0, nominations: 0 },
      { title: "Avengers: Age of Ultron", year: 2015, roles: ["Actor"], gross: 1405018, critics: 76, audience: 82, wins: 0, nominations: 0 },
      { title: "Captain America: Civil War", year: 2016, roles: ["Actor"], gross: 1155046, critics: 90, audience: 89, wins: 0, nominations: 0 },
      { title: "Avengers: Infinity War", year: 2018, roles: ["Actor"], gross: 2052415, critics: 85, audience: 92, wins: 0, nominations: 0 },
      { title: "Avengers: Endgame", year: 2019, roles: ["Actor"], gross: 2799439, critics: 94, audience: 90, wins: 0, nominations: 0 },
      { title: "Oppenheimer", year: 2023, roles: ["Actor"], gross: 975594, critics: 93, audience: 91, wins: 1, nominations: 1 },
    ],
  },
  "Ben Affleck": {
    roles: ["Actor", "Director", "Writer", "Producer"],
    reputation: 88,
    films: [
      { title: "Good Will Hunting", year: 1997, roles: ["Actor", "Writer"], gross: 225933, critics: 97, audience: 94, wins: 1, nominations: 1 },
      { title: "Gone Baby Gone", year: 2007, roles: ["Director", "Writer"], gross: 34619, critics: 94, audience: 86, wins: 0, nominations: 0 },
      { title: "The Town", year: 2010, roles: ["Actor", "Director", "Writer"], gross: 154026, critics: 92, audience: 85, wins: 0, nominations: 0 },
      { title: "Argo", year: 2012, roles: ["Actor", "Director", "Producer"], gross: 232325, critics: 96, audience: 90, wins: 1, nominations: 1 },
      { title: "Gone Girl", year: 2014, roles: ["Actor"], gross: 369330, critics: 88, audience: 87, wins: 0, nominations: 0 },
      { title: "Batman v Superman: Dawn of Justice", year: 2016, roles: ["Actor"], gross: 874362, critics: 29, audience: 63, wins: 0, nominations: 0 },
      { title: "Air", year: 2023, roles: ["Actor", "Director", "Producer"], gross: 90060, critics: 93, audience: 98, wins: 0, nominations: 0 },
    ],
  },
  "James Gunn": {
    roles: ["Director", "Writer", "Producer"],
    reputation: 89,
    films: [
      { title: "Slither", year: 2006, roles: ["Director", "Writer"], gross: 12834, critics: 87, audience: 64, wins: 0, nominations: 0 },
      { title: "Guardians of the Galaxy", year: 2014, roles: ["Director", "Writer"], gross: 773350, critics: 92, audience: 92, wins: 0, nominations: 0 },
      { title: "Guardians of the Galaxy Vol. 2", year: 2017, roles: ["Director", "Writer"], gross: 863756, critics: 85, audience: 87, wins: 0, nominations: 0 },
      { title: "The Suicide Squad", year: 2021, roles: ["Director", "Writer"], gross: 168717, critics: 90, audience: 82, wins: 0, nominations: 0 },
      { title: "Guardians of the Galaxy Vol. 3", year: 2023, roles: ["Director", "Writer"], gross: 845555, critics: 82, audience: 94, wins: 0, nominations: 0 },
    ],
  },
  "Margot Robbie": {
    roles: ["Actor", "Producer"],
    reputation: 90,
    films: [
      { title: "The Wolf of Wall Street", year: 2013, roles: ["Actor"], gross: 406878, critics: 79, audience: 83, wins: 0, nominations: 0 },
      { title: "Suicide Squad", year: 2016, roles: ["Actor"], gross: 749200, critics: 26, audience: 58, wins: 0, nominations: 0 },
      { title: "I, Tonya", year: 2017, roles: ["Actor", "Producer"], gross: 53939, critics: 90, audience: 88, wins: 0, nominations: 1 },
      { title: "Once Upon a Time in Hollywood", year: 2019, roles: ["Actor"], gross: 377617, critics: 86, audience: 70, wins: 0, nominations: 0 },
      { title: "Bombshell", year: 2019, roles: ["Actor"], gross: 61404, critics: 68, audience: 84, wins: 0, nominations: 1 },
      { title: "Barbie", year: 2023, roles: ["Actor", "Producer"], gross: 1447138, critics: 88, audience: 83, wins: 0, nominations: 1 },
    ],
  },
  "Leonardo DiCaprio": {
    roles: ["Actor", "Producer"],
    reputation: 98,
    films: [
      { title: "Titanic", year: 1997, roles: ["Actor"], gross: 2264751, critics: 88, audience: 69, wins: 0, nominations: 0 },
      { title: "The Aviator", year: 2004, roles: ["Actor", "Producer"], gross: 213719, critics: 86, audience: 79, wins: 0, nominations: 1 },
      { title: "Inception", year: 2010, roles: ["Actor"], gross: 836848, critics: 87, audience: 91, wins: 0, nominations: 0 },
      { title: "The Wolf of Wall Street", year: 2013, roles: ["Actor", "Producer"], gross: 406878, critics: 79, audience: 83, wins: 0, nominations: 2 },
      { title: "The Revenant", year: 2015, roles: ["Actor"], gross: 532950, critics: 78, audience: 84, wins: 1, nominations: 1 },
      { title: "Once Upon a Time in Hollywood", year: 2019, roles: ["Actor"], gross: 377617, critics: 86, audience: 70, wins: 0, nominations: 1 },
      { title: "Killers of the Flower Moon", year: 2023, roles: ["Actor", "Producer"], gross: 158772, critics: 93, audience: 84, wins: 0, nominations: 0 },
    ],
  },
  "Denis Villeneuve": {
    roles: ["Director", "Writer", "Producer"],
    reputation: 94,
    films: [
      { title: "Prisoners", year: 2013, roles: ["Director"], gross: 122126, critics: 81, audience: 87, wins: 0, nominations: 0 },
      { title: "Sicario", year: 2015, roles: ["Director"], gross: 84872, critics: 92, audience: 85, wins: 0, nominations: 0 },
      { title: "Arrival", year: 2016, roles: ["Director"], gross: 203388, critics: 94, audience: 82, wins: 0, nominations: 1, month: 11 },
      { title: "Blade Runner 2049", year: 2017, roles: ["Director"], gross: 267685, critics: 88, audience: 81, wins: 0, nominations: 0 },
      { title: "Dune", year: 2021, roles: ["Director", "Writer", "Producer"], gross: 407573, critics: 83, audience: 90, wins: 0, nominations: 2 },
      { title: "Dune: Part Two", year: 2024, roles: ["Director", "Writer", "Producer"], gross: 714444, critics: 92, audience: 95, wins: 0, nominations: 1 },
    ],
  },
  "Ryan Coogler": {
    roles: ["Director", "Writer", "Producer"],
    reputation: 90,
    films: [
      { title: "Fruitvale Station", year: 2013, roles: ["Director", "Writer"], gross: 17385, critics: 94, audience: 87, wins: 0, nominations: 0 },
      { title: "Creed", year: 2015, roles: ["Director", "Writer"], gross: 173567, critics: 95, audience: 89, wins: 0, nominations: 0 },
      { title: "Black Panther", year: 2018, roles: ["Director", "Writer"], gross: 1349926, critics: 96, audience: 79, wins: 0, nominations: 0 },
      { title: "Black Panther: Wakanda Forever", year: 2022, roles: ["Director", "Writer"], gross: 859208, critics: 84, audience: 94, wins: 0, nominations: 0 },
    ],
  },
  "Emma Stone": {
    roles: ["Actor", "Producer"],
    reputation: 95,
    films: [
      { title: "Easy A", year: 2010, roles: ["Actor"], gross: 75026, critics: 85, audience: 78, wins: 0, nominations: 0 },
      { title: "Birdman", year: 2014, roles: ["Actor"], gross: 103215, critics: 91, audience: 78, wins: 0, nominations: 1 },
      { title: "La La Land", year: 2016, roles: ["Actor"], gross: 471980, critics: 91, audience: 81, wins: 1, nominations: 1, month: 12 },
      { title: "The Favourite", year: 2018, roles: ["Actor"], gross: 95918, critics: 93, audience: 69, wins: 0, nominations: 1 },
      { title: "Poor Things", year: 2023, roles: ["Actor", "Producer"], gross: 117625, critics: 92, audience: 79, wins: 1, nominations: 2 },
    ],
  },
  "Cillian Murphy": {
    roles: ["Actor"],
    reputation: 93,
    films: [
      { title: "28 Days Later", year: 2002, roles: ["Actor"], gross: 84686, critics: 87, audience: 85, wins: 0, nominations: 0 },
      { title: "Batman Begins", year: 2005, roles: ["Actor"], gross: 373661, critics: 85, audience: 94, wins: 0, nominations: 0 },
      { title: "Inception", year: 2010, roles: ["Actor"], gross: 836848, critics: 87, audience: 91, wins: 0, nominations: 0 },
      { title: "Dunkirk", year: 2017, roles: ["Actor"], gross: 527016, critics: 92, audience: 81, wins: 0, nominations: 0 },
      { title: "Oppenheimer", year: 2023, roles: ["Actor"], gross: 975594, critics: 93, audience: 91, wins: 1, nominations: 1 },
    ],
  },
  "Tobey Maguire": {
    roles: ["Actor", "Producer"],
    reputation: 85,
    films: [
      { title: "Babylon", year: 2022, roles: ["Actor", "Producer"], gross: 28551 },
      { title: "Spider-Man: No Way Home", year: 2021, roles: ["Actor"], gross: 1910983 },
      { title: "Pawn Sacrifice", year: 2014, roles: ["Actor", "Producer"], gross: 5579 },
      { title: "The Great Gatsby", year: 2013, roles: ["Actor"], gross: 351040 },
      { title: "Brothers", year: 2009, roles: ["Actor"], gross: 43475 },
      { title: "Spider-Man 3", year: 2007, roles: ["Actor"], gross: 894860 },
      { title: "The Good German", year: 2006, roles: ["Actor"], gross: 5915 },
      { title: "Spider-Man 2", year: 2004, roles: ["Actor"], gross: 795111 },
      { title: "Seabiscuit", year: 2003, roles: ["Actor", "Producer"], gross: 148300 },
      { title: "Spider-Man", year: 2002, roles: ["Actor"], gross: 821706 },
      { title: "Wonder Boys", year: 2000, roles: ["Actor"], gross: 33427 },
      { title: "The Cider House Rules", year: 1999, roles: ["Actor"], gross: 88500 },
      { title: "Ride with the Devil", year: 1999, roles: ["Actor"], gross: 635 },
      { title: "Pleasantville", year: 1998, roles: ["Actor"], gross: 49805 },
      { title: "Deconstructing Harry", year: 1997, roles: ["Actor"], gross: 10687 },
      { title: "The Ice Storm", year: 1997, roles: ["Actor"], gross: 8038 },
    ],
  },
};

export const HISTORICAL_LEGEND_NAMES = Object.entries(HISTORICAL_CAREER_RECORDS)
  .filter(([, rec]) => rec.isLegend)
  .map(([name]) => name);

export function multiRoleSpec(name) {
  return MULTI_ROLE_CATALOG[name] || null;
}

// Compute the maximum historical year allowed for a save.
// Anchored to the simulation start year so future real-world releases are NEVER
// imposed onto an alternate-history playthrough, and fictional mode excludes all history.
export function historicalCutoffYear(s) {
  if (!s || s.timeline === "fictional") return -Infinity;
  // In historical mode, films from s.year onward enter as live scheduled releases,
  // so static historical credits stop strictly before s.year (zero duplicates).
  if (s.timeline === "historical") return (s.year || 2026) - 1;
  return s.year || 2026;
}

// Resolve a person's historical record: curated records win; otherwise expand the
// compact real-world filmography table (talent-credits.js) into the same shape.
const filmographyCache = new Map();
function historicalRecordFor(name) {
  const curated = HISTORICAL_CAREER_RECORDS[name];
  if (curated) return curated;
  if (!Object.hasOwn(TALENT_FILMOGRAPHY, name)) return null;
  if (filmographyCache.has(name)) return filmographyCache.get(name);
  const films = TALENT_FILMOGRAPHY[name].map(([title, year, roles, gross, kind]) => ({
    title,
    year,
    roles: String(roles || "").split("/").filter(Boolean),
    gross: gross || 0,
    ...(kind ? { kind } : {}),
  }));
  const rec = { films, roles: [...new Set(films.flatMap((f) => f.roles))] };
  filmographyCache.set(name, rec);
  return rec;
}

export function historicalEntriesAsOf(name, maxYear, roleFilter = "All") {
  const rec = historicalRecordFor(name);
  if (!rec || !Number.isFinite(maxYear)) return [];
  const entries = [];
  for (const f of rec.films || []) {
    // Exclude late-year releases (e.g. Nov/Dec) when starting mid-year of that same year?
    // Keep year <= maxYear unless explicitly post-summer in the start year (month > 8 && year === maxYear).
    if (f.year > maxYear) continue;
    if (f.year === maxYear && f.month && f.month > 8) continue;
    if (roleFilter !== "All" && !(f.roles || []).includes(roleFilter)) continue;
    entries.push({
      title: f.title,
      year: f.year,
      kind: f.kind || "Film",
      roles: [...(f.roles || [])],
      gross: f.gross || 0,
      critics: f.critics ?? null,
      audience: f.audience ?? null,
      wins: f.wins || 0,
      nominations: f.nominations || 0,
      estimated: Boolean(f.estimated),
      inBaseline: Boolean(f.inBaseline),
      source: "Historical",
    });
  }
  return entries.sort((a, b) => b.year - a.year);
}

export function historicalSummaryAsOf(name, maxYear, roleFilter = "All") {
  const rec = historicalRecordFor(name);
  if (!rec || !Number.isFinite(maxYear)) {
    return {
      credits: 0,
      totalGross: 0,
      avgQuality: 0,
      wins: 0,
      nominations: 0,
      roles: [],
      hallOfFame: false,
      lifetimeAchievement: false,
      estimated: false,
      entries: [],
    };
  }

  const allEntries = historicalEntriesAsOf(name, maxYear, "All");
  const filtered = roleFilter === "All"
    ? allEntries
    : allEntries.filter((e) => e.roles.includes(roleFilter));

  // For prolific legends with a pre-era baseline, add baseline stats only when
  // maxYear >= baseline.maxYear and avoid double-counting showcase films marked inBaseline.
  const b = rec.baseline && maxYear >= rec.baseline.maxYear ? rec.baseline : null;
  const nonBaseline = b ? filtered.filter((e) => !e.inBaseline) : filtered;
  const useBaseline = Boolean(b && (roleFilter === "All" || (rec.roles || []).includes(roleFilter)));

  let credits = nonBaseline.length + (useBaseline ? b.credits : 0);
  let totalGross = nonBaseline.reduce((n, e) => n + (e.gross || 0), 0) + (useBaseline ? b.gross : 0);
  let wins = nonBaseline.reduce((n, e) => n + (e.wins || 0), 0) + (useBaseline ? b.wins : 0);
  let nominations = nonBaseline.reduce((n, e) => n + (e.nominations || 0), 0) + (useBaseline ? b.nominations : 0);

  let qualitySum = nonBaseline.reduce((n, e) => n + (e.critics ?? 75), 0);
  let qualityCount = nonBaseline.length;
  if (useBaseline) {
    qualitySum += (b.avgQuality || 78) * b.credits;
    qualityCount += b.credits;
  }
  const avgQuality = qualityCount ? Math.round(qualitySum / qualityCount) : 0;

  // Historically eligible roles as of maxYear
  const spec = MULTI_ROLE_CATALOG[name];
  const eligibleRoles = spec
    ? spec.roles.filter((r) => r.since <= maxYear).map((r) => r.role)
    : [...new Set((rec.roles || []).filter((r) => {
        if (!allEntries.length) return true;
        return allEntries.some((e) => e.roles.includes(r)) || useBaseline;
      }))];

  return {
    credits,
    totalGross,
    avgQuality,
    wins,
    nominations,
    roles: eligibleRoles.length ? eligibleRoles : (rec.roles || []).slice(0, 1),
    reputation: rec.reputation || 85,
    hallOfFame: Boolean(rec.hallOfFameSince && maxYear >= rec.hallOfFameSince),
    lifetimeAchievement: Boolean(rec.lifetimeAchievementSince && maxYear >= rec.lifetimeAchievementSince),
    estimated: Boolean(useBaseline && b.estimated) || filtered.some((e) => e.estimated),
    entries: filtered,
  };
}
