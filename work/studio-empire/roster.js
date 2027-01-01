// Real-world talent roster. Append-only per role so existing save IDs never shift.
export const normalizeName = (value) =>
  value
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, "");
export const roster = {
  "Writer": [
    "Aaron Sorkin",
    "Charlie Kaufman",
    "Diablo Cody",
    "Tony Kushner",
    "Eric Roth",
    "David Koepp",
    "Phoebe Waller-Bridge",
    "Christopher McQuarrie",
    "Jonathan Nolan",
    "Lisa Joy",
    "Michaela Coel",
    "Issa Rae",
    "Shonda Rhimes",
    "Taylor Sheridan",
    "Mike White",
    "Jesse Armstrong",
    "Vince Gilligan",
    "Peter Gould",
    "Craig Mazin",
    "David Benioff",
    "D. B. Weiss",
    "George R. R. Martin",
    "Neil Druckmann",
    "Noah Baumbach",
    "Tony Gilroy",
    "Lawrence Kasdan",
    "Michael Arndt",
    "Michael Green",
    "Hampton Fancher",
    "Jon Spaihts",
    "Chris Terrio",
    "Drew Goddard",
    "Gillian Flynn",
    "Graham Moore",
    "Graham Yost",
    "Damon Lindelof",
    "Cord Jefferson",
    "Justine Triet",
    "Arthur Harari",
    "Josh Singer",
    "Nicole Holofcener",
    "Liz Hannah",
    "Vanessa Taylor",
    "Lucy Alibar",
    "Lena Waithe",
    "Lena Dunham",
    "Quinta Brunson",
    "Amy Sherman-Palladino",
    "Christopher Markus",
    "Stephen McFeely",
    "Christina Hodson",
    "Jane Goldman",
    "Katie Silberman",
    "Alison Schroeder",
    "Jared Bush",
    "Phil Lord",
    "Christopher Miller",
    "Kemp Powers",
    "Jennifer Kaytin Robinson",
    "Jac Schaeffer",
    "Megan McDonnell",
    "Dave Callaham",
    "Kumail Nanjiani",
    "Emily V. Gordon",
    "Andrew Kevin Walker",
    "Dan Harmon",
    "Alex Hirsch",
    "Michael Schur",
    "Steven Moffat",
    "Russell T Davies",
    "Steven Knight",
    "Peter Morgan",
    "Jed Mercurio",
    "Sally Wainwright",
    "Zach Baylin",
    "Chris Sanders",
    "Chris Morgan",
    "Derek Kolstad",
    "Rhett Reese",
    "Paul Wernick",
    "Ryan Condal",
    "Matt Duffer",
    "Ross Duffer",
    "Jin Han-sae",
    "Han Jin-won",
    "Hwang Dong-hyuk",
    "Kanika Dhillon",
    "Juhi Chaturvedi",
    "Zoya Akhtar",
    "Reema Kagti",
    "Vijayendra Prasad",
    "Basharat Peer",
    "Céline Sciamma",
    "Tony McNamara",
    "Drew Pearce",
    "David Hemingson",
    "Monica Beletsky",
    "David Kajganich",
    "Sally Rooney",
    "Nic Pizzolatto",
    "Dan Fogelman",
    "Dustin Lance Black",
    "Simon Beaufoy",
    "Richard Curtis",
    "Frank Darabont",
    "Seth Grahame-Smith",
    "John August",
    "Craig Kyle",
    "Christopher Yost",
    "John Logan",
    "Michael Waldron",
    "Eric Heisserer",
    "Meg LeFauve",
    "Peter Straughan",
    "Luc Besson",
    "Brian Helgeland",
    "Akiva Goldsman",
    "David Mamet",
    "Sylvester Stallone",
    "Robert Mark Kamen",
    "Ted Elliott",
    "Terry Rossio",
    "David S. Goyer",
    "Simon Kinberg",
    "Ehren Kruger",
    "Nicholas Stoller",
    "Steven Zaillian",
    "David Twohy",
    "Ed Solomon",
    "Adam Sandler",
    "Peter Tolan",
    "Paul Haggis",
    "Fran Walsh",
    "James Vanderbilt",
    "Zak Penn",
    "Steve Oedekerk",
    "Seth Rogen",
    "William Nicholson",
    "John Hamburg",
    "Tim Herlihy",
    "Billy Ray",
    "Allan Loeb",
    "Aline Brosh McKenna",
    "Andrew Stanton",
    "Steve Kloves",
    "Philippa Boyens",
    "Alex Kurtzman",
    "Jeff Nathanson",
    "Stuart Beattie",
    "Glenn Berger",
    "Jonathan Aibel",
    "Mark Bomback",
    "Judd Apatow",
    "Kurt Wimmer",
    "Scott Frank",
    "Evan Goldberg",
    "David N. Weiss",
    "Scott Rosenberg",
    "John Sayles",
    "Wesley Strick",
    "Lowell Ganz",
    "Andrew Niccol",
    "Steven E. de Souza",
    "Marlon Wayans",
    "Sean Anders",
    "John Morris",
    "Christopher Hampton",
    "Pat Proft",
    "Kevin Williamson",
    "Jez Butterworth",
    "Simon Pegg",
    "William Broyles Jr.",
    "Charles Leavitt",
    "David Hayter",
    "James Schamus",
    "George Nolfi",
    "Phil Hay",
    "Matt Manfredi",
    "Leslie Bohem",
    "J. David Stem",
    "Kenneth Lonergan",
    "Steve Koren",
    "Scot Armstrong",
    "Babaloo Mandel",
    "Timothy Harris",
    "Ronald Bass",
    "Leslie Dixon",
    "Richard Price",
    "Allison Burnett",
    "Alan B. McElroy",
    "Marc Lawrence",
    "Lewis Colick",
    "Susannah Grant",
    "Scott Alexander",
    "Larry Karaszewski",
    "Joe Eszterhas",
    "Leigh Whannell",
    "Robert Wade",
    "Neal Purvis",
    "Rick Jaffa",
    "Amanda Silver",
    "David Lindsay-Abaire",
    "John D. Brancato",
    "Michael Ferris",
    "Craig Pearce",
    "Miles Millar",
    "Alfred Gough",
    "Hossein Amini",
    "Michael Petroni",
    "Randall Wallace",
    "Thomas Lennon",
    "Cormac Wibberley",
    "Marianne Wibberley",
    "Roger Avary",
    "James V. Hart",
    "Melissa Rosenberg",
    "Ben Garant",
    "John Gatins",
    "Karey Kirkpatrick",
    "William Monahan",
    "Richard Wenk",
    "Spike Jonze",
    "Steve Conrad",
    "John Milius",
    "Gary Ross",
    "Nancy Meyers",
    "David Levien",
    "Fred Wolf",
    "Herschel Weingrod",
    "Mark Rosenthal",
    "Cinco Paul",
    "Jon Vitti",
    "Peter Steinfeld",
    "David Webb Peoples",
    "Edward Burns",
    "Paul Attanasio",
    "Larry Ferguson",
    "Michael McCullers",
    "Keenen Ivory Wayans",
    "Adam Brooks",
    "Jeremy Leven",
    "Joel Cohen",
    "Alec Sokolow",
    "Tom Schulman",
    "Sheldon Lettich",
    "Eli Roth",
    "Rob Zombie",
    "James DeMonaco",
    "Danny McBride",
    "Brian Taylor",
    "Mark Neveldine",
    "Mike Rich",
    "Michael G. Wilson",
    "Christopher B. Landon",
    "Karen McCullah Lutz",
    "Jason Friedberg",
    "Aaron Seltzer",
    "Nia Vardalos",
    "James Gray",
    "Scott Neustadter",
    "Michael H. Weber",
    "Mike Leigh",
    "Patrick Melton",
    "Marcus Dunstan",
    "Mark Duplass",
    "Michael Dougherty",
    "Dan Harris",
    "Andrew Adamson",
    "Etan Cohen",
    "Erich Hoeber",
    "Jon Hoeber",
    "Shane Black",
    "Linda Woolverton",
    "Matthew Michael Carnahan",
    "Boaz Yakin",
    "John Collee",
    "Jeffrey Price",
    "Peter S. Seaman",
    "Justin Theroux",
    "John Lee Hancock",
    "Matthew Vaughn",
    "Laeta Kalogridis",
    "Skip Woods",
    "David Leslie Johnson",
    "David Self",
    "J.J. Abrams",
    "Dick Clement",
    "Ian La Frenais",
    "Jonathan Hensleigh",
    "Adam Cooper",
    "Bill Collage",
    "Scott Z. Burns",
    "Tom J. Astle",
    "Matt Ember",
    "Ron Shelton",
    "Joe Stillman",
    "David Ronn",
    "Chris Henchy",
    "Walon Green",
    "Julian Fellowes",
    "Samy Burch",
    "Moritz Binder",
    "Jay Cocks",
    "Winnie Holzman",
    "Dana Fox",
    "Mark L. Smith",
    "Justin Kuritzkes",
    "Dave Holstein",
    "Zeb Wells",
    "Eric Pearson",
    "Joanna Calo",
    "Josh Friedman",
    "Jeff Kaplan",
    "Ian Springer",
    "Peter Cameron",
    "Charise Castro Smith",
    "Matthew Fogel",
    "Ken Daurio",
    "Will Tracy",
    "Seth Reiss",
    "Christopher Storer",
    "Beau Willimon",
    "Jack Thorne",
    "Jeremy O. Harris",
    "A. M. Homes",
    "Annie Baker",
    "Eskil Vogt",
    "Efthimis Filippou",
    "Krysty Wilson-Cairns",
    "Rebecca Lenkiewicz",
    "William Goldman",
    "Robert Towne",
    "Ernest Lehman",
    "Paddy Chayefsky",
    "Ben Hecht",
    "Charles Brackett",
    "I. A. L. Diamond",
    "Herman J. Mankiewicz",
    "Ring Lardner Jr.",
    "Dalton Trumbo",
    "Carl Foreman",
    "Budd Schulberg",
    "Gore Vidal",
    "Truman Capote",
    "Tennessee Williams",
    "Arthur Miller",
    "Lillian Hellman",
    "Robert Riskin",
    "Frances Goodrich",
    "Albert Hackett",
    "Ruth Gordon",
    "Garson Kanin",
    "Julius J. Epstein",
    "Philip G. Epstein",
    "Howard Koch",
    "Charles MacArthur",
    "Leigh Brackett",
    "William Faulkner",
    "Dudley Nichols",
    "Nunnally Johnson",
    "John Steinbeck",
    "Horton Foote",
    "Calder Willingham",
    "Stirling Silliphant",
    "Abby Mann",
    "William Rose",
    "Alvin Sargent",
    "Bo Goldman",
    "Robert Benton",
    "Waldo Salt",
    "Jay Presson Allen",
    "Buck Henry",
    "Terry Southern",
    "Larry McMurtry",
    "Diana Ossana",
    "Cormac McCarthy",
    "Ruth Prawer Jhabvala",
    "Harold Pinter",
    "Tom Stoppard",
    "David Hare",
    "Hanif Kureishi",
    "Alan Bennett",
    "Ronald Harwood",
    "Lee Hall",
    "Peter Shaffer",
    "John Osborne",
    "Dennis Potter",
    "Lynda La Plante",
    "Andrew Davies",
    "Abi Morgan",
    "Alice Birch",
    "Nick Hornby",
    "David Nicholls",
    "Joe Cornish",
    "Tarell Alvin McCraney",
    "John Ridley",
    "Kurt Sutter",
    "David Simon",
    "George Pelecanos",
    "Dennis Lehane",
    "Elmore Leonard",
    "Donald E. Westlake",
    "Melissa Mathison",
    "Gloria Katz",
    "Willard Huyck",
    "Philip Kaufman",
    "Frederic Raphael",
    "Diane Johnson",
    "James Agee",
    "Moira Buffini",
    "Paul Abbott",
    "Jimmy McGovern",
    "Samson Raphaelson",
    "Sidney Buchman",
    "Donald Ogden Stewart",
    "Norman Krasna"
  ],
  "Director": [
    "Christopher Nolan",
    "Steven Spielberg",
    "Martin Scorsese",
    "Greta Gerwig",
    "Denis Villeneuve",
    "James Cameron",
    "Ryan Coogler",
    "Quentin Tarantino",
    "Jordan Peele",
    "Sofia Coppola",
    "Bong Joon Ho",
    "Ava DuVernay",
    "Chloé Zhao",
    "Patty Jenkins",
    "David Fincher",
    "Guillermo del Toro",
    "Wes Anderson",
    "Ridley Scott",
    "Peter Jackson",
    "George Lucas",
    "Taika Waititi",
    "Edgar Wright",
    "Sam Mendes",
    "Spike Lee",
    "Baz Luhrmann",
    "Lulu Wang",
    "Jon M. Chu",
    "Celine Song",
    "Sean Baker",
    "Yorgos Lanthimos",
    "Coralie Fargeat",
    "Jacques Audiard",
    "Brady Corbet",
    "Emma Seligman",
    "Robert Eggers",
    "Ari Aster",
    "Nia DaCosta",
    "Joseph Kosinski",
    "Matt Reeves",
    "James Gunn",
    "Anthony Russo",
    "Joe Russo",
    "Daniel Kwan",
    "Daniel Scheinert",
    "Justin Lin",
    "Destin Daniel Cretton",
    "Hayao Miyazaki",
    "Makoto Shinkai",
    "S. S. Rajamouli",
    "Karan Johar",
    "Mira Nair",
    "Park Chan-wook",
    "Hirokazu Kore-eda",
    "Alfonso Cuarón",
    "Pedro Almodóvar",
    "Alejandro González Iñárritu",
    "Paul Thomas Anderson",
    "Barry Jenkins",
    "Damien Chazelle",
    "Lynne Ramsay",
    "Kathryn Bigelow",
    "Jane Campion",
    "Emerald Fennell",
    "Olivia Wilde",
    "Lana Wachowski",
    "Lilly Wachowski",
    "Gina Prince-Bythewood",
    "Jennifer Lee",
    "Domee Shi",
    "Pete Docter",
    "Sarah Polley",
    "George Miller",
    "James Wan",
    "Justin Kurzel",
    "Gareth Edwards",
    "Trey Edward Shults",
    "Josh Safdie",
    "Benny Safdie",
    "Kogonada",
    "Maggie Gyllenhaal",
    "Bradley Cooper",
    "Nora Fingscheidt",
    "Marielle Heller",
    "Shawn Levy",
    "Antoine Fuqua",
    "Malcolm D. Lee",
    "Michael Bay",
    "Todd Phillips",
    "Zack Snyder",
    "Andy Muschietti",
    "F. Gary Gray",
    "Lee Isaac Chung",
    "Rian Johnson",
    "Jon Watts",
    "Alex Garland",
    "Jon Favreau",
    "Woody Allen",
    "Clint Eastwood",
    "Robert Rodriguez",
    "Steven Soderbergh",
    "Renny Harlin",
    "Tim Burton",
    "Oliver Stone",
    "Robert Zemeckis",
    "Ron Howard",
    "Barry Levinson",
    "Brian De Palma",
    "Peter Farrelly",
    "Joel Coen",
    "Francis Ford Coppola",
    "Kevin Smith",
    "Sam Raimi",
    "Chris Columbus",
    "Bobby Farrelly",
    "Richard Linklater",
    "John McTiernan",
    "Paul W.S. Anderson",
    "John Carpenter",
    "Stephen Frears",
    "Rob Cohen",
    "M. Night Shyamalan",
    "Phillip Noyce",
    "Dennis Dugan",
    "Lasse Hallström",
    "Tyler Perry",
    "Marc Forster",
    "Martin Campbell",
    "Roland Emmerich",
    "Ang Lee",
    "James Mangold",
    "Paul Weitz",
    "Simon West",
    "Jay Roach",
    "Adam Shankman",
    "David O. Russell",
    "Donald Petrie",
    "Stephen Herek",
    "Neil Jordan",
    "Danny Boyle",
    "David Gordon Green",
    "Gus Van Sant",
    "Ethan Coen",
    "Gore Verbinski",
    "Barry Sonnenfeld",
    "Mike Newell",
    "Tom Shadyac",
    "Doug Liman",
    "Jon Turteltaub",
    "Kenneth Branagh",
    "Edward Zwick",
    "Paul Greengrass",
    "Guy Ritchie",
    "John Woo",
    "Tim Story",
    "Roger Donaldson",
    "Frank Coraci",
    "Frank Oz",
    "Peter Segal",
    "Terry Gilliam",
    "Joe Dante",
    "David Cronenberg",
    "James Ivory",
    "Chris Weitz",
    "Peter Berg",
    "McG",
    "David Ayer",
    "Joe Wright",
    "Rob Minkoff",
    "Louis Leterrier",
    "Darren Aronofsky",
    "Robert Schwentke",
    "Raja Gosnell",
    "Michael Mann",
    "Adam McKay",
    "Chuck Russell",
    "Peter Hyams",
    "Tom Tykwer",
    "Zhang Yimou",
    "Mark Waters",
    "Stephen Hopkins",
    "Robert Luketic",
    "Andy Tennant",
    "Cameron Crowe",
    "Taylor Hackford",
    "Brian Robbins",
    "Brian Levant",
    "Jaume Collet-Serra",
    "Andy Fickman",
    "Gary Fleder",
    "John Landis",
    "Richard LaGravenese",
    "David Zucker",
    "Catherine Hardwicke",
    "Alexander Payne",
    "Michael Winterbottom",
    "Atom Egoyan",
    "Mel Brooks",
    "Michael Moore",
    "Paul Schrader",
    "Karyn Kusama",
    "Denise Di Novi",
    "Patricia Riggen",
    "Justin Baldoni",
    "Gina Gammell",
    "Kelly Reichardt",
    "Shaka King",
    "Ryan Fleck",
    "Anna Boden",
    "Sian Heder",
    "Olivia Newman",
    "Charlotte Wells",
    "Lila Neugebauer",
    "David Lowery",
    "Kelly Fremon Craig",
    "David Leitch",
    "Leigh Janiak",
    "Cathy Yan",
    "Kantemir Balagov",
    "Mati Diop",
    "Alice Rohrwacher",
    "Mia Hansen-Løve",
    "Julia Ducournau",
    "Audrey Diwan",
    "Claire Denis",
    "Agnieszka Holland",
    "Agnieszka Smoczyńska",
    "Gurinder Chadha",
    "Deepa Mehta",
    "Payal Kapadia",
    "Meghna Gulzar",
    "Sanjay Leela Bhansali",
    "Anurag Kashyap",
    "Atlee",
    "Lokesh Kanagaraj",
    "Mani Ratnam",
    "Rajkumar Hirani",
    "Nitesh Tiwari",
    "Farah Khan",
    "Kiran Rao",
    "Anubhav Sinha",
    "Siddharth Anand",
    "Prashanth Neel",
    "Nelson Dilipkumar",
    "Sukumar",
    "Vetrimaaran",
    "Gautham Vasudev Menon",
    "Nadine Labaki",
    "Jafar Panahi",
    "Asghar Farhadi",
    "Mohammad Rasoulof",
    "Nuri Bilge Ceylan",
    "Nadine Khan",
    "Haifaa al-Mansour",
    "Ryusuke Hamaguchi",
    "Naoko Yamada",
    "Mamoru Hosoda",
    "Hideaki Anno",
    "Takashi Yamazaki",
    "Takashi Miike",
    "Kiyoshi Kurosawa",
    "Takeshi Kitano",
    "Wong Kar-wai",
    "Johnnie To",
    "Jia Zhangke",
    "Chen Kaige",
    "Stephen Chow",
    "Tsui Hark",
    "Dante Lam",
    "Frant Gwo",
    "Derek Tsang",
    "Peter Chan",
    "Yeon Sang-ho",
    "Lee Chang-dong",
    "Kim Jee-woon",
    "Na Hong-jin",
    "Hong Sang-soo",
    "Yim Soon-rye",
    "Kim Bora",
    "Lee Kyoung-mi",
    "Hiro Murai",
    "Aneesh Chaganty",
    "Adele Lim",
    "Lana Wilson",
    "Bao Nguyen",
    "Nahnatchka Khan",
    "Jennifer Yuh Nelson",
    "Enrico Casarosa",
    "Lee Unkrich",
    "Chris Buck",
    "Don Hall",
    "Rich Moore",
    "Byron Howard",
    "Ron Clements",
    "John Musker",
    "Dean DeBlois",
    "Peter Ramsey",
    "Bob Persichetti",
    "Rodney Rothman",
    "Joaquim Dos Santos",
    "Justin K. Thompson",
    "Chris Williams",
    "Travis Knight",
    "Henry Selick",
    "Chris Butler",
    "Brian Fee",
    "Adrian Molina",
    "Peter Sohn",
    "Dan Scanlon",
    "Mark Andrews",
    "Brenda Chapman",
    "Minkyu Lee",
    "Tomm Moore",
    "Nora Twomey",
    "Garth Jennings",
    "Chris Renaud",
    "Pierre Coffin",
    "Mike Mitchell",
    "Walt Dohrn",
    "Jennifer Kent",
    "Julia Hart",
    "Jan de Bont",
    "John Crowley",
    "John Carney",
    "Lenny Abrahamson",
    "Martin McDonagh",
    "John Michael McDonagh",
    "Richie Smyth",
    "David Mackenzie",
    "Paul King",
    "Wes Ball",
    "Gareth Evans",
    "Dan Trachtenberg",
    "Dan Gilroy",
    "Michael Gracey",
    "Paul Feig",
    "Mike Flanagan",
    "Adam Wingard",
    "Scott Derrickson",
    "Ben Wheatley",
    "Nicolas Winding Refn",
    "Thomas Vinterberg",
    "Susanne Bier",
    "Lars von Trier",
    "Joachim Trier",
    "Ruben Östlund",
    "Aki Kaurismäki",
    "Paolo Sorrentino",
    "Luca Guadagnino",
    "Matteo Garrone",
    "Gabriele Muccino",
    "Giuseppe Tornatore",
    "Roberto Benigni",
    "Wim Wenders",
    "Werner Herzog",
    "Florian Henckel von Donnersmarck",
    "Edward Berger",
    "Tom McCarthy",
    "David Yates",
    "Marc Webb",
    "Ryan Murphy",
    "S. J. Clarkson",
    "Victoria Mahoney",
    "Kasi Lemmons",
    "Regina King",
    "Melina Matsoukas",
    "Niki Caro",
    "Reed Morano",
    "Chinonye Chukwu",
    "Dee Rees",
    "Tina Gordon",
    "Liesl Tommy",
    "Radha Blank",
    "Wanuri Kahiu",
    "Blitz Bazawule",
    "Kemi Adetiba",
    "Kunle Afolayan",
    "Andrew Dosunmu",
    "Akin Omotoso",
    "Akinola Davies Jr.",
    "Moussa Sène Absa",
    "Abderrahmane Sissako",
    "Mahamat-Saleh Haroun",
    "Alain Gomis",
    "Kleber Mendonça Filho",
    "Walter Salles",
    "Fernando Meirelles",
    "José Padilha",
    "Karim Aïnouz",
    "Lucrecia Martel",
    "Pablo Larraín",
    "Sebastián Lelio",
    "Juan José Campanella",
    "Juan Antonio Bayona",
    "Jaume Balagueró",
    "Álex de la Iglesia",
    "Alejandro Amenábar",
    "Michel Gondry",
    "Jean-Pierre Jeunet",
    "François Ozon",
    "Luc Jacquet",
    "RaMell Ross",
    "Osgood Perkins",
    "Zach Cregger",
    "Danny Philippou",
    "Michael Philippou",
    "Fede Álvarez",
    "Josh Cooley",
    "Kelsey Mann",
    "Jake Schreier",
    "Matt Shakman",
    "Julius Onah",
    "Jonathan Glazer",
    "Sean Durkin",
    "Michael Sarnoski",
    "Jane Schoenbrun",
    "Rose Glass",
    "Halina Reijn",
    "Mona Fastvold",
    "Craig Gillespie",
    "Ray Mendoza",
    "Jared Hess",
    "Aaron Horvath",
    "Michael Jelenic",
    "Pierre Perifel",
    "Joel Crawford",
    "Brad Bird",
    "Panos Cosmatos",
    "Ti West",
    "Brandon Cronenberg",
    "Molly Manning Walker",
    "Cooper Raiff",
    "Kristoffer Borgli",
    "Lukas Dhont",
    "Ladj Ly",
    "Gints Zilbalodis",
    "A. V. Rockwell",
    "Nikyatu Jusu",
    "Juel Taylor",
    "Boots Riley",
    "Nida Manzoor",
    "Alfred Hitchcock",
    "Stanley Kubrick",
    "Billy Wilder",
    "Akira Kurosawa",
    "Federico Fellini",
    "Ingmar Bergman",
    "Orson Welles",
    "David Lean",
    "Howard Hawks",
    "John Ford",
    "Frank Capra",
    "William Wyler",
    "Ernst Lubitsch",
    "Cecil B. DeMille",
    "Fritz Lang",
    "F. W. Murnau",
    "Jean Renoir",
    "Vittorio De Sica",
    "Roberto Rossellini",
    "Michelangelo Antonioni",
    "Luchino Visconti",
    "Bernardo Bertolucci",
    "Luis Buñuel",
    "Yasujirō Ozu",
    "Kenji Mizoguchi",
    "Andrei Tarkovsky",
    "Satyajit Ray",
    "Abbas Kiarostami",
    "Krzysztof Kieślowski",
    "Andrzej Wajda",
    "Roman Polanski",
    "Miloš Forman",
    "Michael Powell",
    "Carol Reed",
    "Michael Curtiz",
    "Raoul Walsh",
    "George Stevens",
    "Elia Kazan",
    "Nicholas Ray",
    "Douglas Sirk",
    "Vincente Minnelli",
    "Stanley Donen",
    "George Cukor",
    "Joseph L. Mankiewicz",
    "Preston Sturges",
    "Blake Edwards",
    "John Huston",
    "Otto Preminger",
    "Sam Peckinpah",
    "Sergio Leone",
    "Terence Young",
    "James Whale",
    "Roger Corman",
    "Mario Bava",
    "Dario Argento",
    "George A. Romero",
    "Wes Craven",
    "Tobe Hooper",
    "William Friedkin",
    "Peter Bogdanovich",
    "Hal Ashby",
    "Terrence Malick",
    "Michael Cimino",
    "Alan Parker",
    "Alan J. Pakula",
    "Sydney Pollack",
    "Arthur Penn",
    "Mike Nichols",
    "Norman Jewison",
    "Robert Altman",
    "Robert Wise",
    "John Frankenheimer",
    "Ken Russell",
    "Nicolas Roeg",
    "Tony Scott",
    "Adrian Lyne",
    "Richard Attenborough",
    "Shekhar Kapur",
    "Yash Chopra",
    "Vishal Bhardwaj",
    "Shoojit Sircar",
    "S. Shankar",
    "Isao Takahata",
    "Satoshi Kon",
    "Mamoru Oshii",
    "Masaaki Yuasa",
    "Don Bluth",
    "John Lasseter",
    "Kinji Fukasaku"
  ],
  "Actor": [
    [
      "Leonardo DiCaprio",
      "Actor"
    ],
    [
      "Zendaya",
      "Actress"
    ],
    [
      "Tom Cruise",
      "Actor"
    ],
    [
      "Viola Davis",
      "Actress"
    ],
    [
      "Denzel Washington",
      "Actor"
    ],
    [
      "Meryl Streep",
      "Actress"
    ],
    [
      "Tom Hanks",
      "Actor"
    ],
    [
      "Margot Robbie",
      "Actress"
    ],
    [
      "Robert Downey Jr.",
      "Actor"
    ],
    [
      "Scarlett Johansson",
      "Actress"
    ],
    [
      "Florence Pugh",
      "Actress"
    ],
    [
      "Timothée Chalamet",
      "Actor"
    ],
    [
      "Saoirse Ronan",
      "Actress"
    ],
    [
      "Ryan Gosling",
      "Actor"
    ],
    [
      "Michael B. Jordan",
      "Actor"
    ],
    [
      "Emma Stone",
      "Actress"
    ],
    [
      "Cillian Murphy",
      "Actor"
    ],
    [
      "Pedro Pascal",
      "Actor"
    ],
    [
      "Sydney Sweeney",
      "Actress"
    ],
    [
      "Glen Powell",
      "Actor"
    ],
    [
      "Jenna Ortega",
      "Actress"
    ],
    [
      "Austin Butler",
      "Actor"
    ],
    [
      "Anya Taylor-Joy",
      "Actress"
    ],
    [
      "Paul Mescal",
      "Actor"
    ],
    [
      "Ayo Edebiri",
      "Actress"
    ],
    [
      "Mikey Madison",
      "Actress"
    ],
    [
      "Colman Domingo",
      "Actor"
    ],
    [
      "Ariana Grande",
      "Actress"
    ],
    [
      "Cynthia Erivo",
      "Actress"
    ],
    [
      "Javier Bardem",
      "Actor"
    ],
    [
      "Ke Huy Quan",
      "Actor"
    ],
    [
      "Michelle Yeoh",
      "Actress"
    ],
    [
      "Lupita Nyong’o",
      "Actress"
    ],
    [
      "Dev Patel",
      "Actor"
    ],
    [
      "Andrew Garfield",
      "Actor"
    ],
    [
      "Oscar Isaac",
      "Actor"
    ],
    [
      "Tom Holland",
      "Actor"
    ],
    [
      "Hailee Steinfeld",
      "Actress"
    ],
    [
      "Chris Evans",
      "Actor"
    ],
    [
      "Chris Hemsworth",
      "Actor"
    ],
    [
      "Chris Pratt",
      "Actor"
    ],
    [
      "Mark Ruffalo",
      "Actor"
    ],
    [
      "Jeremy Renner",
      "Actor"
    ],
    [
      "Samuel L. Jackson",
      "Actor"
    ],
    [
      "Elizabeth Olsen",
      "Actress"
    ],
    [
      "Brie Larson",
      "Actress"
    ],
    [
      "Anthony Mackie",
      "Actor"
    ],
    [
      "Sebastian Stan",
      "Actor"
    ],
    [
      "Dwayne Johnson",
      "Actor"
    ],
    [
      "Ryan Reynolds",
      "Actor"
    ],
    [
      "Hugh Jackman",
      "Actor"
    ],
    [
      "Shah Rukh Khan",
      "Actor"
    ],
    [
      "Deepika Padukone",
      "Actress"
    ],
    [
      "Alia Bhatt",
      "Actress"
    ],
    [
      "Aamir Khan",
      "Actor"
    ],
    [
      "Salman Khan",
      "Actor"
    ],
    [
      "Amitabh Bachchan",
      "Actor"
    ],
    [
      "Ranbir Kapoor",
      "Actor"
    ],
    [
      "Kareena Kapoor Khan",
      "Actress"
    ],
    [
      "Hrithik Roshan",
      "Actor"
    ],
    [
      "Prabhas",
      "Actor"
    ],
    [
      "Ram Charan",
      "Actor"
    ],
    [
      "N. T. Rama Rao Jr.",
      "Actor"
    ],
    [
      "Rajinikanth",
      "Actor"
    ],
    [
      "Allu Arjun",
      "Actor"
    ],
    [
      "Mammootty",
      "Actor"
    ],
    [
      "Mohanlal",
      "Actor"
    ],
    [
      "Vijay Sethupathi",
      "Actor"
    ],
    [
      "Kamal Haasan",
      "Actor"
    ],
    [
      "Dhanush",
      "Actor"
    ],
    [
      "Diljit Dosanjh",
      "Actor"
    ],
    [
      "Priyanka Chopra Jonas",
      "Actress"
    ],
    [
      "Song Kang-ho",
      "Actor"
    ],
    [
      "Lee Jung-jae",
      "Actor"
    ],
    [
      "Gong Yoo",
      "Actor"
    ],
    [
      "Bae Doona",
      "Actress"
    ],
    [
      "Park Seo-joon",
      "Actor"
    ],
    [
      "Steven Yeun",
      "Actor"
    ],
    [
      "Ma Dong-seok",
      "Actor"
    ],
    [
      "Tony Leung Chiu-wai",
      "Actor"
    ],
    [
      "Gong Li",
      "Actress"
    ],
    [
      "Zhang Ziyi",
      "Actress"
    ],
    [
      "Andy Lau",
      "Actor"
    ],
    [
      "Donnie Yen",
      "Actor"
    ],
    [
      "Jackie Chan",
      "Actor"
    ],
    [
      "Jet Li",
      "Actor"
    ],
    [
      "Ken Watanabe",
      "Actor"
    ],
    [
      "Hiroyuki Sanada",
      "Actor"
    ],
    [
      "Rinko Kikuchi",
      "Actress"
    ],
    [
      "Adria Arjona",
      "Actress"
    ],
    [
      "Diego Luna",
      "Actor"
    ],
    [
      "Gael García Bernal",
      "Actor"
    ],
    [
      "Fernanda Torres",
      "Actress"
    ],
    [
      "Wagner Moura",
      "Actor"
    ],
    [
      "Léa Seydoux",
      "Actress"
    ],
    [
      "Marion Cotillard",
      "Actress"
    ],
    [
      "Isabelle Huppert",
      "Actress"
    ],
    [
      "Omar Sy",
      "Actor"
    ],
    [
      "Daniel Kaluuya",
      "Actor"
    ],
    [
      "Pamela Anderson",
      "Actress"
    ],
    [
      "Jacob Elordi",
      "Actor"
    ],
    [
      "Cailee Spaeny",
      "Actress"
    ],
    [
      "David Corenswet",
      "Actor"
    ],
    [
      "Rachel Brosnahan",
      "Actress"
    ],
    [
      "Josh O’Connor",
      "Actor"
    ],
    [
      "Daisy Edgar-Jones",
      "Actress"
    ],
    [
      "Teyana Taylor",
      "Actress"
    ],
    [
      "Chase Infiniti",
      "Actress"
    ],
    [
      "Renate Reinsve",
      "Actress"
    ],
    [
      "Elle Fanning",
      "Actress"
    ],
    [
      "Damson Idris",
      "Actor"
    ],
    [
      "Cooper Hoffman",
      "Actor"
    ],
    [
      "Demi Moore",
      "Actress"
    ],
    [
      "Hunter Schafer",
      "Actress"
    ],
    [
      "Margaret Qualley",
      "Actress"
    ],
    [
      "Lily Gladstone",
      "Actress"
    ],
    [
      "Greta Lee",
      "Actress"
    ],
    [
      "Teo Yoo",
      "Actor"
    ],
    [
      "Jeremy Allen White",
      "Actor"
    ],
    [
      "Walton Goggins",
      "Actor"
    ],
    [
      "Jodie Comer",
      "Actress"
    ],
    [
      "Ariana Greenblatt",
      "Actress"
    ],
    [
      "David Jonsson",
      "Actor"
    ],
    [
      "Lily-Rose Depp",
      "Actress"
    ],
    [
      "Keke Palmer",
      "Actress"
    ],
    [
      "Aubrey Plaza",
      "Actress"
    ],
    [
      "Kevin Hart",
      "Actor"
    ],
    [
      "Idris Elba",
      "Actor"
    ],
    [
      "Robert Pattinson",
      "Actor"
    ],
    [
      "Kristen Stewart",
      "Actress"
    ],
    [
      "Tilda Swinton",
      "Actress"
    ],
    [
      "Daniel Radcliffe",
      "Actor"
    ],
    [
      "Emma Watson",
      "Actress"
    ],
    [
      "Rupert Grint",
      "Actor"
    ],
    [
      "Jack Black",
      "Actor"
    ],
    [
      "Jason Momoa",
      "Actor"
    ],
    [
      "Charlie Hunnam",
      "Actor"
    ],
    [
      "Benedict Cumberbatch",
      "Actor"
    ],
    [
      "Henry Cavill",
      "Actor"
    ],
    [
      "Gal Gadot",
      "Actress"
    ],
    [
      "Ben Affleck",
      "Actor"
    ],
    [
      "Keanu Reeves",
      "Actor"
    ],
    [
      "Jack Quaid",
      "Actor"
    ],
    [
      "Jodie Foster",
      "Actress"
    ],
    [
      "Matt Damon",
      "Actor"
    ],
    [
      "Christian Bale",
      "Actor"
    ],
    [
      "Ben Stiller",
      "Actor"
    ],
    [
      "Halle Berry",
      "Actress"
    ],
    [
      "Harrison Ford",
      "Actor"
    ],
    [
      "Natalie Portman",
      "Actress"
    ],
    [
      "Anne Hathaway",
      "Actress"
    ],
    [
      "Kate Winslet",
      "Actress"
    ],
    [
      "Beyoncé",
      "Actress"
    ],
    [
      "Lady Gaga",
      "Actress"
    ],
    [
      "Will Smith",
      "Actor"
    ],
    [
      "Morgan Freeman",
      "Actor"
    ],
    [
      "Ana de Armas",
      "Actress"
    ],
    [
      "Brad Pitt",
      "Actor"
    ],
    [
      "Angelina Jolie",
      "Actress"
    ],
    [
      "Daisy Ridley",
      "Actress"
    ],
    [
      "Halle Bailey",
      "Actress"
    ],
    [
      "Jennifer Lawrence",
      "Actress"
    ],
    [
      "Charlize Theron",
      "Actress"
    ],
    [
      "Penélope Cruz",
      "Actress"
    ],
    [
      "Joaquin Phoenix",
      "Actor"
    ],
    [
      "Ralph Fiennes",
      "Actor"
    ],
    [
      "Mahershala Ali",
      "Actor"
    ],
    [
      "Simu Liu",
      "Actor"
    ],
    [
      "Awkwafina",
      "Actress"
    ],
    [
      "Jim Carrey",
      "Actor"
    ],
    [
      "Willem Dafoe",
      "Actor"
    ],
    [
      "Wunmi Mosaku",
      "Actress"
    ],
    [
      "Delroy Lindo",
      "Actor"
    ],
    [
      "Tessa Thompson",
      "Actress"
    ],
    [
      "Jamie Foxx",
      "Actor"
    ],
    [
      "Gugu Mbatha-Raw",
      "Actress"
    ],
    [
      "Zazie Beetz",
      "Actress"
    ],
    [
      "Daniel Craig",
      "Actor"
    ],
    [
      "Josh Brolin",
      "Actor"
    ],
    [
      "Zoë Kravitz",
      "Actress"
    ],
    [
      "Zoë Saldaña",
      "Actress"
    ],
    [
      "Frank Grillo",
      "Actor"
    ],
    [
      "Mark Wahlberg",
      "Actor"
    ],
    [
      "Lil Rel Howery",
      "Actor"
    ],
    [
      "Nicolas Cage",
      "Actor"
    ],
    [
      "Keegan-Michael Key",
      "Actor"
    ],
    [
      "Tiffany Haddish",
      "Actress"
    ],
    [
      "Adam Driver",
      "Actor"
    ],
    [
      "Woody Harrelson",
      "Actor"
    ],
    [
      "Rose Byrne",
      "Actress"
    ],
    [
      "Liam Neeson",
      "Actor"
    ],
    [
      "Michael Shannon",
      "Actor"
    ],
    [
      "Ethan Hawke",
      "Actor"
    ],
    [
      "Toni Collette",
      "Actress"
    ],
    [
      "Dakota Johnson",
      "Actress"
    ],
    [
      "Julianne Moore",
      "Actress"
    ],
    [
      "J. K. Simmons",
      "Actor"
    ],
    [
      "Nicole Kidman",
      "Actress"
    ],
    [
      "Michael Peña",
      "Actor"
    ],
    [
      "Patrick Wilson",
      "Actor"
    ],
    [
      "Anna Kendrick",
      "Actress"
    ],
    [
      "Judy Greer",
      "Actress"
    ],
    [
      "Bobby Cannavale",
      "Actor"
    ],
    [
      "Colin Farrell",
      "Actor"
    ],
    [
      "Octavia Spencer",
      "Actress"
    ],
    [
      "Jon Hamm",
      "Actor"
    ],
    [
      "Jessica Chastain",
      "Actress"
    ],
    [
      "Emily Blunt",
      "Actress"
    ],
    [
      "Amanda Seyfried",
      "Actress"
    ],
    [
      "John Leguizamo",
      "Actor"
    ],
    [
      "Jake Gyllenhaal",
      "Actor"
    ],
    [
      "Allison Janney",
      "Actress"
    ],
    [
      "Dennis Quaid",
      "Actor"
    ],
    [
      "Owen Wilson",
      "Actor"
    ],
    [
      "Jonathan Majors",
      "Actor"
    ],
    [
      "Jason Statham",
      "Actor"
    ],
    [
      "Robert De Niro",
      "Actor"
    ],
    [
      "Jason Clarke",
      "Actor"
    ],
    [
      "Laurence Fishburne",
      "Actor"
    ],
    [
      "Chloë Grace Moretz",
      "Actress"
    ],
    [
      "Dave Bautista",
      "Actor"
    ],
    [
      "Joey King",
      "Actress"
    ],
    [
      "Zac Efron",
      "Actor"
    ],
    [
      "Joel Edgerton",
      "Actor"
    ],
    [
      "Dan Stevens",
      "Actor"
    ],
    [
      "Nicholas Hoult",
      "Actor"
    ],
    [
      "Melissa McCarthy",
      "Actress"
    ],
    [
      "Channing Tatum",
      "Actor"
    ],
    [
      "Josh Gad",
      "Actor"
    ],
    [
      "Mel Gibson",
      "Actor"
    ],
    [
      "Jesse Plemons",
      "Actor"
    ],
    [
      "Alison Brie",
      "Actress"
    ],
    [
      "Gary Oldman",
      "Actor"
    ],
    [
      "Djimon Hounsou",
      "Actor"
    ],
    [
      "Rebecca Ferguson",
      "Actress"
    ],
    [
      "Brian Tyree Henry",
      "Actor"
    ],
    [
      "Stanley Tucci",
      "Actor"
    ],
    [
      "Steve Carell",
      "Actor"
    ],
    [
      "Helen Mirren",
      "Actress"
    ],
    [
      "Ken Jeong",
      "Actor"
    ],
    [
      "Sam Rockwell",
      "Actor"
    ],
    [
      "Maya Rudolph",
      "Actress"
    ],
    [
      "Cate Blanchett",
      "Actress"
    ],
    [
      "Bradley Whitford",
      "Actor"
    ],
    [
      "John Cena",
      "Actor"
    ],
    [
      "Kristen Bell",
      "Actress"
    ],
    [
      "Kristen Wiig",
      "Actress"
    ],
    [
      "Michael Fassbender",
      "Actor"
    ],
    [
      "Karen Gillan",
      "Actress"
    ],
    [
      "Russell Crowe",
      "Actor"
    ],
    [
      "Gerard Butler",
      "Actor"
    ],
    [
      "Salma Hayek",
      "Actress"
    ],
    [
      "Regina Hall",
      "Actress"
    ],
    [
      "Naomi Watts",
      "Actress"
    ],
    [
      "Elizabeth Banks",
      "Actress"
    ],
    [
      "James McAvoy",
      "Actor"
    ],
    [
      "Luke Evans",
      "Actor"
    ],
    [
      "Amy Adams",
      "Actress"
    ],
    [
      "James Marsden",
      "Actor"
    ],
    [
      "Casey Affleck",
      "Actor"
    ],
    [
      "Jon Bernthal",
      "Actor"
    ],
    [
      "Zoey Deutch",
      "Actress"
    ],
    [
      "Emma Thompson",
      "Actress"
    ],
    [
      "Ewan McGregor",
      "Actor"
    ],
    [
      "Chiwetel Ejiofor",
      "Actor"
    ],
    [
      "Matthew McConaughey",
      "Actor"
    ],
    [
      "Chris Pine",
      "Actor"
    ],
    [
      "Will Ferrell",
      "Actor"
    ],
    [
      "Amy Ryan",
      "Actress"
    ],
    [
      "Zachary Levi",
      "Actor"
    ],
    [
      "Taraji P. Henson",
      "Actress"
    ],
    [
      "Forest Whitaker",
      "Actor"
    ],
    [
      "Alexandra Daddario",
      "Actress"
    ],
    [
      "Olivia Munn",
      "Actress"
    ],
    [
      "Bill Murray",
      "Actor"
    ],
    [
      "Eddie Marsan",
      "Actor"
    ],
    [
      "Andrea Riseborough",
      "Actress"
    ],
    [
      "Jesse Eisenberg",
      "Actor"
    ],
    [
      "Ed Helms",
      "Actor"
    ],
    [
      "Bill Hader",
      "Actor"
    ],
    [
      "Michael Keaton",
      "Actor"
    ],
    [
      "Alicia Vikander",
      "Actress"
    ],
    [
      "Alexandra Shipp",
      "Actress"
    ],
    [
      "John Malkovich",
      "Actor"
    ],
    [
      "Antonio Banderas",
      "Actor"
    ],
    [
      "Christoph Waltz",
      "Actor"
    ],
    [
      "Vin Diesel",
      "Actor"
    ],
    [
      "Ben Foster",
      "Actor"
    ],
    [
      "David Oyelowo",
      "Actor"
    ],
    [
      "Jennifer Garner",
      "Actress"
    ],
    [
      "David Harbour",
      "Actor"
    ],
    [
      "Gina Rodriguez",
      "Actress"
    ],
    [
      "Jamie Dornan",
      "Actor"
    ],
    [
      "Haley Bennett",
      "Actress"
    ],
    [
      "Finn Wolfhard",
      "Actor"
    ],
    [
      "Leslie Odom Jr.",
      "Actor"
    ],
    [
      "Dermot Mulroney",
      "Actor"
    ],
    [
      "Common",
      "Actor"
    ],
    [
      "Miles Teller",
      "Actor"
    ],
    [
      "James Franco",
      "Actor"
    ],
    [
      "Michelle Williams",
      "Actress"
    ],
    [
      "Lily Collins",
      "Actress"
    ],
    [
      "Boyd Holbrook",
      "Actor"
    ],
    [
      "Armie Hammer",
      "Actor"
    ],
    [
      "Domhnall Gleeson",
      "Actor"
    ],
    [
      "Peter Dinklage",
      "Actor"
    ],
    [
      "Elisabeth Moss",
      "Actress"
    ],
    [
      "Samara Weaving",
      "Actress"
    ],
    [
      "Jeffrey Wright",
      "Actor"
    ],
    [
      "Jennifer Lopez",
      "Actress"
    ],
    [
      "Gillian Jacobs",
      "Actress"
    ],
    [
      "Laura Dern",
      "Actress"
    ],
    [
      "Alexander Skarsgård",
      "Actor"
    ],
    [
      "Maika Monroe",
      "Actress"
    ],
    [
      "Lucas Hedges",
      "Actor"
    ],
    [
      "Jason Sudeikis",
      "Actor"
    ],
    [
      "Benedict Wong",
      "Actor"
    ],
    [
      "Johnny Depp",
      "Actor"
    ],
    [
      "Kathryn Hahn",
      "Actress"
    ],
    [
      "Annette Bening",
      "Actress"
    ],
    [
      "Emma Roberts",
      "Actress"
    ],
    [
      "Bruce Dern",
      "Actress"
    ],
    [
      "Will Arnett",
      "Actor"
    ],
    [
      "Jenny Slate",
      "Actress"
    ],
    [
      "Édgar Ramírez",
      "Actor"
    ],
    [
      "Justice Smith",
      "Actor"
    ],
    [
      "Kate McKinnon",
      "Actress"
    ],
    [
      "Mckenna Grace",
      "Actress"
    ],
    [
      "John Cho",
      "Actor"
    ],
    [
      "Jude Law",
      "Actor"
    ],
    [
      "Susan Sarandon",
      "Actress"
    ],
    [
      "John Goodman",
      "Actor"
    ],
    [
      "Dylan O'Brien",
      "Actor"
    ],
    [
      "Kevin Costner",
      "Actor"
    ],
    [
      "Demián Bichir",
      "Actor"
    ],
    [
      "Vera Farmiga",
      "Actress"
    ],
    [
      "Will Forte",
      "Actor"
    ],
    [
      "Bryan Cranston",
      "Actor"
    ],
    [
      "James Corden",
      "Actor"
    ],
    [
      "Riley Keough",
      "Actress"
    ],
    [
      "Jim Gaffigan",
      "Actor"
    ],
    [
      "Theo Rossi",
      "Actor"
    ],
    [
      "Kelvin Harrison Jr.",
      "Actor"
    ],
    [
      "David Koechner",
      "Actor"
    ],
    [
      "Craig Robinson",
      "Actor"
    ],
    [
      "Rachel McAdams",
      "Actress"
    ],
    [
      "Mila Kunis",
      "Actress"
    ],
    [
      "Michelle Rodriguez",
      "Actress"
    ],
    [
      "Ben Mendelsohn",
      "Actor"
    ],
    [
      "Snoop Dogg",
      "Actor"
    ],
    [
      "Ben Kingsley",
      "Actor"
    ],
    [
      "Richard Jenkins",
      "Actor"
    ],
    [
      "Alec Baldwin",
      "Actor"
    ],
    [
      "Nia Long",
      "Actress"
    ],
    [
      "Mike Epps",
      "Actor"
    ],
    [
      "Logan Miller",
      "Actor"
    ],
    [
      "Christopher Abbott",
      "Actor"
    ],
    [
      "Rebel Wilson",
      "Actress"
    ],
    [
      "Paul Giamatti",
      "Actor"
    ],
    [
      "Josh Duhamel",
      "Actor"
    ],
    [
      "Vanessa Hudgens",
      "Actress"
    ],
    [
      "Paul Rudd",
      "Actor"
    ],
    [
      "Adrien Brody",
      "Actor"
    ],
    [
      "Rebecca Hall",
      "Actress"
    ],
    [
      "Jonah Hill",
      "Actor"
    ],
    [
      "Andy Samberg",
      "Actor"
    ],
    [
      "John Gallagher Jr.",
      "Actor"
    ],
    [
      "Joseph Gordon-Levitt",
      "Actor"
    ],
    [
      "Megan Fox",
      "Actress"
    ],
    [
      "John Corbett",
      "Actor"
    ],
    [
      "Tim Blake Nelson",
      "Actor"
    ],
    [
      "Eiza González",
      "Actress"
    ],
    [
      "Gemma Chan",
      "Actress"
    ],
    [
      "Rooney Mara",
      "Actress"
    ],
    [
      "Jacki Weaver",
      "Actress"
    ],
    [
      "Colin Firth",
      "Actor"
    ],
    [
      "Reese Witherspoon",
      "Actress"
    ],
    [
      "Tyrese Gibson",
      "Actor"
    ],
    [
      "Vince Vaughn",
      "Actor"
    ],
    [
      "Ben Schwartz",
      "Actor"
    ],
    [
      "Kevin Bacon",
      "Actor"
    ],
    [
      "John Magaro",
      "Actor"
    ],
    [
      "Vincent D'Onofrio",
      "Actor"
    ],
    [
      "Katherine Waterston",
      "Actress"
    ],
    [
      "Toby Jones",
      "Actor"
    ],
    [
      "Chris Messina",
      "Actor"
    ],
    [
      "Mike Colter",
      "Actor"
    ],
    [
      "Kyle Chandler",
      "Actor"
    ],
    [
      "Danny Glover",
      "Actor"
    ],
    [
      "Stephen Lang",
      "Actor"
    ],
    [
      "Gemma Arterton",
      "Actress"
    ],
    [
      "Jason Schwartzman",
      "Actor"
    ],
    [
      "Jason Bateman",
      "Actor"
    ],
    [
      "George Lopez",
      "Actor"
    ],
    [
      "Liam Hemsworth",
      "Actor"
    ],
    [
      "Melissa Leo",
      "Actress"
    ],
    [
      "Tye Sheridan",
      "Actor"
    ],
    [
      "Tony Hale",
      "Actor"
    ],
    [
      "Anthony Hopkins",
      "Actor"
    ],
    [
      "Paul Dano",
      "Actor"
    ],
    [
      "Sam Claflin",
      "Actor"
    ],
    [
      "Garrett Hedlund",
      "Actor"
    ],
    [
      "Mackenzie Davis",
      "Actress"
    ],
    [
      "Joel Kinnaman",
      "Actor"
    ],
    [
      "Finn Wittrock",
      "Actor"
    ],
    [
      "Olivia Cooke",
      "Actress"
    ],
    [
      "John Lithgow",
      "Actor"
    ],
    [
      "Teyonah Parris",
      "Actress"
    ],
    [
      "Sigourney Weaver",
      "Actress"
    ],
    [
      "Bella Thorne",
      "Actress"
    ],
    [
      "Nick Kroll",
      "Actor"
    ],
    [
      "Jacob Tremblay",
      "Actor"
    ],
    [
      "John Boyega",
      "Actor"
    ],
    [
      "Luke Bracey",
      "Actor"
    ],
    [
      "Jennifer Jason Leigh",
      "Actress"
    ],
    [
      "Bill Skarsgård",
      "Actor"
    ],
    [
      "Yahya Abdul-Mateen II",
      "Actor"
    ],
    [
      "John David Washington",
      "Actor"
    ],
    [
      "Madison Iseman",
      "Actress"
    ],
    [
      "Olivia Colman",
      "Actress"
    ],
    [
      "Betty Gilpin",
      "Actress"
    ],
    [
      "Jessie Buckley",
      "Actress"
    ],
    [
      "Da'Vine Joy Randolph",
      "Actress"
    ],
    [
      "Kyle Allen",
      "Actor"
    ],
    [
      "Kate Bosworth",
      "Actress"
    ],
    [
      "Chad Michael Murray",
      "Actor"
    ],
    [
      "Dave Franco",
      "Actor"
    ],
    [
      "Mary Elizabeth Winstead",
      "Actress"
    ],
    [
      "Ed Harris",
      "Actor"
    ],
    [
      "RZA",
      "Actor"
    ],
    [
      "Isla Fisher",
      "Actress"
    ],
    [
      "Zachary Quinto",
      "Actor"
    ],
    [
      "Kate Hudson",
      "Actress"
    ],
    [
      "Danny Trejo",
      "Actor"
    ],
    [
      "Peter Sarsgaard",
      "Actor"
    ],
    [
      "Sharlto Copley",
      "Actor"
    ],
    [
      "Kaitlyn Dever",
      "Actress"
    ],
    [
      "Jane Fonda",
      "Actress"
    ],
    [
      "Lakeith Stanfield",
      "Actor"
    ],
    [
      "Naomie Harris",
      "Actress"
    ],
    [
      "Tika Sumpter",
      "Actress"
    ],
    [
      "Keira Knightley",
      "Actress"
    ],
    [
      "Wendi McLendon-Covey",
      "Actress"
    ],
    [
      "Gabrielle Union",
      "Actress"
    ],
    [
      "Kaya Scodelario",
      "Actress"
    ],
    [
      "Taron Egerton",
      "Actor"
    ],
    [
      "Corey Hawkins",
      "Actor"
    ],
    [
      "Shea Whigham",
      "Actor"
    ],
    [
      "Jack Dylan Grazer",
      "Actor"
    ],
    [
      "Travis Fimmel",
      "Actor"
    ],
    [
      "Robert Patrick",
      "Actor"
    ],
    [
      "Johnny Knoxville",
      "Actor"
    ],
    [
      "Clancy Brown",
      "Actor"
    ],
    [
      "Tommy Lee Jones",
      "Actor"
    ],
    [
      "Steve Buscemi",
      "Actor"
    ],
    [
      "Selena Gomez",
      "Actress"
    ],
    [
      "Mark Strong",
      "Actor"
    ],
    [
      "Aaron Eckhart",
      "Actor"
    ],
    [
      "Guy Pearce",
      "Actor"
    ],
    [
      "Carey Mulligan",
      "Actress"
    ],
    [
      "Zach Galifianakis",
      "Actor"
    ],
    [
      "Kevin James",
      "Actor"
    ],
    [
      "Pierce Brosnan",
      "Actor"
    ],
    [
      "Connie Britton",
      "Actress"
    ],
    [
      "Shailene Woodley",
      "Actress"
    ],
    [
      "Rami Malek",
      "Actor"
    ],
    [
      "Alfre Woodard",
      "Actress"
    ],
    [
      "Alessandro Nivola",
      "Actor"
    ],
    [
      "Theo James",
      "Actor"
    ],
    [
      "Sam Worthington",
      "Actor"
    ],
    [
      "Marcia Gay Harden",
      "Actress"
    ],
    [
      "Glenn Close",
      "Actress"
    ],
    [
      "Hilary Swank",
      "Actress"
    ],
    [
      "Jason Isaacs",
      "Actor"
    ],
    [
      "Eddie Redmayne",
      "Actor"
    ],
    [
      "Mark Rylance",
      "Actor"
    ],
    [
      "Stephen Root",
      "Actor"
    ],
    [
      "Mia Goth",
      "Actress"
    ],
    [
      "Sterling K. Brown",
      "Actor"
    ],
    [
      "Bill Camp",
      "Actor"
    ],
    [
      "Noah Jupe",
      "Actor"
    ],
    [
      "Josephine Langford",
      "Actress"
    ],
    [
      "Vanessa Kirby",
      "Actress"
    ],
    [
      "Jodie Turner-Smith",
      "Actress"
    ],
    [
      "Paul Walter Hauser",
      "Actor"
    ],
    [
      "Jessica Henwick",
      "Actress"
    ],
    [
      "Pete Davidson",
      "Actor"
    ],
    [
      "Raúl Castillo",
      "Actor"
    ],
    [
      "Andy García",
      "Actor"
    ],
    [
      "Jai Courtney",
      "Actor"
    ],
    [
      "Olga Kurylenko",
      "Actress"
    ],
    [
      "Catherine Keener",
      "Actress"
    ],
    [
      "Angela Bassett",
      "Actress"
    ],
    [
      "Rosario Dawson",
      "Actress"
    ],
    [
      "Dane DeHaan",
      "Actor"
    ],
    [
      "Molly Shannon",
      "Actress"
    ],
    [
      "Imogen Poots",
      "Actress"
    ],
    [
      "Don Cheadle",
      "Actor"
    ],
    [
      "James Badge Dale",
      "Actor"
    ],
    [
      "Elizabeth Debicki",
      "Actress"
    ],
    [
      "Nick Robinson",
      "Actor"
    ],
    [
      "Charlie Day",
      "Actor"
    ],
    [
      "Zoe Kazan",
      "Actress"
    ],
    [
      "Bob Odenkirk",
      "Actor"
    ],
    [
      "Ron Perlman",
      "Actor"
    ],
    [
      "Fred Armisen",
      "Actor"
    ],
    [
      "Jake Johnson",
      "Actor"
    ],
    [
      "Michaela Watkins",
      "Actress"
    ],
    [
      "Daniel Brühl",
      "Actor"
    ],
    [
      "Rashida Jones",
      "Actress"
    ],
    [
      "Corey Stoll",
      "Actor"
    ],
    [
      "Michael Rooker",
      "Actor"
    ],
    [
      "Rob Riggle",
      "Actor"
    ],
    [
      "Luke Wilson",
      "Actor"
    ],
    [
      "Annabelle Wallis",
      "Actress"
    ],
    [
      "Jack O'Connell",
      "Actor"
    ],
    [
      "Aldis Hodge",
      "Actor"
    ],
    [
      "Ed Skrein",
      "Actor"
    ],
    [
      "Eugenio Derbez",
      "Actor"
    ],
    [
      "Jaeden Martell",
      "Actor"
    ],
    [
      "Jennifer Coolidge",
      "Actress"
    ],
    [
      "Taylor Russell",
      "Actress"
    ],
    [
      "Anthony Ramos",
      "Actor"
    ],
    [
      "Mia Wasikowska",
      "Actress"
    ],
    [
      "Billy Magnussen",
      "Actor"
    ],
    [
      "Terry Crews",
      "Actor"
    ],
    [
      "Topher Grace",
      "Actor"
    ],
    [
      "Sarah Paulson",
      "Actress"
    ],
    [
      "Katie Aselton",
      "Actress"
    ],
    [
      "Sandra Bullock",
      "Actress"
    ],
    [
      "Jennifer Aniston",
      "Actress"
    ],
    [
      "Scoot McNairy",
      "Actor"
    ],
    [
      "Jacob Latimore",
      "Actor"
    ],
    [
      "Emile Hirsch",
      "Actor"
    ],
    [
      "Aaron Paul",
      "Actor"
    ],
    [
      "Jim Parsons",
      "Actor"
    ],
    [
      "Katie Holmes",
      "Actress"
    ],
    [
      "Alexander Ludwig",
      "Actor"
    ],
    [
      "Scott Eastwood",
      "Actor"
    ],
    [
      "Sienna Miller",
      "Actress"
    ],
    [
      "Chloë Sevigny",
      "Actress"
    ],
    [
      "Jamie Lee Curtis",
      "Actress"
    ],
    [
      "Matt Smith",
      "Actor"
    ],
    [
      "Felicity Jones",
      "Actress"
    ],
    [
      "Jillian Bell",
      "Actress"
    ],
    [
      "Mark Hamill",
      "Actor"
    ],
    [
      "Ike Barinholtz",
      "Actor"
    ],
    [
      "Janelle Monáe",
      "Actress"
    ],
    [
      "Storm Reid",
      "Actress"
    ],
    [
      "Claire Foy",
      "Actress"
    ],
    [
      "Iko Uwais",
      "Actor"
    ],
    [
      "Kathryn Newton",
      "Actress"
    ],
    [
      "Charlie Plummer",
      "Actor"
    ],
    [
      "Millie Bobby Brown",
      "Actress"
    ],
    [
      "Rob Morgan",
      "Actor"
    ],
    [
      "Utkarsh Ambudkar",
      "Actor"
    ],
    [
      "Kristine Froseth",
      "Actress"
    ],
    [
      "Isabela Merced",
      "Actress"
    ],
    [
      "Winslow Fegley",
      "Actor"
    ],
    [
      "Jimmy O. Yang",
      "Actor"
    ],
    [
      "Taylour Paige",
      "Actress"
    ],
    [
      "Sean Penn",
      "Actor"
    ],
    [
      "Richard E. Grant",
      "Actor"
    ],
    [
      "Dennis Haysbert",
      "Actor"
    ],
    [
      "Thomas Mann",
      "Actor"
    ],
    [
      "Austin Stowell",
      "Actor"
    ],
    [
      "Jonathan Pryce",
      "Actor"
    ],
    [
      "Alan Tudyk",
      "Actor"
    ],
    [
      "Riz Ahmed",
      "Actor"
    ],
    [
      "Nick Offerman",
      "Actor"
    ],
    [
      "Leslie Mann",
      "Actress"
    ],
    [
      "Ron Livingston",
      "Actor"
    ],
    [
      "Rosamund Pike",
      "Actress"
    ],
    [
      "Julia Louis-Dreyfus",
      "Actress"
    ],
    [
      "Julia Roberts",
      "Actress"
    ],
    [
      "Justin Timberlake",
      "Actor"
    ],
    [
      "Jared Leto",
      "Actor"
    ],
    [
      "Logan Marshall-Green",
      "Actor"
    ],
    [
      "Michelle Monaghan",
      "Actress"
    ],
    [
      "Aaron Taylor-Johnson",
      "Actor"
    ],
    [
      "David Strathairn",
      "Actor"
    ],
    [
      "Alfred Molina",
      "Actor"
    ],
    [
      "Adriana Barraza",
      "Actress"
    ],
    [
      "Jena Malone",
      "Actress"
    ],
    [
      "Anna Camp",
      "Actress"
    ],
    [
      "Danny Huston",
      "Actor"
    ],
    [
      "Thomas Jane",
      "Actor"
    ],
    [
      "Lily James",
      "Actress"
    ],
    [
      "Tom Hardy",
      "Actor"
    ],
    [
      "RJ Cyler",
      "Actor"
    ],
    [
      "John Ortiz",
      "Actor"
    ],
    [
      "Joe Alwyn",
      "Actor"
    ],
    [
      "Omari Hardwick",
      "Actor"
    ],
    [
      "Sophie Okonedo",
      "Actress"
    ],
    [
      "Cary Elwes",
      "Actor"
    ],
    [
      "Carrie Coon",
      "Actress"
    ],
    [
      "Danny DeVito",
      "Actor"
    ],
    [
      "Freida Pinto",
      "Actress"
    ],
    [
      "Eva Longoria",
      "Actress"
    ],
    [
      "Meagan Good",
      "Actress"
    ],
    [
      "William Fichtner",
      "Actor"
    ],
    [
      "Tina Fey",
      "Actress"
    ],
    [
      "Juno Temple",
      "Actress"
    ],
    [
      "Jeff Goldblum",
      "Actor"
    ],
    [
      "Lake Bell",
      "Actress"
    ],
    [
      "Caleb Landry Jones",
      "Actor"
    ],
    [
      "Diane Lane",
      "Actress"
    ],
    [
      "Jennifer Connelly",
      "Actress"
    ],
    [
      "David Thewlis",
      "Actor"
    ],
    [
      "Michael Stuhlbarg",
      "Actor"
    ],
    [
      "Chris Cooper",
      "Actor"
    ],
    [
      "George Clooney",
      "Actor"
    ],
    [
      "Ian McKellen",
      "Actor"
    ],
    [
      "Evangeline Lilly",
      "Actress"
    ],
    [
      "Jennifer Ehle",
      "Actress"
    ],
    [
      "Michael Ealy",
      "Actor"
    ],
    [
      "Ellen Burstyn",
      "Actress"
    ],
    [
      "Brenton Thwaites",
      "Actor"
    ],
    [
      "Kathy Bates",
      "Actress"
    ],
    [
      "Andy Serkis",
      "Actor"
    ],
    [
      "Jamie Bell",
      "Actor"
    ],
    [
      "Dolph Lundgren",
      "Actor"
    ],
    [
      "Marisa Tomei",
      "Actress"
    ],
    [
      "Viggo Mortensen",
      "Actor"
    ],
    [
      "Shia LaBeouf",
      "Actor"
    ],
    [
      "Josh Lucas",
      "Actress"
    ],
    [
      "Johnny Flynn",
      "Actor"
    ],
    [
      "John Krasinski",
      "Actor"
    ],
    [
      "Kevin Dillon",
      "Actor"
    ],
    [
      "Bryce Dallas Howard",
      "Actress"
    ],
    [
      "O'Shea Jackson Jr.",
      "Actor"
    ],
    [
      "Jesse Metcalfe",
      "Actor"
    ],
    [
      "Tracy Letts",
      "Actor"
    ],
    [
      "Auliʻi Cravalho",
      "Actress"
    ],
    [
      "Sophia Lillis",
      "Actress"
    ],
    [
      "Vicky Krieps",
      "Actress"
    ],
    [
      "Lucy Hale",
      "Actress"
    ],
    [
      "Alex Wolff",
      "Actor"
    ],
    [
      "Molly Gordon",
      "Actress"
    ],
    [
      "Henry Golding",
      "Actor"
    ],
    [
      "Lana Condor",
      "Actress"
    ],
    [
      "Tig Notaro",
      "Actress"
    ],
    [
      "Mamoudou Athie",
      "Actor"
    ],
    [
      "Zoë Chao",
      "Actress"
    ],
    [
      "Sam Richardson",
      "Actor"
    ],
    [
      "Christina Hendricks",
      "Actress"
    ],
    [
      "Famke Janssen",
      "Actress"
    ],
    [
      "Benjamin Bratt",
      "Actor"
    ],
    [
      "Heather Graham",
      "Actress"
    ],
    [
      "Greg Kinnear",
      "Actor"
    ],
    [
      "Michael Cera",
      "Actor"
    ],
    [
      "Adam Brody",
      "Actor"
    ],
    [
      "Nat Wolff",
      "Actor"
    ],
    [
      "Nick Frost",
      "Actor"
    ],
    [
      "Brendan Gleeson",
      "Actor"
    ],
    [
      "John Cusack",
      "Actor"
    ],
    [
      "Lin Shaye",
      "Actress"
    ],
    [
      "Ansel Elgort",
      "Actor"
    ],
    [
      "Mary Steenburgen",
      "Actress"
    ],
    [
      "Jack Huston",
      "Actor"
    ],
    [
      "Morena Baccarin",
      "Actress"
    ],
    [
      "Ice Cube",
      "Actor"
    ],
    [
      "Hugh Bonneville",
      "Actor"
    ],
    [
      "John Carroll Lynch",
      "Actor"
    ],
    [
      "Rory Cochrane",
      "Actor"
    ],
    [
      "Kate Mara",
      "Actress"
    ],
    [
      "Robin Wright",
      "Actress"
    ],
    [
      "Edward Norton",
      "Actor"
    ],
    [
      "Britt Robertson",
      "Actress"
    ],
    [
      "Kiersey Clemons",
      "Actress"
    ],
    [
      "David Dastmalchian",
      "Actor"
    ],
    [
      "Oona Laurence",
      "Actress"
    ],
    [
      "Phylicia Rashad",
      "Actress"
    ],
    [
      "Frances McDormand",
      "Actress"
    ],
    [
      "Linda Cardellini",
      "Actress"
    ],
    [
      "Cliff Curtis",
      "Actor"
    ],
    [
      "Ralph Ineson",
      "Actor"
    ],
    [
      "Haley Lu Richardson",
      "Actress"
    ],
    [
      "Lorraine Toussaint",
      "Actress"
    ],
    [
      "Rainn Wilson",
      "Actor"
    ],
    [
      "Barry Keoghan",
      "Actor"
    ],
    [
      "Jeffrey Donovan",
      "Actor"
    ],
    [
      "Winston Duke",
      "Actor"
    ],
    [
      "Jermaine Fowler",
      "Actor"
    ],
    [
      "Sabrina Carpenter",
      "Actress"
    ],
    [
      "Arnold Schwarzenegger",
      "Actor"
    ],
    [
      "Keri Russell",
      "Actress"
    ],
    [
      "Bill Nighy",
      "Actor"
    ],
    [
      "Noomi Rapace",
      "Actress"
    ],
    [
      "Diane Kruger",
      "Actress"
    ],
    [
      "Kim Dickens",
      "Actress"
    ],
    [
      "Lucy Boynton",
      "Actress"
    ],
    [
      "Emily Watson",
      "Actress"
    ],
    [
      "Gina Gershon",
      "Actress"
    ],
    [
      "Missi Pyle",
      "Actress"
    ],
    [
      "Amber Heard",
      "Actress"
    ],
    [
      "Michelle Pfeiffer",
      "Actress"
    ],
    [
      "Dean Norris",
      "Actor"
    ],
    [
      "Steve Zahn",
      "Actor"
    ],
    [
      "Judi Dench",
      "Actress"
    ],
    [
      "Idina Menzel",
      "Actress"
    ],
    [
      "Ving Rhames",
      "Actor"
    ],
    [
      "Michael Jai White",
      "Actor"
    ],
    [
      "Connie Nielsen",
      "Actress"
    ],
    [
      "Scott Speedman",
      "Actor"
    ],
    [
      "Melanie Lynskey",
      "Actress"
    ],
    [
      "Sean Harris",
      "Actor"
    ],
    [
      "Joel McHale",
      "Actor"
    ],
    [
      "Toby Kebbell",
      "Actor"
    ],
    [
      "Benicio del Toro",
      "Actor"
    ],
    [
      "Machine Gun Kelly",
      "Actor"
    ],
    [
      "Jeremy Irvine",
      "Actor"
    ],
    [
      "Suki Waterhouse",
      "Actress"
    ],
    [
      "Robbie Amell",
      "Actor"
    ],
    [
      "Mira Sorvino",
      "Actress"
    ],
    [
      "Shameik Moore",
      "Actor"
    ],
    [
      "Rupert Friend",
      "Actor"
    ],
    [
      "Ann Dowd",
      "Actress"
    ],
    [
      "Patton Oswalt",
      "Actor"
    ],
    [
      "Stephan James",
      "Actor"
    ],
    [
      "Queen Latifah",
      "Actress"
    ],
    [
      "KJ Apa",
      "Actor"
    ],
    [
      "Harris Dickinson",
      "Actor"
    ],
    [
      "Jessica Rothe",
      "Actress"
    ],
    [
      "Jorge Lendeborg Jr.",
      "Actor"
    ],
    [
      "Ashton Sanders",
      "Actor"
    ],
    [
      "Daveed Diggs",
      "Actor"
    ],
    [
      "Noah Centineo",
      "Actor"
    ],
    [
      "Daniel Dae Kim",
      "Actor"
    ],
    [
      "Brady Noon",
      "Actor"
    ],
    [
      "Devon Sawa",
      "Actor"
    ],
    [
      "Jim Carter",
      "Actor"
    ],
    [
      "Rob Delaney",
      "Actor"
    ],
    [
      "Natasha Liu Bordizzo",
      "Actress"
    ],
    [
      "Geraldine Viswanathan",
      "Actress"
    ],
    [
      "Phillipa Soo",
      "Actress"
    ],
    [
      "Kiana Madeira",
      "Actress"
    ],
    [
      "Ben Platt",
      "Actor"
    ],
    [
      "Thandiwe Newton",
      "Actress"
    ],
    [
      "Chris Diamantopoulos",
      "Actor"
    ],
    [
      "Matt Stone",
      "Actor"
    ],
    [
      "Kimberly Brooks",
      "Actress"
    ],
    [
      "Barry Pepper",
      "Actor"
    ],
    [
      "Leslie Bibb",
      "Actress"
    ],
    [
      "Teresa Palmer",
      "Actress"
    ],
    [
      "Katheryn Winnick",
      "Actress"
    ],
    [
      "Clark Duke",
      "Actor"
    ],
    [
      "Dominic Cooper",
      "Actor"
    ],
    [
      "Zach Braff",
      "Actor"
    ],
    [
      "Abigail Breslin",
      "Actress"
    ],
    [
      "Michael Sheen",
      "Actor"
    ],
    [
      "Karl Urban",
      "Actor"
    ],
    [
      "Alice Eve",
      "Actress"
    ],
    [
      "Josh Hutcherson",
      "Actor"
    ],
    [
      "Chris O'Dowd",
      "Actor"
    ],
    [
      "Michael Douglas",
      "Actor"
    ],
    [
      "Jason Segel",
      "Actor"
    ],
    [
      "Kristen Schaal",
      "Actress"
    ],
    [
      "Logan Lerman",
      "Actor"
    ],
    [
      "Timothy Olyphant",
      "Actor"
    ],
    [
      "Martin Freeman",
      "Actor"
    ],
    [
      "Neil Patrick Harris",
      "Actor"
    ],
    [
      "Will Poulter",
      "Actor"
    ],
    [
      "Alice Braga",
      "Actress"
    ],
    [
      "Jared Harris",
      "Actor"
    ],
    [
      "Eric Bana",
      "Actor"
    ],
    [
      "Rosemarie DeWitt",
      "Actress"
    ],
    [
      "Kevin Kline",
      "Actor"
    ],
    [
      "Tadanobu Asano",
      "Actor"
    ],
    [
      "Joely Richardson",
      "Actress"
    ],
    [
      "Maggie Q",
      "Actress"
    ],
    [
      "Ray Winstone",
      "Actor"
    ],
    [
      "Jay Pharoah",
      "Actor"
    ],
    [
      "Milla Jovovich",
      "Actress"
    ],
    [
      "Kurt Russell",
      "Actor"
    ],
    [
      "Adam DeVine",
      "Actor"
    ],
    [
      "Cherry Jones",
      "Actress"
    ],
    [
      "Griffin Gluck",
      "Actor"
    ],
    [
      "Tony Jaa",
      "Actor"
    ],
    [
      "Julianne Nicholson",
      "Actress"
    ],
    [
      "Kenan Thompson",
      "Actor"
    ],
    [
      "Pilou Asbæk",
      "Actor"
    ],
    [
      "Will Patton",
      "Actor"
    ],
    [
      "Jack Lowden",
      "Actor"
    ],
    [
      "Whoopi Goldberg",
      "Actress"
    ],
    [
      "Yara Shahidi",
      "Actress"
    ],
    [
      "Cedric the Entertainer",
      "Actor"
    ],
    [
      "Julie Bowen",
      "Actress"
    ],
    [
      "Anna Faris",
      "Actress"
    ],
    [
      "Al Pacino",
      "Actor"
    ],
    [
      "Christopher Walken",
      "Actor"
    ],
    [
      "Jeremy Irons",
      "Actor"
    ],
    [
      "Cobie Smulders",
      "Actress"
    ],
    [
      "Ian McShane",
      "Actor"
    ],
    [
      "David Duchovny",
      "Actor"
    ],
    [
      "Radha Mitchell",
      "Actress"
    ],
    [
      "Bobby Moynihan",
      "Actor"
    ],
    [
      "Shiloh Fernandez",
      "Actor"
    ],
    [
      "Katherine Heigl",
      "Actress"
    ],
    [
      "Liev Schreiber",
      "Actor"
    ],
    [
      "Kerry Condon",
      "Actress"
    ],
    [
      "Callum Turner",
      "Actor"
    ],
    [
      "Drew Starkey",
      "Actor"
    ],
    [
      "Mike Faist",
      "Actor"
    ],
    [
      "Jonathan Bailey",
      "Actor"
    ],
    [
      "Bowen Yang",
      "Actor"
    ],
    [
      "Fred Hechinger",
      "Actor"
    ],
    [
      "Joseph Quinn",
      "Actor"
    ],
    [
      "Ebon Moss-Bachrach",
      "Actor"
    ],
    [
      "Lewis Pullman",
      "Actor"
    ],
    [
      "Wyatt Russell",
      "Actor"
    ],
    [
      "Hannah John-Kamen",
      "Actress"
    ],
    [
      "Sophie Thatcher",
      "Actress"
    ],
    [
      "Blair Underwood",
      "Actor"
    ],
    [
      "Yura Borisov",
      "Actor"
    ],
    [
      "Mark Eydelshteyn",
      "Actor"
    ],
    [
      "Karren Karagulian",
      "Actor"
    ],
    [
      "Monica Barbaro",
      "Actress"
    ],
    [
      "Isabella Rossellini",
      "Actress"
    ],
    [
      "Selton Mello",
      "Actor"
    ],
    [
      "Jeremy Strong",
      "Actor"
    ],
    [
      "Kieran Culkin",
      "Actor"
    ],
    [
      "Karla Sofía Gascón",
      "Actress"
    ],
    [
      "Emma Corrin",
      "Actress"
    ],
    [
      "Matthew Macfadyen",
      "Actor"
    ],
    [
      "Miles Caton",
      "Actor"
    ],
    [
      "Jayme Lawson",
      "Actress"
    ],
    [
      "Julia Garner",
      "Actress"
    ],
    [
      "Alden Ehrenreich",
      "Actor"
    ],
    [
      "Amy Madigan",
      "Actress"
    ],
    [
      "Mason Thames",
      "Actor"
    ],
    [
      "Nico Parker",
      "Actress"
    ],
    [
      "Owen Cooper",
      "Actor"
    ],
    [
      "Stephen Graham",
      "Actor"
    ],
    [
      "Erin Doherty",
      "Actress"
    ],
    [
      "Archie Madekwe",
      "Actor"
    ],
    [
      "Kit Connor",
      "Actor"
    ],
    [
      "Cosmo Jarvis",
      "Actor"
    ],
    [
      "Anna Sawai",
      "Actress"
    ],
    [
      "Ncuti Gatwa",
      "Actor"
    ],
    [
      "Bella Ramsey",
      "Actress"
    ],
    [
      "Gabriel LaBelle",
      "Actor"
    ],
    [
      "Cory Michael Smith",
      "Actor"
    ],
    [
      "Rachel Sennott",
      "Actress"
    ],
    [
      "Stellan Skarsgård",
      "Actor"
    ],
    [
      "Inga Ibsdotter Lilleaas",
      "Actress"
    ],
    [
      "Dakota Fanning",
      "Actress"
    ],
    [
      "Sadie Sink",
      "Actress"
    ],
    [
      "Maya Hawke",
      "Actress"
    ],
    [
      "Joe Keery",
      "Actor"
    ],
    [
      "Dacre Montgomery",
      "Actor"
    ],
    [
      "Dominic Sessa",
      "Actor"
    ],
    [
      "Tracee Ellis Ross",
      "Actress"
    ],
    [
      "Charles Melton",
      "Actor"
    ],
    [
      "Sandra Hüller",
      "Actress"
    ],
    [
      "Swann Arlaud",
      "Actor"
    ],
    [
      "Milo Machado-Graner",
      "Actor"
    ],
    [
      "Franz Rogowski",
      "Actor"
    ],
    [
      "Koji Yakusho",
      "Actor"
    ],
    [
      "Ryunosuke Kamiki",
      "Actor"
    ],
    [
      "Minami Hamabe",
      "Actress"
    ],
    [
      "Stephen McKinley Henderson",
      "Actor"
    ],
    [
      "Tantoo Cardinal",
      "Actress"
    ],
    [
      "Cara Jade Myers",
      "Actress"
    ],
    [
      "Norman Reedus",
      "Actor"
    ],
    [
      "Katy O'Brian",
      "Actress"
    ],
    [
      "Pom Klementieff",
      "Actress"
    ],
    [
      "Chukwudi Iwuji",
      "Actor"
    ],
    [
      "Daniela Melchior",
      "Actress"
    ],
    [
      "Dafne Keen",
      "Actress"
    ],
    [
      "Wesley Snipes",
      "Actor"
    ],
    [
      "Iman Vellani",
      "Actress"
    ],
    [
      "Letitia Wright",
      "Actress"
    ],
    [
      "Danai Gurira",
      "Actress"
    ],
    [
      "Tenoch Huerta",
      "Actor"
    ],
    [
      "Dominique Thorne",
      "Actress"
    ],
    [
      "Xochitl Gomez",
      "Actress"
    ],
    [
      "Joe Locke",
      "Actor"
    ],
    [
      "Patti LuPone",
      "Actress"
    ],
    [
      "Ethan Slater",
      "Actor"
    ],
    [
      "Eddie Murphy",
      "Actor"
    ],
    [
      "Mike Myers",
      "Actor"
    ],
    [
      "Ellen DeGeneres",
      "Actress"
    ],
    [
      "Billy Crystal",
      "Actor"
    ],
    [
      "John Ratzenberger",
      "Actor"
    ],
    [
      "Tara Strong",
      "Actress"
    ],
    [
      "Frank Welker",
      "Actor"
    ],
    [
      "Grey DeLisle",
      "Actress"
    ],
    [
      "Craig T. Nelson",
      "Actor"
    ],
    [
      "Holly Hunter",
      "Actress"
    ],
    [
      "Tom Kenny",
      "Actor"
    ],
    [
      "Nancy Cartwright",
      "Actress"
    ],
    [
      "Hank Azaria",
      "Actor"
    ],
    [
      "Dan Castellaneta",
      "Actor"
    ],
    [
      "John DiMaggio",
      "Actor"
    ],
    [
      "Billy West",
      "Actor"
    ],
    [
      "Jim Cummings",
      "Actor"
    ],
    [
      "Jonathan Groff",
      "Actor"
    ],
    [
      "Santino Fontana",
      "Actor"
    ],
    [
      "Brad Garrett",
      "Actor"
    ],
    [
      "Sam Elliott",
      "Actor"
    ],
    [
      "Jeff Bridges",
      "Actor"
    ],
    [
      "Val Kilmer",
      "Actor"
    ],
    [
      "Robert Duvall",
      "Actor"
    ],
    [
      "Gene Hackman",
      "Actor"
    ],
    [
      "Wes Studi",
      "Actor"
    ],
    [
      "Graham Greene",
      "Actor"
    ],
    [
      "Luke Grimes",
      "Actor"
    ],
    [
      "Cole Hauser",
      "Actor"
    ],
    [
      "Tim McGraw",
      "Actor"
    ],
    [
      "Kelly Reilly",
      "Actress"
    ],
    [
      "Zahn McClarnon",
      "Actor"
    ],
    [
      "Gil Birmingham",
      "Actor"
    ],
    [
      "Chaske Spencer",
      "Actor"
    ],
    [
      "Kiefer Sutherland",
      "Actor"
    ],
    [
      "Garret Dillahunt",
      "Actor"
    ],
    [
      "Chadwick Boseman",
      "Actor"
    ],
    [
      "Geena Davis",
      "Actress"
    ],
    [
      "Cuba Gooding Jr.",
      "Actor"
    ],
    [
      "Terrence Howard",
      "Actor"
    ],
    [
      "Wood Harris",
      "Actor"
    ],
    [
      "Kingsley Ben-Adir",
      "Actor"
    ],
    [
      "Rob Lowe",
      "Actor"
    ],
    [
      "Josh Hartnett",
      "Actor"
    ],
    [
      "Derek Luke",
      "Actor"
    ],
    [
      "Rob Brown",
      "Actor"
    ],
    [
      "Jeremy Pope",
      "Actor"
    ],
    [
      "Elisabeth Shue",
      "Actress"
    ],
    [
      "Seann William Scott",
      "Actor"
    ],
    [
      "Mario Lopez",
      "Actor"
    ],
    [
      "Quincy Isaiah",
      "Actor"
    ],
    [
      "Algee Smith",
      "Actor"
    ],
    [
      "Lucas Black",
      "Actor"
    ],
    [
      "Ginnifer Goodwin",
      "Actress"
    ],
    [
      "Ariana DeBose",
      "Actress"
    ],
    [
      "Lin-Manuel Miranda",
      "Actor"
    ],
    [
      "Kristin Chenoweth",
      "Actress"
    ],
    [
      "Lea Michele",
      "Actress"
    ],
    [
      "Barbra Streisand",
      "Actress"
    ],
    [
      "Julie Andrews",
      "Actress"
    ],
    [
      "John Travolta",
      "Actor"
    ],
    [
      "Jennifer Hudson",
      "Actress"
    ],
    [
      "Keala Settle",
      "Actress"
    ],
    [
      "Aaron Tveit",
      "Actor"
    ],
    [
      "Renee Elise Goldsberry",
      "Actress"
    ],
    [
      "Catherine Zeta-Jones",
      "Actress"
    ],
    [
      "Richard Gere",
      "Actor"
    ],
    [
      "Melissa Barrera",
      "Actress"
    ],
    [
      "John C. Reilly",
      "Actor"
    ],
    [
      "Catherine O'Hara",
      "Actress"
    ],
    [
      "Christine Baranski",
      "Actress"
    ],
    [
      "Jeremy Jordan",
      "Actor"
    ],
    [
      "Brittany Snow",
      "Actress"
    ],
    [
      "Skylar Astin",
      "Actor"
    ],
    [
      "Beanie Feldstein",
      "Actress"
    ],
    [
      "Ben Vereen",
      "Actor"
    ],
    [
      "Daniel Day-Lewis",
      "Actor"
    ],
    [
      "Renee Zellweger",
      "Actress"
    ],
    [
      "Philip Seymour Hoffman",
      "Actor"
    ],
    [
      "Ashton Kutcher",
      "Actor"
    ],
    [
      "Jonathan Rhys Meyers",
      "Actor"
    ],
    [
      "Julie Walters",
      "Actress"
    ],
    [
      "Andra Day",
      "Actress"
    ],
    [
      "Danielle Deadwyler",
      "Actress"
    ],
    [
      "Eli Goree",
      "Actor"
    ],
    [
      "Ricardo Darin",
      "Actor"
    ],
    [
      "David Harewood",
      "Actor"
    ],
    [
      "Tom Hulce",
      "Actor"
    ],
    [
      "Michael Caine",
      "Actor"
    ],
    [
      "Christopher Plummer",
      "Actor"
    ],
    [
      "David Suchet",
      "Actor"
    ],
    [
      "Gillian Anderson",
      "Actress"
    ],
    [
      "Don Johnson",
      "Actor"
    ],
    [
      "Madelyn Cline",
      "Actress"
    ],
    [
      "Audrey Tautou",
      "Actress"
    ],
    [
      "Joan Hickson",
      "Actress"
    ],
    [
      "Jeremy Brett",
      "Actor"
    ],
    [
      "Ciaran Hinds",
      "Actor"
    ],
    [
      "Ruth Negga",
      "Actress"
    ],
    [
      "Aidan Gillen",
      "Actor"
    ],
    [
      "Thomasin McKenzie",
      "Actress"
    ],
    [
      "Joe Pesci",
      "Actor"
    ],
    [
      "Ray Liotta",
      "Actor"
    ],
    [
      "James Caan",
      "Actor"
    ],
    [
      "Diane Keaton",
      "Actress"
    ],
    [
      "Harvey Keitel",
      "Actor"
    ],
    [
      "Tim Roth",
      "Actor"
    ],
    [
      "Bruce Willis",
      "Actor"
    ],
    [
      "Jack Nicholson",
      "Actor"
    ],
    [
      "Dennis Hopper",
      "Actor"
    ],
    [
      "Uma Thurman",
      "Actress"
    ],
    [
      "James Gandolfini",
      "Actor"
    ],
    [
      "Giancarlo Esposito",
      "Actor"
    ],
    [
      "Michael K. Williams",
      "Actor"
    ],
    [
      "Wendell Pierce",
      "Actor"
    ],
    [
      "Dominic West",
      "Actor"
    ],
    [
      "Lance Reddick",
      "Actor"
    ],
    [
      "Edie Falco",
      "Actress"
    ],
    [
      "Lorraine Bracco",
      "Actress"
    ],
    [
      "John Turturro",
      "Actor"
    ],
    [
      "Martin Sheen",
      "Actor"
    ],
    [
      "Trevante Rhodes",
      "Actor"
    ],
    [
      "Andre Holland",
      "Actor"
    ],
    [
      "Jonathan Banks",
      "Actor"
    ],
    [
      "Heath Ledger",
      "Actor"
    ],
    [
      "Tom Sizemore",
      "Actor"
    ],
    [
      "Adam Goldberg",
      "Actor"
    ],
    [
      "Giovanni Ribisi",
      "Actor"
    ],
    [
      "Jeremy Davies",
      "Actor"
    ],
    [
      "Adam Beach",
      "Actor"
    ],
    [
      "George MacKay",
      "Actor"
    ],
    [
      "Dean-Charles Chapman",
      "Actor"
    ],
    [
      "Fionn Whitehead",
      "Actor"
    ],
    [
      "Andrew Scott",
      "Actor"
    ],
    [
      "Rachel Weisz",
      "Actress"
    ],
    [
      "Melanie Laurent",
      "Actress"
    ],
    [
      "Charles Dance",
      "Actor"
    ],
    [
      "Matthew Goode",
      "Actor"
    ],
    [
      "Felix Kammerer",
      "Actor"
    ],
    [
      "Albrecht Schuch",
      "Actor"
    ],
    [
      "Ryan Phillippe",
      "Actor"
    ],
    [
      "Jesse Bradford",
      "Actor"
    ],
    [
      "Peter O'Toole",
      "Actor"
    ],
    [
      "Kirk Douglas",
      "Actor"
    ],
    [
      "Sean Bean",
      "Actor"
    ],
    [
      "Orlando Bloom",
      "Actor"
    ],
    [
      "Jim Caviezel",
      "Actor"
    ],
    [
      "Brian Cox",
      "Actor"
    ],
    [
      "Richard Harris",
      "Actor"
    ],
    [
      "Monica Bellucci",
      "Actress"
    ],
    [
      "Charlton Heston",
      "Actor"
    ],
    [
      "Omar Sharif",
      "Actor"
    ],
    [
      "Anthony Quinn",
      "Actor"
    ],
    [
      "Derek Jacobi",
      "Actor"
    ],
    [
      "Jean Simmons",
      "Actress"
    ],
    [
      "Sophie Marceau",
      "Actress"
    ],
    [
      "Oliver Reed",
      "Actor"
    ],
    [
      "Caroline Goodall",
      "Actress"
    ],
    [
      "Helen Hunt",
      "Actress"
    ],
    [
      "Bill Paxton",
      "Actor"
    ],
    [
      "Emmy Rossum",
      "Actress"
    ],
    [
      "Elijah Wood",
      "Actor"
    ],
    [
      "Carla Gugino",
      "Actress"
    ],
    [
      "George Kennedy",
      "Actor"
    ],
    [
      "Neve Campbell",
      "Actress"
    ],
    [
      "Amanda Peet",
      "Actress"
    ],
    [
      "Thandie Newton",
      "Actress"
    ],
    [
      "Ioan Gruffudd",
      "Actor"
    ],
    [
      "Téa Leoni",
      "Actress"
    ],
    [
      "Dash Mihok",
      "Actor"
    ],
    [
      "Ian Holm",
      "Actor"
    ],
    [
      "Philip Baker Hall",
      "Actor"
    ],
    [
      "Jack Lemmon",
      "Actor"
    ],
    [
      "Steve Martin",
      "Actor"
    ],
    [
      "Chevy Chase",
      "Actor"
    ],
    [
      "Dan Aykroyd",
      "Actor"
    ],
    [
      "Harold Ramis",
      "Actor"
    ],
    [
      "Christopher Guest",
      "Actor"
    ],
    [
      "Eugene Levy",
      "Actor"
    ],
    [
      "Parker Posey",
      "Actress"
    ],
    [
      "Jane Lynch",
      "Actress"
    ],
    [
      "Fred Willard",
      "Actor"
    ],
    [
      "Michael McKean",
      "Actor"
    ],
    [
      "Harry Shearer",
      "Actor"
    ],
    [
      "Larry David",
      "Actor"
    ],
    [
      "George C. Scott",
      "Actor"
    ],
    [
      "Martin Short",
      "Actor"
    ],
    [
      "Rick Moranis",
      "Actor"
    ],
    [
      "Bob Balaban",
      "Actor"
    ],
    [
      "John Michael Higgins",
      "Actor"
    ],
    [
      "Carrie Fisher",
      "Actress"
    ],
    [
      "Linda Hamilton",
      "Actress"
    ],
    [
      "Carrie-Anne Moss",
      "Actress"
    ],
    [
      "Michael Biehn",
      "Actor"
    ],
    [
      "Lance Henriksen",
      "Actor"
    ],
    [
      "Winona Ryder",
      "Actress"
    ],
    [
      "Hugo Weaving",
      "Actor"
    ],
    [
      "Billy Dee Williams",
      "Actor"
    ],
    [
      "James Earl Jones",
      "Actor"
    ],
    [
      "Anthony Daniels",
      "Actor"
    ],
    [
      "Ian McDiarmid",
      "Actor"
    ],
    [
      "Hayden Christensen",
      "Actor"
    ],
    [
      "Edward Furlong",
      "Actor"
    ],
    [
      "Paul Reiser",
      "Actor"
    ],
    [
      "Jada Pinkett Smith",
      "Actress"
    ],
    [
      "CCH Pounder",
      "Actress"
    ],
    [
      "Tom Hiddleston",
      "Actor"
    ],
    [
      "Paul Bettany",
      "Actor"
    ],
    [
      "Ezra Miller",
      "Actor"
    ],
    [
      "Ray Fisher",
      "Actor"
    ],
    [
      "Brandon Routh",
      "Actor"
    ],
    [
      "Tyler Hoechlin",
      "Actor"
    ],
    [
      "Melissa Benoist",
      "Actress"
    ],
    [
      "Grant Gustin",
      "Actor"
    ],
    [
      "Antje Traue",
      "Actress"
    ],
    [
      "Elena Anaya",
      "Actress"
    ],
    [
      "Robert Englund",
      "Actor"
    ],
    [
      "Heather Langenkamp",
      "Actress"
    ],
    [
      "Bruce Campbell",
      "Actor"
    ],
    [
      "Tony Todd",
      "Actor"
    ],
    [
      "Linda Blair",
      "Actress"
    ],
    [
      "Mia Farrow",
      "Actress"
    ],
    [
      "Sarah Michelle Gellar",
      "Actress"
    ],
    [
      "Courteney Cox",
      "Actress"
    ],
    [
      "Jessica Lange",
      "Actress"
    ],
    [
      "Evan Peters",
      "Actor"
    ],
    [
      "Taissa Farmiga",
      "Actress"
    ],
    [
      "Doug Bradley",
      "Actor"
    ],
    [
      "Kane Hodder",
      "Actor"
    ],
    [
      "Malcolm McDowell",
      "Actor"
    ],
    [
      "Sandra Oh",
      "Actress"
    ],
    [
      "Randall Park",
      "Actor"
    ],
    [
      "Constance Wu",
      "Actress"
    ],
    [
      "Juliette Binoche",
      "Actress"
    ],
    [
      "Tony Leung",
      "Actor"
    ],
    [
      "Chow Yun-fat",
      "Actor"
    ],
    [
      "Eva Green",
      "Actress"
    ],
    [
      "Vincent Cassel",
      "Actor"
    ],
    [
      "Jean Dujardin",
      "Actor"
    ],
    [
      "Kodi Smit-McPhee",
      "Actor"
    ],
    [
      "Abbie Cornish",
      "Actress"
    ],
    [
      "Merritt Wever",
      "Actress"
    ],
    [
      "Lou Diamond Phillips",
      "Actor"
    ],
    [
      "Keith Carradine",
      "Actor"
    ],
    [
      "Matthew Fox",
      "Actor"
    ],
    [
      "Amy Poehler",
      "Actress"
    ],
    [
      "Mindy Kaling",
      "Actress"
    ],
    [
      "Albert Brooks",
      "Actor"
    ],
    [
      "Rob Paulsen",
      "Actor"
    ],
    [
      "Tress MacNeille",
      "Actress"
    ],
    [
      "Maurice LaMarche",
      "Actor"
    ],
    [
      "Yeardley Smith",
      "Actress"
    ],
    [
      "Julie Kavner",
      "Actress"
    ],
    [
      "Humphrey Bogart",
      "Actor"
    ],
    [
      "James Stewart",
      "Actor"
    ],
    [
      "Cary Grant",
      "Actor"
    ],
    [
      "Katharine Hepburn",
      "Actress"
    ],
    [
      "Bette Davis",
      "Actress"
    ],
    [
      "Ingrid Bergman",
      "Actress"
    ],
    [
      "Audrey Hepburn",
      "Actress"
    ],
    [
      "Clark Gable",
      "Actor"
    ],
    [
      "Spencer Tracy",
      "Actor"
    ],
    [
      "James Cagney",
      "Actor"
    ],
    [
      "Henry Fonda",
      "Actor"
    ],
    [
      "Gregory Peck",
      "Actor"
    ],
    [
      "Gary Cooper",
      "Actor"
    ],
    [
      "Marlon Brando",
      "Actor"
    ],
    [
      "Marilyn Monroe",
      "Actress"
    ],
    [
      "Elizabeth Taylor",
      "Actress"
    ],
    [
      "Grace Kelly",
      "Actress"
    ],
    [
      "Joan Crawford",
      "Actress"
    ],
    [
      "Barbara Stanwyck",
      "Actress"
    ],
    [
      "Lauren Bacall",
      "Actress"
    ],
    [
      "Rita Hayworth",
      "Actress"
    ],
    [
      "Ava Gardner",
      "Actress"
    ],
    [
      "Judy Garland",
      "Actress"
    ],
    [
      "Fred Astaire",
      "Actor"
    ],
    [
      "Ginger Rogers",
      "Actress"
    ],
    [
      "Charlie Chaplin",
      "Actor"
    ],
    [
      "Buster Keaton",
      "Actor"
    ],
    [
      "John Wayne",
      "Actor"
    ],
    [
      "Burt Lancaster",
      "Actor"
    ],
    [
      "William Holden",
      "Actor"
    ],
    [
      "Paul Newman",
      "Actor"
    ],
    [
      "Steve McQueen",
      "Actor"
    ],
    [
      "Sidney Poitier",
      "Actor"
    ],
    [
      "Walter Matthau",
      "Actor"
    ],
    [
      "Peter Sellers",
      "Actor"
    ],
    [
      "Sophia Loren",
      "Actress"
    ],
    [
      "Catherine Deneuve",
      "Actress"
    ],
    [
      "Jean-Paul Belmondo",
      "Actor"
    ],
    [
      "Alain Delon",
      "Actor"
    ],
    [
      "Marcello Mastroianni",
      "Actor"
    ],
    [
      "Toshiro Mifune",
      "Actor"
    ],
    [
      "Max von Sydow",
      "Actor"
    ],
    [
      "Liv Ullmann",
      "Actress"
    ],
    [
      "Richard Burton",
      "Actor"
    ],
    [
      "Julie Christie",
      "Actress"
    ],
    [
      "Maggie Smith",
      "Actress"
    ],
    [
      "Sean Connery",
      "Actor"
    ],
    [
      "Roger Moore",
      "Actor"
    ],
    [
      "Patrick Stewart",
      "Actor"
    ],
    [
      "Christopher Lee",
      "Actor"
    ],
    [
      "Peter Cushing",
      "Actor"
    ],
    [
      "Vincent Price",
      "Actor"
    ],
    [
      "Boris Karloff",
      "Actor"
    ],
    [
      "Bela Lugosi",
      "Actor"
    ],
    [
      "Robert Mitchum",
      "Actor"
    ],
    [
      "Burt Reynolds",
      "Actor"
    ],
    [
      "Gene Wilder",
      "Actor"
    ],
    [
      "Richard Pryor",
      "Actor"
    ],
    [
      "Robin Williams",
      "Actor"
    ],
    [
      "Dustin Hoffman",
      "Actor"
    ],
    [
      "Warren Beatty",
      "Actor"
    ],
    [
      "Faye Dunaway",
      "Actress"
    ],
    [
      "Goldie Hawn",
      "Actress"
    ],
    [
      "Sally Field",
      "Actress"
    ],
    [
      "Sissy Spacek",
      "Actress"
    ],
    [
      "John Candy",
      "Actor"
    ],
    [
      "John Cleese",
      "Actor"
    ],
    [
      "Eric Idle",
      "Actor"
    ],
    [
      "Michael Palin",
      "Actor"
    ],
    [
      "Rowan Atkinson",
      "Actor"
    ],
    [
      "Montgomery Clift",
      "Actor"
    ],
    [
      "Rock Hudson",
      "Actor"
    ],
    [
      "Errol Flynn",
      "Actor"
    ],
    [
      "James Dean",
      "Actor"
    ],
    [
      "Gene Kelly",
      "Actor"
    ],
    [
      "Bing Crosby",
      "Actor"
    ],
    [
      "Groucho Marx",
      "Actor"
    ],
    [
      "Edward G. Robinson",
      "Actor"
    ],
    [
      "Peter Lorre",
      "Actor"
    ],
    [
      "Claude Rains",
      "Actor"
    ],
    [
      "Charles Laughton",
      "Actor"
    ],
    [
      "Laurence Olivier",
      "Actor"
    ],
    [
      "Alec Guinness",
      "Actor"
    ],
    [
      "David Niven",
      "Actor"
    ],
    [
      "Deborah Kerr",
      "Actress"
    ],
    [
      "Vivien Leigh",
      "Actress"
    ],
    [
      "Myrna Loy",
      "Actress"
    ],
    [
      "Claudette Colbert",
      "Actress"
    ],
    [
      "Doris Day",
      "Actress"
    ],
    [
      "Lana Turner",
      "Actress"
    ],
    [
      "Kim Novak",
      "Actress"
    ],
    [
      "Natalie Wood",
      "Actress"
    ],
    [
      "Janet Leigh",
      "Actress"
    ],
    [
      "Eva Marie Saint",
      "Actress"
    ],
    [
      "Joanne Woodward",
      "Actress"
    ],
    [
      "Anne Bancroft",
      "Actress"
    ],
    [
      "Shirley MacLaine",
      "Actress"
    ],
    [
      "Dorothy Dandridge",
      "Actress"
    ],
    [
      "Hattie McDaniel",
      "Actress"
    ],
    [
      "Anthony Perkins",
      "Actor"
    ],
    [
      "Rod Steiger",
      "Actor"
    ],
    [
      "Lee Marvin",
      "Actor"
    ],
    [
      "Charles Bronson",
      "Actor"
    ],
    [
      "James Coburn",
      "Actor"
    ],
    [
      "Eli Wallach",
      "Actor"
    ],
    [
      "Robert Redford",
      "Actor"
    ],
    [
      "Karl Malden",
      "Actor"
    ],
    [
      "Jason Robards",
      "Actor"
    ],
    [
      "Harry Dean Stanton",
      "Actor"
    ],
    [
      "Donald Sutherland",
      "Actor"
    ],
    [
      "Roy Scheider",
      "Actor"
    ],
    [
      "Richard Dreyfuss",
      "Actor"
    ],
    [
      "Robert Shaw",
      "Actor"
    ],
    [
      "Gena Rowlands",
      "Actress"
    ],
    [
      "Shelley Duvall",
      "Actress"
    ],
    [
      "Madeline Kahn",
      "Actress"
    ],
    [
      "Meg Ryan",
      "Actress"
    ],
    [
      "Kim Basinger",
      "Actress"
    ],
    [
      "Kathleen Turner",
      "Actress"
    ],
    [
      "Bette Midler",
      "Actress"
    ],
    [
      "Cher",
      "Actress"
    ],
    [
      "Patrick Swayze",
      "Actor"
    ],
    [
      "Matthew Broderick",
      "Actor"
    ],
    [
      "Molly Ringwald",
      "Actress"
    ],
    [
      "River Phoenix",
      "Actor"
    ],
    [
      "Christian Slater",
      "Actor"
    ],
    [
      "Kirsten Dunst",
      "Actress"
    ],
    [
      "Claire Danes",
      "Actress"
    ],
    [
      "Christina Ricci",
      "Actress"
    ],
    [
      "Paul Walker",
      "Actor"
    ],
    [
      "Donald Glover",
      "Actor"
    ],
    [
      "Gwyneth Paltrow",
      "Actress"
    ],
    [
      "Lucy Liu",
      "Actress"
    ],
    [
      "Hayley Atwell",
      "Actress"
    ],
    [
      "Clark Gregg",
      "Actor"
    ],
    [
      "Jacob Batalon",
      "Actor"
    ],
    [
      "Mads Mikkelsen",
      "Actor"
    ],
    [
      "Rachel Zegler",
      "Actress"
    ],
    [
      "Danielle Brooks",
      "Actress"
    ],
    [
      "Aaron Pierre",
      "Actor"
    ],
    [
      "Amandla Stenberg",
      "Actress"
    ],
    [
      "Camila Mendes",
      "Actress"
    ],
    [
      "Lili Reinhart",
      "Actress"
    ],
    [
      "Chase Stokes",
      "Actor"
    ],
    [
      "Maitreyi Ramakrishnan",
      "Actress"
    ],
    [
      "Walker Scobell",
      "Actor"
    ],
    [
      "Mason Gooding",
      "Actor"
    ],
    [
      "Jack Champion",
      "Actor"
    ],
    [
      "Maria Bakalova",
      "Actress"
    ],
    [
      "Naomi Scott",
      "Actress"
    ],
    [
      "Hannah Waddingham",
      "Actress"
    ],
    [
      "Oprah Winfrey",
      "Actress"
    ],
    [
      "Fantasia Barrino",
      "Actress"
    ],
    [
      "Billy Eichner",
      "Actor"
    ],
    [
      "Keith David",
      "Actor"
    ],
    [
      "Anika Noni Rose",
      "Actress"
    ],
    [
      "John Kani",
      "Actor"
    ],
    [
      "Christian Friedel",
      "Actor"
    ],
    [
      "Aimee Lou Wood",
      "Actress"
    ],
    [
      "Daryl McCormack",
      "Actor"
    ],
    [
      "Lee Byung-hun",
      "Actor"
    ],
    [
      "Choi Min-sik",
      "Actor"
    ],
    [
      "Maggie Cheung",
      "Actress"
    ],
    [
      "Fan Bingbing",
      "Actress"
    ],
    [
      "Irrfan Khan",
      "Actor"
    ],
    [
      "Nawazuddin Siddiqui",
      "Actor"
    ],
    [
      "Tabu",
      "Actress"
    ],
    [
      "Vidya Balan",
      "Actress"
    ],
    [
      "Aishwarya Rai Bachchan",
      "Actress"
    ],
    [
      "Ranveer Singh",
      "Actor"
    ],
    [
      "Martin Lawrence",
      "Actor"
    ],
    [
      "Chris Tucker",
      "Actor"
    ],
    [
      "Kerry Washington",
      "Actress"
    ],
    [
      "America Ferrera",
      "Actress"
    ],
    [
      "Timothy Dalton",
      "Actor"
    ],
    [
      "Naomi Ackie",
      "Actress"
    ],
    [
      "Lashana Lynch",
      "Actress"
    ],
    [
      "Blake Lively",
      "Actress"
    ],
    [
      "Helena Bonham Carter",
      "Actress"
    ],
    [
      "Hugh Grant",
      "Actor"
    ],
    [
      "Sharon Stone",
      "Actress"
    ],
    [
      "Tim Robbins",
      "Actor"
    ],
    [
      "Laura Linney",
      "Actress"
    ],
    [
      "Elliot Page",
      "Actor"
    ],
    [
      "James Hong",
      "Actor"
    ],
    [
      "Anil Kapoor",
      "Actor"
    ],
    [
      "Ben Whishaw",
      "Actor"
    ],
    [
      "Harry Styles",
      "Actor"
    ],
    [
      "Stephanie Hsu",
      "Actress"
    ],
    [
      "Esai Morales",
      "Actor"
    ],
    [
      "Emilia Clarke",
      "Actress"
    ],
    [
      "Kit Harington",
      "Actor"
    ],
    [
      "Sophie Turner",
      "Actress"
    ],
    [
      "Maisie Williams",
      "Actress"
    ],
    [
      "Lena Headey",
      "Actress"
    ],
    [
      "Natalie Dormer",
      "Actress"
    ],
    [
      "Sarah Snook",
      "Actress"
    ],
    [
      "Nicholas Braun",
      "Actor"
    ],
    [
      "Kaley Cuoco",
      "Actress"
    ],
    [
      "Jenna Fischer",
      "Actress"
    ],
    [
      "Ellie Kemper",
      "Actress"
    ],
    [
      "Aziz Ansari",
      "Actor"
    ],
    [
      "Adam Scott",
      "Actor"
    ],
    [
      "Penn Badgley",
      "Actor"
    ],
    [
      "Leighton Meester",
      "Actress"
    ],
    [
      "Danny Ramirez",
      "Actor"
    ],
    [
      "Manny Jacinto",
      "Actor"
    ],
    [
      "Hong Chau",
      "Actress"
    ],
    [
      "Lesley Manville",
      "Actress"
    ],
    [
      "Billy Zane",
      "Actor"
    ],
    [
      "Matthew Modine",
      "Actor"
    ],
    [
      "John Slattery",
      "Actor"
    ],
    [
      "William H. Macy",
      "Actor"
    ],
    [
      "Peter Stormare",
      "Actor"
    ],
    [
      "Karen Allen",
      "Actress"
    ],
    [
      "Tom Wilkinson",
      "Actor"
    ],
    [
      "Eric Roberts",
      "Actor"
    ],
    [
      "Wes Bentley",
      "Actor"
    ],
    [
      "Ashley Judd",
      "Actress"
    ],
    [
      "Jon Voight",
      "Actor"
    ],
    [
      "James Woods",
      "Actor"
    ],
    [
      "Ted Danson",
      "Actor"
    ],
    [
      "Nathan Fillion",
      "Actor"
    ],
    [
      "Gabriel Byrne",
      "Actor"
    ],
    [
      "Cristin Milioti",
      "Actress"
    ],
    [
      "Joanna Lumley",
      "Actress"
    ],
    [
      "Emily Mortimer",
      "Actress"
    ],
    [
      "John Hawkes",
      "Actor"
    ],
    [
      "Rhea Perlman",
      "Actress"
    ],
    [
      "Sean Astin",
      "Actor"
    ],
    [
      "Liv Tyler",
      "Actress"
    ],
    [
      "Alan Rickman",
      "Actor"
    ],
    [
      "Michael Gambon",
      "Actor"
    ],
    [
      "Robbie Coltrane",
      "Actor"
    ],
    [
      "Imelda Staunton",
      "Actress"
    ],
    [
      "Tom Felton",
      "Actor"
    ],
    [
      "Patricia Clarkson",
      "Actress"
    ],
    [
      "Lee Pace",
      "Actor"
    ],
    [
      "Joseph Fiennes",
      "Actor"
    ],
    [
      "Richard Madden",
      "Actor"
    ],
    [
      "Alfie Allen",
      "Actor"
    ],
    [
      "Gwendoline Christie",
      "Actress"
    ],
    [
      "Diana Rigg",
      "Actress"
    ],
    [
      "Lisa Kudrow",
      "Actress"
    ],
    [
      "Matt LeBlanc",
      "Actor"
    ],
    [
      "Matthew Perry",
      "Actor"
    ],
    [
      "David Schwimmer",
      "Actor"
    ],
    [
      "Sarah Jessica Parker",
      "Actress"
    ],
    [
      "Hugh Laurie",
      "Actor"
    ],
    [
      "Ellen Pompeo",
      "Actress"
    ],
    [
      "Jensen Ackles",
      "Actor"
    ],
    [
      "Jared Padalecki",
      "Actor"
    ],
    [
      "Nina Dobrev",
      "Actress"
    ],
    [
      "Nick Nolte",
      "Actor"
    ],
    [
      "Fiona Shaw",
      "Actress"
    ],
    [
      "Carl Weathers",
      "Actor"
    ],
    [
      "Katee Sackhoff",
      "Actress"
    ],
    [
      "Ming-Na Wen",
      "Actress"
    ],
    [
      "Temuera Morrison",
      "Actor"
    ],
    [
      "Charlotte Rampling",
      "Actress"
    ],
    [
      "Emma Mackey",
      "Actress"
    ],
    [
      "Ramy Youssef",
      "Actor"
    ],
    [
      "Andie MacDowell",
      "Actress"
    ],
    [
      "Patrick Dempsey",
      "Actor"
    ],
    [
      "John Rhys-Davies",
      "Actor"
    ],
    [
      "Miranda Otto",
      "Actress"
    ],
    [
      "David Wenham",
      "Actor"
    ],
    [
      "Brad Dourif",
      "Actor"
    ],
    [
      "John Noble",
      "Actor"
    ],
    [
      "Kat Dennings",
      "Actress"
    ],
    [
      "Rene Russo",
      "Actress"
    ],
    [
      "Jaimie Alexander",
      "Actress"
    ],
    [
      "Tatiana Maslany",
      "Actress"
    ],
    [
      "Alexis Bledel",
      "Actress"
    ],
    [
      "Anna Gunn",
      "Actress"
    ],
    [
      "Alan Ruck",
      "Actor"
    ],
    [
      "Brett Goldstein",
      "Actor"
    ],
    [
      "Kelly Marie Tran",
      "Actress"
    ],
    [
      "Thomas Brodie-Sangster",
      "Actor"
    ],
    [
      "Rosa Salazar",
      "Actress"
    ],
    [
      "Taylor Lautner",
      "Actor"
    ],
    [
      "Jason Alexander",
      "Actor"
    ],
    [
      "Jerry Seinfeld",
      "Actor"
    ],
    [
      "Kim Cattrall",
      "Actress"
    ],
    [
      "Kristin Davis",
      "Actress"
    ],
    [
      "Cynthia Nixon",
      "Actress"
    ],
    [
      "Jennifer Morrison",
      "Actress"
    ],
    [
      "Wentworth Miller",
      "Actor"
    ],
    [
      "Ian Somerhalder",
      "Actor"
    ],
    [
      "Paul Wesley",
      "Actor"
    ],
    [
      "Shahid Kapoor",
      "Actor"
    ],
    [
      "Katrina Kaif",
      "Actress"
    ],
    [
      "Anushka Sharma",
      "Actress"
    ],
    [
      "Vicky Kaushal",
      "Actor"
    ],
    [
      "Rajkummar Rao",
      "Actor"
    ],
    [
      "Ayushmann Khurrana",
      "Actor"
    ],
    [
      "Kartik Aaryan",
      "Actor"
    ],
    [
      "Kiara Advani",
      "Actress"
    ],
    [
      "Kriti Sanon",
      "Actress"
    ],
    [
      "Shraddha Kapoor",
      "Actress"
    ],
    [
      "Kangana Ranaut",
      "Actress"
    ],
    [
      "Taapsee Pannu",
      "Actress"
    ],
    [
      "Pankaj Tripathi",
      "Actor"
    ],
    [
      "Dulquer Salmaan",
      "Actor"
    ],
    [
      "Fahadh Faasil",
      "Actor"
    ],
    [
      "Nayanthara",
      "Actress"
    ],
    [
      "Vijay",
      "Actor"
    ],
    [
      "Suriya",
      "Actor"
    ],
    [
      "Mahesh Babu",
      "Actor"
    ],
    [
      "Yash",
      "Actor"
    ],
    [
      "Akshay Kumar",
      "Actor"
    ],
    [
      "Ajay Devgn",
      "Actor"
    ],
    [
      "Madhuri Dixit",
      "Actress"
    ],
    [
      "Kajol",
      "Actress"
    ],
    [
      "Rani Mukerji",
      "Actress"
    ],
    [
      "Preity Zinta",
      "Actress"
    ],
    [
      "Juhi Chawla",
      "Actress"
    ],
    [
      "Sridevi",
      "Actress"
    ],
    [
      "Hyun Bin",
      "Actor"
    ],
    [
      "Son Ye-jin",
      "Actress"
    ],
    [
      "Song Joong-ki",
      "Actor"
    ],
    [
      "Lee Min-ho",
      "Actor"
    ],
    [
      "Kim Soo-hyun",
      "Actor"
    ],
    [
      "Park Bo-gum",
      "Actor"
    ],
    [
      "Jun Ji-hyun",
      "Actress"
    ],
    [
      "Kim Tae-ri",
      "Actress"
    ],
    [
      "Han So-hee",
      "Actress"
    ],
    [
      "Jung Woo-sung",
      "Actor"
    ],
    [
      "Hwang Jung-min",
      "Actor"
    ],
    [
      "Ha Jung-woo",
      "Actor"
    ],
    [
      "Youn Yuh-jung",
      "Actress"
    ],
    [
      "Lee Sun-kyun",
      "Actor"
    ],
    [
      "Cho Yeo-jeong",
      "Actress"
    ],
    [
      "Choi Woo-shik",
      "Actor"
    ],
    [
      "Park So-dam",
      "Actress"
    ],
    [
      "Kim Go-eun",
      "Actress"
    ],
    [
      "Park Shin-hye",
      "Actress"
    ],
    [
      "Kim Ji-won",
      "Actress"
    ],
    [
      "Ahn Hyo-seop",
      "Actor"
    ],
    [
      "Ji Chang-wook",
      "Actor"
    ],
    [
      "Kim Woo-bin",
      "Actor"
    ],
    [
      "Jo Jung-suk",
      "Actor"
    ],
    [
      "IU",
      "Actress"
    ],
    [
      "Sofía Vergara",
      "Actress"
    ],
    [
      "Rodrigo Santoro",
      "Actor"
    ],
    [
      "Yalitza Aparicio",
      "Actress"
    ],
    [
      "Diego Boneta",
      "Actor"
    ],
    [
      "Stephanie Beatriz",
      "Actress"
    ],
    [
      "Tang Wei",
      "Actress"
    ],
    [
      "Zhou Xun",
      "Actress"
    ],
    [
      "Liu Yifei",
      "Actress"
    ],
    [
      "Wu Jing",
      "Actor"
    ],
    [
      "Huang Bo",
      "Actor"
    ],
    [
      "Shen Teng",
      "Actor"
    ],
    [
      "Jackson Yee",
      "Actor"
    ],
    [
      "Nikolaj Coster-Waldau",
      "Actor"
    ],
    [
      "Gustaf Skarsgård",
      "Actor"
    ],
    [
      "Adèle Exarchopoulos",
      "Actress"
    ],
    [
      "Tahar Rahim",
      "Actor"
    ],
    [
      "Phoebe Dynevor",
      "Actress"
    ],
    [
      "Regé-Jean Page",
      "Actor"
    ],
    [
      "Nicola Coughlan",
      "Actress"
    ],
    [
      "Luke Newton",
      "Actor"
    ],
    [
      "Nicholas Galitzine",
      "Actor"
    ],
    [
      "Simone Ashley",
      "Actress"
    ],
    [
      "Emma Myers",
      "Actress"
    ],
    [
      "Noah Schnapp",
      "Actor"
    ],
    [
      "Hari Nef",
      "Actress"
    ],
    [
      "Olivia DeJonge",
      "Actress"
    ],
    [
      "Cameron Monaghan",
      "Actor"
    ],
    [
      "Tobey Maguire",
      "Actor"
    ]
  ]
};
