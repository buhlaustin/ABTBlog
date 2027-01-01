// Real-world adaptation rights for the IP Marketplace.
// Listed only in the historical and foundation timelines, and only once the
// simulation year reaches the property's publication year. Prices are in
// thousands of dollars (gameplay estimates, not real option quotes).

export const marketCategories = [
  "Novels & series",
  "Comics & graphic novels",
  "Video games",
  "Stage",
  "Biography & non-fiction",
  "Classic franchises",
  "Anime & manga",
  "Television",
  "Tabletop & toys",
];

// title|type|hero|description|published|price|genre|holder|category|tier
const RAW = [
  "The Odyssey|Novel|Odysseus|Homer's epic of a ten-year voyage home after the Trojan War|-800|139|Drama|Public domain|Novels & series|pd",
  "Don Quixote|Novel|Don Quixote|A country gentleman rides out as a knight-errant with Sancho Panza|1605|177|Comedy|Public domain|Novels & series|pd",
  "Hamlet|Stage play|Hamlet|A Danish prince weighs revenge after his father's murder|1601|154|Drama|Public domain|Stage|pd",
  "Macbeth|Stage play|Macbeth|Ambition, prophecy and murder undo a Scottish general|1606|128|Thriller|Public domain|Stage|pd",
  "Romeo and Juliet|Stage play|Romeo|Two young lovers from feuding Veronese families|1597|114|Romance|Public domain|Stage|pd",
  "A Midsummer Night's Dream|Stage play|Puck|Lovers and actors stumble through an enchanted Athenian wood|1595|144|Fantasy|Public domain|Stage|pd",
  "Robinson Crusoe|Novel|Robinson Crusoe|A castaway builds a life on a remote island|1719|127|Drama|Public domain|Novels & series|pd",
  "Gulliver's Travels|Novel|Lemuel Gulliver|A ship's surgeon voyages among tiny and giant civilizations|1726|128|Fantasy|Public domain|Novels & series|pd",
  "Pride and Prejudice|Novel|Elizabeth Bennet|Wit, class and misunderstanding in Regency England|1813|59|Romance|Public domain|Novels & series|pd",
  "Frankenstein|Novel|Victor Frankenstein|A scientist creates life and is haunted by his creation|1818|159|Horror|Public domain|Novels & series|pd",
  "The Legend of Sleepy Hollow|Novel|Ichabod Crane|A schoolmaster is pursued by the Headless Horseman|1820|59|Horror|Public domain|Novels & series|pd",
  "The Last of the Mohicans|Novel|Hawkeye|Frontier scouts and sisters caught in the French and Indian War|1826|161|Action|Public domain|Novels & series|pd",
  "The Hunchback of Notre-Dame|Novel|Quasimodo|The bell-ringer of Notre-Dame and the outcasts of medieval Paris|1831|125|Drama|Public domain|Novels & series|pd",
  "Oliver Twist|Novel|Oliver Twist|An orphan falls in with a gang of London pickpockets|1838|64|Drama|Public domain|Novels & series|pd",
  "A Christmas Carol|Novel|Ebenezer Scrooge|A miser is visited by three spirits on Christmas Eve|1843|143|Fantasy|Public domain|Novels & series|pd",
  "The Three Musketeers|Novel|d'Artagnan|A young Gascon joins three royal musketeers in Paris|1844|71|Action|Public domain|Novels & series|pd",
  "The Count of Monte Cristo|Novel|Edmond Dantès|A wrongly imprisoned sailor escapes and plots an elaborate revenge|1844|165|Drama|Public domain|Novels & series|pd",
  "Jane Eyre|Novel|Jane Eyre|A governess falls for her brooding employer at Thornfield Hall|1847|80|Romance|Public domain|Novels & series|pd",
  "Wuthering Heights|Novel|Heathcliff|A destructive passion plays out across the Yorkshire moors|1847|174|Drama|Public domain|Novels & series|pd",
  "The Scarlet Letter|Novel|Hester Prynne|Sin, shame and redemption in Puritan Boston|1850|197|Drama|Public domain|Novels & series|pd",
  "Moby-Dick|Novel|Captain Ahab|A captain's obsessive hunt for a white whale|1851|54|Drama|Public domain|Novels & series|pd",
  "Twenty Thousand Leagues Under the Sea|Novel|Captain Nemo|A naturalist is held aboard the submarine Nautilus|1870|185|Sci-Fi|Public domain|Novels & series|pd",
  "Journey to the Center of the Earth|Novel|Professor Lidenbrock|An expedition descends into a subterranean world|1864|188|Sci-Fi|Public domain|Novels & series|pd",
  "Around the World in Eighty Days|Novel|Phileas Fogg|A gentleman bets he can circle the globe in eighty days|1872|148|Comedy|Public domain|Novels & series|pd",
  "Little Women|Novel|Jo March|Four sisters grow up in Civil War-era New England|1868|154|Drama|Public domain|Novels & series|pd",
  "The Adventures of Tom Sawyer|Novel|Tom Sawyer|A mischievous boy along the Mississippi River|1876|139|Comedy|Public domain|Novels & series|pd",
  "Adventures of Huckleberry Finn|Novel|Huckleberry Finn|A boy and an escaped man raft down the Mississippi|1884|95|Drama|Public domain|Novels & series|pd",
  "Treasure Island|Novel|Jim Hawkins|A cabin boy, a map and the pirate Long John Silver|1883|117|Action|Public domain|Novels & series|pd",
  "King Solomon's Mines|Novel|Allan Quatermain|An expedition searches for a lost African diamond mine|1885|64|Action|Public domain|Novels & series|pd",
  "Strange Case of Dr Jekyll and Mr Hyde|Novel|Dr. Jekyll|A London doctor splits his respectable self from a violent alter ego|1886|183|Horror|Public domain|Novels & series|pd",
  "Sherlock Holmes|Character|Sherlock Holmes|The consulting detective of Baker Street and Dr. Watson|1887|93|Thriller|Public domain|Novels & series|pd",
  "The Picture of Dorian Gray|Novel|Dorian Gray|A portrait bears the corruption of a beautiful young man|1890|83|Horror|Public domain|Novels & series|pd",
  "The Importance of Being Earnest|Stage play|Jack Worthing|A comedy of mistaken identity and Victorian manners|1895|76|Comedy|Public domain|Stage|pd",
  "The Time Machine|Novel|The Time Traveller|An inventor travels to a far-future Earth|1895|136|Sci-Fi|Public domain|Novels & series|pd",
  "Dracula|Novel|Count Dracula|A Transylvanian vampire comes to England|1897|118|Horror|Public domain|Novels & series|pd",
  "The Invisible Man|Novel|Griffin|A scientist turns invisible and descends into terror|1897|164|Sci-Fi|Public domain|Novels & series|pd",
  "The War of the Worlds|Novel|The Narrator|Martians invade Victorian England|1898|185|Sci-Fi|Public domain|Novels & series|pd",
  "The Turn of the Screw|Novel|The Governess|A governess believes her charges are haunted|1898|90|Horror|Public domain|Novels & series|pd",
  "The Wizard of Oz|Novel|Dorothy|A Kansas girl journeys through the Land of Oz|1900|179|Fantasy|Public domain|Novels & series|pd",
  "The Call of the Wild|Novel|Buck|A domesticated dog returns to the wild in the Klondike|1903|55|Drama|Public domain|Novels & series|pd",
  "The Scarlet Pimpernel|Novel|Sir Percy Blakeney|An English aristocrat secretly rescues French nobles|1905|61|Action|Public domain|Novels & series|pd",
  "Anne of Green Gables|Novel|Anne Shirley|An imaginative orphan finds a home on Prince Edward Island|1908|109|Drama|Public domain|Novels & series|pd",
  "The Wind in the Willows|Novel|Mr. Toad|Riverbank animals and Toad's reckless adventures|1908|104|Animation|Public domain|Novels & series|pd",
  "The Phantom of the Opera|Novel|Erik|A masked composer haunts the Paris Opera House|1910|125|Drama|Public domain|Novels & series|pd",
  "Peter Pan|Stage play|Peter Pan|A boy who never grows up takes the Darling children to Neverland|1904|77|Fantasy|Public domain|Stage|pd",
  "The Secret Garden|Novel|Mary Lennox|A lonely girl discovers a hidden garden and heals a household|1911|196|Drama|Public domain|Novels & series|pd",
  "Tarzan|Novel|Tarzan|A boy raised by apes becomes lord of the jungle|1912|57|Action|Public domain|Classic franchises|pd",
  "John Carter|Book series|John Carter|A Civil War veteran is transported to Barsoom|1912|167|Sci-Fi|Public domain|Classic franchises|pd",
  "The Lost World|Novel|Professor Challenger|Explorers find living dinosaurs on a South American plateau|1912|135|Sci-Fi|Public domain|Novels & series|pd",
  "Pygmalion|Stage play|Eliza Doolittle|A phonetics professor wagers he can transform a flower girl|1913|86|Comedy|Public domain|Stage|pd",
  "The Prisoner of Zenda|Novel|Rudolf Rassendyll|An Englishman impersonates a kidnapped king|1894|141|Action|Public domain|Novels & series|pd",
  "Crime and Punishment|Novel|Rodion Raskolnikov|A destitute student commits murder and unravels under guilt|1866|60|Thriller|Public domain|Novels & series|pd",
  "Les Misérables|Novel|Jean Valjean|An ex-convict seeks redemption while pursued by Inspector Javert|1862|71|Drama|Public domain|Novels & series|pd",
  "Alice in Wonderland|Novel|Alice|A girl falls into a surreal underground world|1865|128|Fantasy|Public domain|Novels & series|pd",
  "Zorro|Character|Zorro|A masked swordsman defends the oppressed in colonial California|1919|2185|Action|Zorro Productions|Classic franchises|classic",
  "Felix the Cat|Character|Felix|The silent-era cartoon cat and his bag of tricks|1919|715|Animation|DreamWorks Animation|Classic franchises|classic",
  "Popeye|Character|Popeye|The spinach-powered sailor and Olive Oyl|1929|1719|Animation|King Features|Classic franchises|classic",
  "Buck Rogers|Dormant franchise|Buck Rogers|A pilot awakens centuries later in a space-faring future|1928|2155|Sci-Fi|Dille Family Trust|Classic franchises|classic",
  "The Shadow|Character|The Shadow|A pulp vigilante who knows what evil lurks in the hearts of men|1930|306|Thriller|Condé Nast|Classic franchises|classic",
  "Betty Boop|Character|Betty Boop|The jazz-age cartoon star|1930|1987|Animation|Fleischer Studios heirs|Classic franchises|classic",
  "Dick Tracy|Comic book|Dick Tracy|A square-jawed detective battles grotesque criminals|1931|2265|Thriller|Tribune Content Agency|Classic franchises|classic",
  "Conan the Barbarian|Character|Conan|A Cimmerian warrior in the Hyborian Age|1932|5940|Fantasy|Cabinet Entertainment|Classic franchises|mid",
  "Doc Savage|Dormant franchise|Doc Savage|The bronze adventurer and his team of specialists|1933|1722|Action|Advance Magazine Publishers|Classic franchises|classic",
  "King Kong|Dormant franchise|King Kong|The giant ape brought from Skull Island to New York|1933|35391|Action|Warner Bros. / Universal|Classic franchises|major",
  "The Lone Ranger|Dormant franchise|The Lone Ranger|A masked lawman and Tonto ride the Old West|1933|998|Action|Classic Media|Classic franchises|mid",
  "Flash Gordon|Dormant franchise|Flash Gordon|A polo player battles Ming the Merciless on Mongo|1934|10709|Sci-Fi|King Features|Classic franchises|mid",
  "The Phantom|Comic book|The Phantom|The ghost who walks, a jungle hero in a purple suit|1936|2026|Action|King Features|Classic franchises|classic",
  "Prince Valiant|Comic book|Prince Valiant|A knight of the Round Table in a sweeping illustrated epic|1937|1289|Fantasy|King Features|Classic franchises|classic",
  "The Hobbit|Novel|Bilbo Baggins|A hobbit joins dwarves on a quest to reclaim a mountain|1937|32795|Fantasy|Tolkien Estate|Novels & series|blockbuster",
  "Superman|Comic universe|Superman|Film-rights package including Superman, Supergirl, Lois Lane, Lex Luthor and General Zod|1938|250000|Superhero|DC / Warner Bros.|Comics & graphic novels|blockbuster",
  "Batman|Comic universe|Batman|Film-rights package including Batman, the Joker, Catwoman, Robin, Nightwing, the Penguin and the Riddler|1939|350000|Superhero|DC / Warner Bros.|Comics & graphic novels|blockbuster",
  "The Great Gatsby|Novel|Jay Gatsby|A mysterious millionaire pursues a lost love in the Jazz Age|1925|11832|Drama|Scribner|Novels & series|mid",
  "The Maltese Falcon|Novel|Sam Spade|A private detective is drawn into a hunt for a jeweled falcon|1930|11024|Thriller|Hammett Estate|Novels & series|mid",
  "Brave New World|Novel|Bernard Marx|A engineered future society trades freedom for stability|1932|5412|Sci-Fi|Huxley Estate|Novels & series|mid",
  "Gone with the Wind|Novel|Scarlett O'Hara|Love and survival in the Civil War South|1936|4017|Drama|Mitchell Estate|Novels & series|mid",
  "Wonder Woman|Comic universe|Wonder Woman|Film-rights package including Wonder Woman, Steve Trevor, Hippolyta and Cheetah|1941|32270|Superhero|DC / Warner Bros.|Comics & graphic novels|blockbuster",
  "The Little Prince|Novel|The Little Prince|A pilot meets a young prince from a tiny asteroid|1943|8220|Fantasy|Gallimard|Novels & series|mid",
  "Animal Farm|Novel|Napoleon|Farm animals revolt and recreate the tyranny they overthrew|1945|4226|Drama|Orwell Estate|Novels & series|mid",
  "A Streetcar Named Desire|Stage play|Blanche DuBois|A fading Southern belle clashes with her brother-in-law|1947|934|Drama|Williams Estate|Stage|indie",
  "Nineteen Eighty-Four|Novel|Winston Smith|A man resists a totalitarian surveillance state|1949|9268|Sci-Fi|Orwell Estate|Novels & series|major",
  "Death of a Salesman|Stage play|Willy Loman|An aging salesman confronts the collapse of his dreams|1949|2002|Drama|Miller Estate|Stage|indie",
  "The Chronicles of Narnia|Book series|Lucy Pevensie|Children enter Narnia through a wardrobe and meet Aslan|1950|36030|Fantasy|C. S. Lewis Company|Novels & series|blockbuster",
  "Foundation|Book series|Hari Seldon|Psychohistory predicts the fall of a galactic empire|1951|63886|Sci-Fi|Asimov Estate|Novels & series|major",
  "The Catcher in the Rye|Novel|Holden Caulfield|A teenager wanders New York after being expelled|1951|11053|Drama|Salinger Estate|Novels & series|mid",
  "Astro Boy|Dormant franchise|Astro Boy|A robot boy with a human heart|1952|11792|Animation|Tezuka Productions|Classic franchises|mid",
  "Fahrenheit 451|Novel|Guy Montag|A fireman who burns books begins to question his world|1953|7268|Sci-Fi|Bradbury Estate|Novels & series|mid",
  "Waiting for Godot|Stage play|Vladimir|Two men wait endlessly for someone who never arrives|1953|336|Drama|Beckett Estate|Stage|indie",
  "The Crucible|Stage play|John Proctor|The Salem witch trials as a study of mass hysteria|1953|1775|Drama|Miller Estate|Stage|indie",
  "Lord of the Flies|Novel|Ralph|Boys stranded on an island descend into savagery|1954|10390|Drama|Golding Estate|Novels & series|mid",
  "The Lord of the Rings|Book series|Frodo Baggins|A hobbit carries a corrupting ring to Mount Doom|1954|300000|Fantasy|Tolkien Estate / Middle-earth Enterprises|Novels & series|blockbuster",
  "Godzilla|Dormant franchise|Godzilla|A prehistoric monster awakened by nuclear testing|1954|7503|Action|Toho|Classic franchises|major",
  "12 Angry Men|Stage play|Juror 8|One juror holds out against a guilty verdict|1954|2228|Drama|Rose Estate|Stage|indie",
  "Cat on a Hot Tin Roof|Stage play|Brick Pollitt|A Southern family gathers around a dying patriarch|1955|494|Drama|Williams Estate|Stage|indie",
  "Invasion of the Body Snatchers|Novel|Miles Bennell|Townspeople are replaced by emotionless duplicates|1955|1573|Horror|Finney Estate|Novels & series|indie",
  "The Ten Commandments|Biography|Moses|Biblical epic source traditions around the Exodus|1956|417|Drama|Public domain tradition|Biography & non-fiction|indie",
  "Long Day's Journey Into Night|Stage play|James Tyrone|A family unravels over one long day|1956|654|Drama|O'Neill Estate|Stage|indie",
  "Starship Troopers|Novel|Johnny Rico|Mobile infantry fight an interstellar war against arachnids|1959|4099|Sci-Fi|Heinlein Estate|Novels & series|major",
  "To Kill a Mockingbird|Novel|Scout Finch|A lawyer defends a Black man in Depression-era Alabama|1960|10711|Drama|Lee Estate|Novels & series|mid",
  "Stranger in a Strange Land|Novel|Valentine Michael Smith|A human raised on Mars returns to Earth|1961|6322|Sci-Fi|Heinlein Estate|Novels & series|mid",
  "Fantastic Four|Comic universe|Reed Richards|Film-rights package including the Fantastic Four, Silver Surfer, Galactus and Doctor Doom|1961|120000|Superhero|Marvel|Comics & graphic novels|blockbuster",
  "A Clockwork Orange|Novel|Alex|A violent youth is subjected to experimental conditioning|1962|13572|Thriller|Burgess Estate|Novels & series|mid",
  "One Flew Over the Cuckoo's Nest|Novel|Randle McMurphy|A rebel patient challenges a tyrannical nurse|1962|14231|Drama|Kesey Estate|Novels & series|mid",
  "Who's Afraid of Virginia Woolf?|Stage play|Martha|A married couple's vicious night of games|1962|920|Drama|Albee Estate|Stage|indie",
  "Spider-Man|Comic universe|Peter Parker|Separate film-rights package including Spider-Man (Peter Parker), Miles Morales and the Spider-Verse, Venom, Carnage, Morbius, Kraven, Green Goblin and Doctor Octopus|1962|300000|Superhero|Sony / Columbia Pictures|Comics & graphic novels|blockbuster",
  "Barbarella|Graphic novel|Barbarella|A space-age heroine on psychedelic adventures|1962|434|Sci-Fi|Dargaud|Comics & graphic novels|indie",
  "X-Men|Comic universe|Professor X|Film-rights package including all X-Men, Wolverine, Deadpool and the New Mutants|1963|250000|Superhero|Marvel|Comics & graphic novels|blockbuster",
  "The Avengers|Comic universe|Captain America|Mega film-rights package including Iron Man, Captain America, Thor, Hulk, Black Widow, Hawkeye, Ant-Man, Doctor Strange, Black Panther, Captain Marvel, Shang-Chi, Scarlet Witch and Vision|1963|350000|Superhero|Marvel|Comics & graphic novels|blockbuster",
  "Doctor Who|Dormant franchise|The Doctor|A time-traveling Time Lord in the TARDIS|1963|10789|Sci-Fi|BBC|Classic franchises|major",
  "Planet of the Apes|Novel|Pierre Boulle's traveler|Astronauts land on a world ruled by intelligent apes|1963|7187|Sci-Fi|Boulle Estate|Novels & series|major",
  "Dune|Book series|Paul Atreides|Noble houses battle for the desert planet Arrakis|1965|61476|Sci-Fi|Herbert Estate|Novels & series|blockbuster",
  "In Cold Blood|Biography|Perry Smith|A nonfiction account of a Kansas family murder|1966|12592|Thriller|Capote Estate|Biography & non-fiction|mid",
  "Ultraman|Dormant franchise|Ultraman|A giant hero defends Earth from kaiju|1966|10358|Action|Tsuburaya Productions|Classic franchises|mid",
  "Do Androids Dream of Electric Sheep?|Novel|Rick Deckard|A bounty hunter tracks rogue androids|1968|5414|Sci-Fi|Dick Estate|Novels & series|major",
  "2001: A Space Odyssey|Novel|David Bowman|A mysterious monolith guides human evolution|1968|12523|Sci-Fi|Clarke Estate|Novels & series|major",
  "Speed Racer|Dormant franchise|Speed Racer|A young racer and the Mach 5|1967|5522|Action|Tatsunoko Production|Classic franchises|mid",
  "Slaughterhouse-Five|Novel|Billy Pilgrim|A soldier becomes unstuck in time|1969|3532|Drama|Vonnegut Estate|Novels & series|mid",
  "The Left Hand of Darkness|Novel|Genly Ai|An envoy visits a world of ambisexual people|1969|1291|Sci-Fi|Le Guin Estate|Novels & series|indie",
  "The Godfather|Novel|Michael Corleone|A crime family draws its reluctant son into the business|1969|3274|Thriller|Puzo Estate|Novels & series|major",
  "Guardians of the Galaxy|Comic universe|Star-Lord|Separate film-rights package covering Star-Lord, Gamora, Drax, Rocket, Groot and the rest of the Guardians|1969|60000|Superhero|Marvel|Comics & graphic novels|major",
  "Lone Wolf and Cub|Graphic novel|Ogami Itto|A disgraced executioner wanders feudal Japan with his son|1970|11121|Action|Koike / Kojima estates|Anime & manga|mid",
  "The Andromeda Strain|Novel|Dr. Jeremy Stone|Scientists race to contain an extraterrestrial microbe|1969|8620|Thriller|Crichton Estate|Novels & series|mid",
  "Blade|Comic book|Blade|A half-vampire hunter of the undead, in a standalone film-rights package|1973|35000|Horror|Marvel|Comics & graphic novels|major",
  "Daredevil|Comic book|Daredevil|Film-rights package including Daredevil and Elektra|1964|40000|Superhero|Marvel|Comics & graphic novels|major",
  "Ghost Rider|Comic book|Ghost Rider|Film-rights package for the Spirit of Vengeance|1972|28000|Superhero|Marvel|Comics & graphic novels|major",
  "The Punisher|Comic book|Frank Castle|Film-rights package for the vigilante Frank Castle|1974|25000|Action|Marvel|Comics & graphic novels|major",
  "Eternals|Comic book|Sersi|Separate film-rights package for the immortal Eternals|1976|30000|Superhero|Marvel|Comics & graphic novels|major",
  "Jaws|Novel|Chief Brody|A great white shark terrorizes a beach town|1974|10084|Thriller|Benchley Estate|Novels & series|major",
  "Carrie|Novel|Carrie White|A bullied girl with telekinetic powers takes revenge|1974|14401|Horror|King Estate|Novels & series|mid",
  "Helter Skelter|Biography|Vincent Bugliosi|The prosecution of the Manson family|1974|820|Thriller|Bugliosi Estate|Biography & non-fiction|indie",
  "Interview with the Vampire|Book series|Louis|A vampire recounts two centuries of immortal life|1976|13257|Horror|Rice Estate|Novels & series|major",
  "The Shining|Novel|Jack Torrance|A writer caretakes an isolated hotel haunted by evil|1977|3719|Horror|King Estate|Novels & series|major",
  "The Stand|Novel|Stu Redman|Survivors of a plague face a demonic force|1978|5789|Horror|King Estate|Novels & series|major",
  "Battlestar Galactica|Dormant franchise|Commander Adama|Humanity's survivors flee the Cylons|1978|13799|Sci-Fi|Universal|Classic franchises|major",
  "The Hitchhiker's Guide to the Galaxy|Book series|Arthur Dent|An ordinary man is swept across the galaxy|1979|12614|Comedy|Adams Estate|Novels & series|major",
  "The Right Stuff|Biography|Chuck Yeager|Test pilots and the first American astronauts|1979|4434|Drama|Wolfe Estate|Biography & non-fiction|mid",
  "Sweeney Todd|Stage play|Sweeney Todd|A vengeful barber and a pie-making accomplice|1979|1310|Horror|Music Theatre International|Stage|indie",
  "The Bourne Identity|Book series|Jason Bourne|An amnesiac assassin uncovers his past|1980|7331|Thriller|Ludlum Estate|Novels & series|major",
  "The Dark Crystal|Dormant franchise|Jen|Gelflings seek to heal a divided crystal|1982|3907|Fantasy|Jim Henson Company|Classic franchises|mid",
  "V for Vendetta|Graphic novel|V|A masked anarchist fights a fascist Britain|1982|11430|Thriller|DC|Comics & graphic novels|major",
  "Akira|Graphic novel|Kaneda|Biker gangs and psychic children in neo-Tokyo|1982|14355|Sci-Fi|Kodansha|Anime & manga|major",
  "Masters of the Universe|Dormant franchise|He-Man|The most powerful man in the universe defends Eternia|1982|12851|Fantasy|Mattel|Classic franchises|major",
  "Neuromancer|Novel|Case|A washed-up hacker is hired for a job in cyberspace|1984|7717|Sci-Fi|Gibson|Novels & series|major",
  "Blood Meridian|Novel|The Kid|A teenage runaway joins a scalp-hunting gang|1985|4986|Drama|McCarthy Estate|Novels & series|mid",
  "Ender's Game|Book series|Ender Wiggin|A child prodigy is trained to command an interstellar war|1985|12263|Sci-Fi|Card|Novels & series|major",
  "The Handmaid's Tale|Novel|Offred|A woman survives in a theocratic republic|1985|7573|Drama|Atwood|Novels & series|major",
  "Thundercats|Dormant franchise|Lion-O|Exiled cat-like warriors defend Third Earth|1985|7417|Animation|Warner Bros.|Classic franchises|mid",
  "Watchmen|Graphic novel|Rorschach|Masked vigilantes uncover a conspiracy in an alternate 1985|1986|12444|Superhero|DC|Comics & graphic novels|major",
  "The Dark Knight Returns|Graphic novel|Batman|An aging Batman returns to a brutal Gotham|1986|7905|Superhero|DC|Comics & graphic novels|major",
  "The Legend of Zelda|Video game|Link|A hero quests across Hyrule to rescue Princess Zelda|1986|250000|Fantasy|Nintendo|Video games|blockbuster",
  "Super Mario|Video game|Mario|A plumber rescues a princess across the Mushroom Kingdom|1985|300000|Animation|Nintendo|Video games|blockbuster",
  "Metroid|Video game|Samus Aran|A bounty hunter explores alien worlds|1986|32976|Sci-Fi|Nintendo|Video games|major",
  "Castlevania|Video game|Simon Belmont|Vampire hunters battle Dracula's castle|1986|10012|Horror|Konami|Video games|major",
  "Dragon Ball|Graphic novel|Goku|A martial artist seeks the Dragon Balls|1984|31447|Action|Shueisha / Toei|Anime & manga|blockbuster",
  "Teenage Mutant Ninja Turtles|Comic book|Leonardo|Four mutated turtles fight crime in New York|1984|6115|Action|Paramount|Comics & graphic novels|major",
  "Voltron|Dormant franchise|Keith|Pilots combine robot lions into a giant defender|1984|11162|Animation|World Events Productions|Classic franchises|mid",
  "Final Fantasy|Video game|Cloud|Warriors of light across many worlds|1987|51687|Fantasy|Square Enix|Video games|blockbuster",
  "Street Fighter|Video game|Ryu|World warriors compete in global tournaments|1987|9396|Action|Capcom|Video games|major",
  "The Silence of the Lambs|Novel|Clarice Starling|An FBI trainee seeks a killer with a cannibal's help|1988|12805|Thriller|Harris Estate|Novels & series|major",
  "Hyperion|Book series|The Consul|Pilgrims tell their stories en route to the Time Tombs|1989|14432|Sci-Fi|Simmons|Novels & series|major",
  "Sandman|Graphic novel|Dream|The lord of dreams and his Endless siblings|1989|13636|Fantasy|DC|Comics & graphic novels|major",
  "Ghost in the Shell|Graphic novel|Major Motoko Kusanagi|A cyborg officer hunts a hacker in a networked future|1989|8055|Sci-Fi|Kodansha|Anime & manga|major",
  "Berserk|Graphic novel|Guts|A lone swordsman in a brutal dark-fantasy world|1989|7204|Fantasy|Hakusensha|Anime & manga|major",
  "The Little Mermaid|Dormant franchise|Ariel|A mermaid princess longs for the human world|1989|6987|Animation|Disney|Classic franchises|major",
  "Prince of Persia|Video game|The Prince|A prince races to save a princess and a kingdom|1989|8736|Action|Ubisoft|Video games|major",
  "The Crow|Graphic novel|Eric Draven|A murdered musician returns to avenge his fiancée|1989|14141|Action|Top Cow / Crowvision|Comics & graphic novels|mid",
  "Jurassic Park|Novel|Dr. Alan Grant|Cloned dinosaurs escape on a theme-park island|1990|63124|Sci-Fi|Crichton Estate|Novels & series|blockbuster",
  "Friday Night Lights|Biography|Permian Panthers|A Texas high school football season|1990|1641|Drama|Bissinger|Biography & non-fiction|indie",
  "American Psycho|Novel|Patrick Bateman|A Wall Street yuppie's violent double life|1991|5805|Thriller|Ellis|Novels & series|mid",
  "Bone|Graphic novel|Fone Bone|Cousins lost in a valley of dragons and rat creatures|1991|9008|Fantasy|Jeff Smith|Comics & graphic novels|mid",
  "Sin City|Graphic novel|Marv|Hard-boiled crime stories in Basin City|1991|11159|Thriller|Frank Miller|Comics & graphic novels|major",
  "Sonic the Hedgehog|Video game|Sonic|A speedy hedgehog battles Dr. Robotnik|1991|41407|Animation|Sega|Video games|blockbuster",
  "Angels in America|Stage play|Prior Walter|AIDS, politics and prophecy in 1980s New York|1991|695|Drama|Kushner|Stage|indie",
  "Snow Crash|Novel|Hiro Protagonist|A hacker-courier confronts a virtual-reality virus|1992|7063|Sci-Fi|Stephenson|Novels & series|mid",
  "Spawn|Comic book|Spawn|A murdered soldier returns as a hellspawn|1992|10876|Superhero|Todd McFarlane|Comics & graphic novels|major",
  "Mortal Kombat|Video game|Liu Kang|Martial artists fight in a tournament between realms|1992|6655|Action|Warner Bros.|Video games|major",
  "The Secret History|Novel|Richard Papen|A classics student is drawn into a murder among elites|1992|8983|Thriller|Tartt|Novels & series|mid",
  "Hellboy|Comic book|Hellboy|A demon raised by humans investigates the occult|1993|11690|Fantasy|Mike Mignola / Dark Horse|Comics & graphic novels|major",
  "Doom|Video game|Doomguy|A marine battles demons from Hell|1993|6605|Action|id Software / ZeniMax|Video games|major",
  "The Witcher|Book series|Geralt of Rivia|A monster hunter navigates war and destiny|1993|9609|Fantasy|Sapkowski / CD Projekt|Novels & series|major",
  "Power Rangers|Dormant franchise|Red Ranger|Teenagers morph into heroes against alien threats|1993|10309|Action|Hasbro|Classic franchises|major",
  "Lost Moon|Biography|Jim Lovell|The Apollo 13 mission and its fight to return home|1994|13156|Drama|Lovell|Biography & non-fiction|mid",
  "His Dark Materials|Book series|Lyra Belacqua|A girl travels between worlds with her dæmon|1995|12326|Fantasy|Pullman|Novels & series|major",
  "Preacher|Comic book|Jesse Custer|A preacher possessed by Genesis hunts God across America|1995|7664|Fantasy|DC|Comics & graphic novels|major",
  "A Song of Ice and Fire|Book series|Jon Snow|Noble houses contend for the Iron Throne|1996|42511|Fantasy|Martin|Novels & series|blockbuster",
  "Fight Club|Novel|The Narrator|An insomniac and a soap salesman found an underground club|1996|12162|Thriller|Palahniuk|Novels & series|mid",
  "Resident Evil|Video game|Jill Valentine|Survivors fight a viral outbreak in a mansion|1996|11178|Horror|Capcom|Video games|major",
  "Tomb Raider|Video game|Lara Croft|An archaeologist raids ancient tombs|1996|12616|Action|Crystal Dynamics|Video games|major",
  "Pokémon|Video game|Ash|Trainers collect and battle creatures|1996|350000|Animation|Nintendo / Creatures / Game Freak|Video games|blockbuster",
  "Into the Wild|Biography|Christopher McCandless|A young man journeys into the Alaskan wilderness|1996|1588|Drama|Krakauer|Biography & non-fiction|indie",
  "Harry Potter|Book series|Harry Potter|A boy wizard attends Hogwarts|1997|400000|Fantasy|Rowling / Warner Bros.|Novels & series|blockbuster",
  "One Piece|Graphic novel|Monkey D. Luffy|A pirate crew searches for the ultimate treasure|1997|25317|Action|Shueisha / Toei|Anime & manga|blockbuster",
  "The Perfect Storm|Biography|Billy Tyne|A fishing crew caught in a historic storm|1997|2252|Drama|Junger|Biography & non-fiction|indie",
  "Into Thin Air|Biography|Jon Krakauer|A deadly season on Mount Everest|1997|2257|Drama|Krakauer|Biography & non-fiction|indie",
  "Metal Gear|Video game|Solid Snake|Solid Snake and Big Boss in stealth missions and Cold War conspiracies|1987|13751|Action|Konami|Video games|major",
  "Half-Life|Video game|Gordon Freeman|A physicist survives an alien invasion at Black Mesa|1998|9746|Sci-Fi|Valve|Video games|major",
  "300|Graphic novel|Leonidas|The Spartans' last stand at Thermopylae|1998|8595|Action|Frank Miller / Dark Horse|Comics & graphic novels|mid",
  "A Beautiful Mind|Biography|John Nash|The mathematician who battled schizophrenia|1998|2293|Drama|Nasar|Biography & non-fiction|indie",
  "Seabiscuit|Biography|Seabiscuit|An unlikely racehorse and Depression-era America|1999|13788|Drama|Hillenbrand|Biography & non-fiction|mid",
  "Black Hawk Down|Biography|Task Force Ranger|The 1993 Battle of Mogadishu|1999|9181|Action|Bowden|Biography & non-fiction|mid",
  "Silent Hill|Video game|Harry Mason|A father searches a fog-shrouded town for his daughter|1999|6862|Horror|Konami|Video games|major",
  "Naruto|Graphic novel|Naruto Uzumaki|A young ninja strives to become village leader|1999|55585|Action|Shueisha|Anime & manga|blockbuster",
  "Deus Ex|Video game|JC Denton|A nano-augmented agent uncovers conspiracies|2000|8107|Sci-Fi|Eidos|Video games|major",
  "Persepolis|Graphic novel|Marjane Satrapi|A girl grows up during the Iranian Revolution|2000|2381|Drama|Satrapi|Comics & graphic novels|indie",
  "Life of Pi|Novel|Pi Patel|A boy survives at sea with a Bengal tiger|2001|10220|Drama|Martel|Novels & series|mid",
  "Halo|Video game|Master Chief|A super-soldier defends humanity from the Covenant|2001|48704|Sci-Fi|Xbox Game Studios|Video games|blockbuster",
  "Grand Theft Auto|Video game|Claude|Open-world crime across Liberty City, Vice City and San Andreas|1997|300000|Thriller|Rockstar Games|Video games|major",
  "Fullmetal Alchemist|Graphic novel|Edward Elric|Brothers seek the Philosopher's Stone|2001|9605|Fantasy|Square Enix / Bones|Anime & manga|major",
  "Y: The Last Man|Comic book|Yorick Brown|The last man on Earth after a plague kills every male mammal|2002|8747|Sci-Fi|DC|Comics & graphic novels|major",
  "Fables|Comic book|Bigby Wolf|Fairy-tale characters living in exile in New York|2002|10053|Fantasy|DC|Comics & graphic novels|mid",
  "Kingdom Hearts|Video game|Sora|A boy wields a key-shaped weapon across Disney worlds|2002|14380|Fantasy|Square Enix / Disney|Video games|major",
  "The Kite Runner|Novel|Amir|Friendship and betrayal in Afghanistan|2003|12422|Drama|Hosseini|Novels & series|mid",
  "The Da Vinci Code|Novel|Robert Langdon|A symbologist unravels a religious conspiracy|2003|6500|Thriller|Brown|Novels & series|major",
  "The Walking Dead|Comic book|Rick Grimes|Survivors endure a zombie apocalypse|2003|4686|Horror|Image Comics / Skybound|Comics & graphic novels|major",
  "Invincible|Comic book|Mark Grayson|A teenager inherits his father's superpowers|2003|6884|Superhero|Image Comics / Skybound|Comics & graphic novels|major",
  "Moneyball|Biography|Billy Beane|How data changed baseball|2003|6224|Drama|Lewis|Biography & non-fiction|mid",
  "Wicked|Stage play|Elphaba|The untold story of the witches of Oz|2003|7968|Fantasy|Universal / Schwartz|Stage|major",
  "The Devil in the White City|Biography|H. H. Holmes|A serial killer at the 1893 Chicago World's Fair|2003|13901|Thriller|Larson|Biography & non-fiction|mid",
  "The Girl with the Dragon Tattoo|Book series|Lisbeth Salander|A journalist and a hacker investigate a disappearance|2005|10704|Thriller|Norstedts / Larsson Estate|Novels & series|major",
  "Scott Pilgrim|Graphic novel|Scott Pilgrim|A slacker fights his girlfriend's seven evil exes|2004|13693|Comedy|Oni Press|Comics & graphic novels|mid",
  "God of War|Video game|Kratos|A Spartan warrior battles the gods of Olympus|2005|69377|Action|Sony Interactive Entertainment|Video games|blockbuster",
  "Shadow of the Colossus|Video game|Wander|A young man slays colossi to revive a girl|2005|6663|Fantasy|Sony Interactive Entertainment|Video games|major",
  "American Prometheus|Biography|J. Robert Oppenheimer|The life of the father of the atomic bomb|2005|3319|Drama|Bird / Sherwin|Biography & non-fiction|mid",
  "Team of Rivals|Biography|Abraham Lincoln|Lincoln and the rivals he brought into his cabinet|2005|5718|Drama|Goodwin|Biography & non-fiction|mid",
  "The Road|Novel|The Man|A father and son cross a burned America|2006|7854|Drama|McCarthy Estate|Novels & series|mid",
  "World War Z|Novel|The Interviewer|An oral history of a global zombie war|2006|13129|Horror|Brooks|Novels & series|major",
  "Mistborn|Book series|Vin|A street thief joins a crew to overthrow a tyrant|2006|11215|Fantasy|Sanderson|Novels & series|major",
  "The First Law|Book series|Logen Ninefingers|Grimdark wars among barbarians, inquisitors and magi|2006|8497|Fantasy|Abercrombie|Novels & series|major",
  "The Lies of Locke Lamora|Book series|Locke Lamora|Gentleman thieves con the nobles of Camorr|2006|5157|Fantasy|Lynch|Novels & series|mid",
  "The Blind Side|Biography|Michael Oher|A homeless teen becomes an NFL prospect|2006|1586|Drama|Lewis|Biography & non-fiction|indie",
  "Portal|Video game|Chell|A test subject escapes an AI with a portal gun|2007|10597|Sci-Fi|Valve|Video games|major",
  "BioShock|Video game|Jack|A man discovers the underwater city of Rapture|2007|9437|Sci-Fi|2K|Video games|major",
  "Assassin's Creed|Video game|Ezio Auditore|Assassins relive ancestral memories across history|2007|23712|Action|Ubisoft|Video games|blockbuster",
  "Mass Effect|Video game|Commander Shepard|A commander unites the galaxy against an ancient threat|2007|31131|Sci-Fi|Electronic Arts|Video games|blockbuster",
  "Uncharted|Video game|Nathan Drake|A treasure hunter chases lost cities|2007|8593|Action|Sony Interactive Entertainment|Video games|major",
  "The Umbrella Academy|Comic book|Number Five|Adopted superpowered siblings reunite|2007|12401|Superhero|Dark Horse|Comics & graphic novels|major",
  "Lone Survivor|Biography|Marcus Luttrell|A Navy SEAL's survival in Afghanistan|2007|1867|Action|Luttrell|Biography & non-fiction|indie",
  "August: Osage County|Stage play|Violet Weston|A dysfunctional family gathers after a disappearance|2007|572|Drama|Letts|Stage|indie",
  "The Hunger Games|Book series|Katniss Everdeen|Tributes fight to the death in a televised arena|2008|57624|Sci-Fi|Collins|Novels & series|blockbuster",
  "The Three-Body Problem|Book series|Wang Miao|Humanity makes contact with a distant civilization|2008|14050|Sci-Fi|Liu Cixin|Novels & series|major",
  "Locke & Key|Comic book|Tyler Locke|Siblings discover magical keys in their ancestral home|2008|8288|Fantasy|IDW|Comics & graphic novels|mid",
  "Kick-Ass|Comic book|Kick-Ass|A teenager becomes a real-life superhero|2008|7771|Action|Millar / Romita Jr.|Comics & graphic novels|mid",
  "The Name of the Wind|Book series|Kvothe|A legendary figure recounts his rise|2007|13252|Fantasy|Rothfuss|Novels & series|major",
  "The Accidental Billionaires|Biography|Mark Zuckerberg|The founding and lawsuits behind Facebook|2009|4907|Drama|Mezrich|Biography & non-fiction|mid",
  "Attack on Titan|Graphic novel|Eren Yeager|Humanity shelters behind walls from giant Titans|2009|10395|Action|Kodansha|Anime & manga|major",
  "Borderlands|Video game|Vault Hunters|Treasure hunters on the planet Pandora|2009|3413|Action|2K|Video games|major",
  "Unbroken|Biography|Louis Zamperini|An Olympian survives a plane crash and POW camps|2010|5530|Drama|Hillenbrand|Biography & non-fiction|mid",
  "The Immortal Life of Henrietta Lacks|Biography|Henrietta Lacks|The woman whose cells transformed medicine|2010|6941|Drama|Skloot|Biography & non-fiction|mid",
  "The Big Short|Biography|Michael Burry|Investors who bet against the housing market|2010|3215|Drama|Lewis|Biography & non-fiction|mid",
  "Red Dead|Video game|John Marston|Outlaws and gunslingers at the end of the American frontier|2004|27912|Action|Rockstar Games|Video games|blockbuster",
  "Alan Wake|Video game|Alan Wake|A writer trapped in a town where stories come true|2010|3305|Thriller|Remedy Entertainment|Video games|major",
  "The Martian|Novel|Mark Watney|An astronaut is stranded alone on Mars|2011|12464|Sci-Fi|Weir|Novels & series|major",
  "Ready Player One|Novel|Wade Watts|A teen hunts an Easter egg inside a virtual universe|2011|4888|Sci-Fi|Cline|Novels & series|major",
  "Steve Jobs|Biography|Steve Jobs|The life of Apple's co-founder|2011|7244|Drama|Isaacson|Biography & non-fiction|mid",
  "Dark Souls|Video game|The Chosen Undead|A cursed warrior in a dying kingdom|2011|10118|Fantasy|Bandai Namco|Video games|major",
  "The Book of Mormon|Stage play|Elder Price|Missionaries in Uganda|2011|5630|Comedy|Book of Mormon LLC|Stage|mid",
  "Saga|Graphic novel|Alana|Two soldiers from warring worlds flee with their child|2012|4136|Sci-Fi|Image Comics|Comics & graphic novels|major",
  "Gone Girl|Novel|Amy Dunne|A marriage unravels after a wife's disappearance|2012|11150|Thriller|Flynn|Novels & series|major",
  "The Fault in Our Stars|Novel|Hazel Grace Lancaster|Two teenagers with cancer fall in love|2012|6040|Romance|Green|Novels & series|mid",
  "American Sniper|Biography|Chris Kyle|A Navy SEAL's tours in Iraq|2012|13720|Action|Kyle|Biography & non-fiction|mid",
  "The Last of Us|Video game|Joel|A smuggler escorts a girl across a ruined America|2013|61518|Drama|Sony Interactive Entertainment|Video games|blockbuster",
  "East of West|Comic book|Death|The Four Horsemen in a dystopian alternate America|2013|3573|Sci-Fi|Image Comics|Comics & graphic novels|mid",
  "Lazarus|Comic book|Forever Carlyle|A family's enforcer in a future of haves and have-nots|2013|6337|Sci-Fi|Image Comics|Comics & graphic novels|mid",
  "The Boys in the Boat|Biography|Joe Rantz|The 1936 Olympic rowing team|2013|8500|Drama|Brown|Biography & non-fiction|mid",
  "I Am Malala|Biography|Malala Yousafzai|A girl shot for advocating education|2013|1286|Drama|Yousafzai|Biography & non-fiction|indie",
  "Come From Away|Stage play|Beverley Bass|Newfoundland towns host stranded passengers after 9/11|2013|1940|Drama|Come From Away|Stage|indie",
  "Station Eleven|Novel|Kirsten Raymonde|A traveling troupe performs Shakespeare after a pandemic|2014|8369|Drama|Mandel|Novels & series|mid",
  "Red Rising|Book series|Darrow|A lowborn miner infiltrates a ruling caste on Mars|2014|4510|Sci-Fi|Brown|Novels & series|major",
  "Black Hammer|Comic book|Black Hammer|Golden-age heroes trapped in a mysterious town|2014|12382|Superhero|Dark Horse|Comics & graphic novels|mid",
  "Five Nights at Freddy's|Video game|Mike Schmidt|A night guard survives haunted animatronics|2014|13561|Horror|Scott Cawthon / Blumhouse|Video games|major",
  "Just Mercy|Biography|Bryan Stevenson|A lawyer fights wrongful convictions|2014|4646|Drama|Stevenson|Biography & non-fiction|mid",
  "All the Light We Cannot See|Novel|Marie-Laure|A blind French girl and a German soldier in World War II|2014|10686|Drama|Doerr|Novels & series|mid",
  "Monstress|Graphic novel|Maika Halfwolf|A girl bonded to a monster in a matriarchal fantasy Asia|2015|8660|Fantasy|Image Comics|Comics & graphic novels|mid",
  "Paper Girls|Comic book|Erin Tieng|Newspaper delivery girls caught in a time war|2015|5867|Sci-Fi|Image Comics|Comics & graphic novels|mid",
  "Nimona|Graphic novel|Nimona|A shapeshifter sidekick and a villain|2015|7862|Fantasy|Ball|Comics & graphic novels|mid",
  "Bloodborne|Video game|The Hunter|A hunter battles a plague in gothic Yharnam|2015|11369|Horror|Sony Interactive Entertainment|Video games|major",
  "Life is Strange|Video game|Max Caulfield|A student rewinds time to save her town|2015|10302|Drama|Square Enix|Video games|mid",
  "Undertale|Video game|Frisk|A child falls into a world of monsters|2015|3657|Fantasy|Toby Fox|Video games|mid",
  "The Wright Brothers|Biography|Wilbur Wright|The brothers who invented flight|2015|1663|Drama|McCullough|Biography & non-fiction|indie",
  "Hamilton|Stage play|Alexander Hamilton|The founding father told through hip-hop|2015|5324|Drama|Hamilton Uptown|Stage|major",
  "Dear Evan Hansen|Stage play|Evan Hansen|A teenager's lie spirals after a classmate's death|2015|11929|Drama|Dear Evan Hansen|Stage|mid",
  "Hidden Figures|Biography|Katherine Johnson|Black women mathematicians at NASA|2016|3787|Drama|Shetterly|Biography & non-fiction|mid",
  "Demon Slayer|Graphic novel|Tanjiro Kamado|A boy becomes a demon slayer to save his sister|2016|3378|Action|Shueisha|Anime & manga|major",
  "Heartstopper|Graphic novel|Charlie Spring|Two boys fall in love at school|2016|5888|Drama|Oseman|Comics & graphic novels|mid",
  "Hadestown|Stage play|Orpheus|Orpheus and Eurydice in a Depression-era underworld|2016|11903|Fantasy|Hadestown|Stage|mid",
  "Radium Girls|Biography|Grace Fryer|Factory workers poisoned by radium paint|2016|1193|Drama|Moore|Biography & non-fiction|indie",
  "Horizon|Video game|Aloy|Aloy uncovers the fall of the old world ruled by machines|2017|24000|Sci-Fi|Sony Interactive Entertainment|Video games|major",
  "NieR|Video game|2B|Androids, replicants and machines in a far-future Earth|2010|7461|Sci-Fi|Square Enix|Video games|major",
  "Hollow Knight|Video game|The Knight|A silent vessel explores a fallen insect kingdom|2017|4434|Fantasy|Team Cherry|Video games|mid",
  "Cuphead|Video game|Cuphead|A deal with the devil paid in soul contracts|2017|12233|Animation|Studio MDHR|Video games|mid",
  "Killers of the Flower Moon|Biography|Mollie Burkhart|Murders of Osage Nation members for oil wealth|2017|8970|Thriller|Grann|Biography & non-fiction|mid",
  "Circe|Novel|Circe|The witch of Aiaia claims her own myth|2018|4335|Fantasy|Miller|Novels & series|mid",
  "Where the Crawdads Sing|Novel|Kya Clark|A marsh girl accused of murder|2018|8211|Drama|Owens|Novels & series|mid",
  "Bad Blood|Biography|Elizabeth Holmes|The rise and fall of Theranos|2018|8600|Thriller|Carreyrou|Biography & non-fiction|mid",
  "Educated|Biography|Tara Westover|A woman raised off the grid earns a doctorate|2018|14380|Drama|Westover|Biography & non-fiction|mid",
  "Detroit: Become Human|Video game|Connor|Androids seek freedom in a near-future Detroit|2018|9499|Sci-Fi|Quantic Dream|Video games|major",
  "Lore Olympus|Graphic novel|Persephone|Hades and Persephone reimagined|2018|5972|Fantasy|Smythe|Comics & graphic novels|mid",
  "Control|Video game|Jesse Faden|A director enters a shifting federal bureau|2019|12115|Sci-Fi|Remedy Entertainment|Video games|major",
  "Disco Elysium|Video game|Harrier Du Bois|An amnesiac detective investigates a murder|2019|9732|Thriller|ZA/UM|Video games|mid",
  "Death Stranding|Video game|Sam Porter Bridges|A courier reconnects a fractured America|2019|4838|Sci-Fi|Kojima Productions|Video games|major",
  "Outer Wilds|Video game|The Hatchling|An astronaut explores a solar system stuck in a time loop|2019|3659|Sci-Fi|Annapurna Interactive|Video games|mid",
  "Ghost of Tsushima|Video game|Jin Sakai|A samurai defends Tsushima from Mongol invasion|2020|13009|Action|Sony Interactive Entertainment|Video games|major",
  "Hades|Video game|Zagreus|The son of Hades fights out of the underworld|2020|8339|Fantasy|Supergiant Games|Video games|mid",
  "Cyberpunk|Video game|V|Mercenaries and megacorps in the neon sprawl of Night City|1988|13954|Sci-Fi|CD Projekt|Video games|major",
  "Piranesi|Novel|Piranesi|A man explores an infinite house of statues and tides|2020|1680|Fantasy|Clarke|Novels & series|indie",
  "Project Hail Mary|Novel|Ryland Grace|A lone astronaut wakes with a mission to save Earth|2021|5374|Sci-Fi|Weir|Novels & series|major",
  "Klara and the Sun|Novel|Klara|An artificial friend observes human love|2021|9212|Sci-Fi|Ishiguro|Novels & series|mid",
  "Returnal|Video game|Selene|An astronaut trapped in a time loop on an alien planet|2021|3974|Sci-Fi|Sony Interactive Entertainment|Video games|mid",
  "Elden Ring|Video game|The Tarnished|A tarnished warrior seeks to become Elden Lord|2022|58427|Fantasy|Bandai Namco / FromSoftware|Video games|blockbuster",
  "Stray|Video game|The Cat|A stray cat navigates a robot city|2022|4726|Sci-Fi|Annapurna Interactive|Video games|mid",
  "Tomorrow, and Tomorrow, and Tomorrow|Novel|Sam Masur|Two friends build games and a life together|2022|5935|Drama|Zevin|Novels & series|mid",
  "Babel|Novel|Robin Swift|Translation, empire and magic at Oxford|2022|13494|Fantasy|Kuang|Novels & series|mid",
  "Fourth Wing|Book series|Violet Sorrengail|A scribe enters a deadly dragon-rider war college|2023|7500|Fantasy|Yarros|Novels & series|major",
  "Baldur's Gate|Video game|Tav|Adventurers, mind flayers and the god of murder on the Sword Coast|1998|9870|Fantasy|Larian Studios|Video games|major",
  "Black Myth: Wukong|Video game|The Destined One|A monkey warrior follows the journey to the West|2024|3376|Fantasy|Game Science|Video games|major",
  "James|Novel|Jim|Huckleberry Finn retold from Jim's perspective|2024|11745|Drama|Everett|Novels & series|mid",
  "The Ministry of Time|Novel|The Narrator|A civil servant is assigned to a time-traveling officer|2024|2030|Sci-Fi|Bradley|Novels & series|indie",
  "Catch Me If You Can|Biography|Frank Abagnale|A young con artist pursued by the FBI|1980|14399|Comedy|Abagnale|Biography & non-fiction|mid",
  "Angela's Ashes|Biography|Frank McCourt|A childhood of poverty in Limerick|1996|1796|Drama|McCourt Estate|Biography & non-fiction|indie",
  "The Glass Castle|Biography|Jeannette Walls|A memoir of an unconventional, impoverished family|2005|990|Drama|Walls|Biography & non-fiction|indie",
  "Born a Crime|Biography|Trevor Noah|Growing up mixed-race under apartheid|2016|1769|Comedy|Noah|Biography & non-fiction|indie",
  "Shoe Dog|Biography|Phil Knight|The founding of Nike|2016|1097|Drama|Knight|Biography & non-fiction|indie",
  "Glengarry Glen Ross|Stage play|Shelley Levene|Desperate real-estate salesmen compete|1983|604|Drama|Mamet|Stage|indie",
  "Chicago|Stage play|Roxie Hart|Murder, celebrity and jazz-age justice|1975|12197|Comedy|Theatrical Rights Worldwide|Stage|mid",
  "Our Town|Stage play|Emily Webb|Life and death in a small American town|1938|2054|Drama|Wilder Estate|Stage|indie",
  "Beowulf|Novel|Beowulf|A Geatish hero battles Grendel, Grendel's mother and a dragon|1000|119|Fantasy|Public domain|Novels & series|pd",
  "The Iliad|Novel|Achilles|The wrath of Achilles in the final year of the Trojan War| -750|88|Action|Public domain|Novels & series|pd",
  "Journey to the West|Novel|Sun Wukong|The Monkey King escorts a monk to retrieve scriptures|1592|74|Fantasy|Public domain|Novels & series|pd",
  "One Thousand and One Nights|Book series|Scheherazade|Scheherazade tells stories to survive a thousand nights|1706|79|Fantasy|Public domain|Novels & series|pd",
  "Justice League|Comic universe|Superman|Team-up package for the Justice League ensemble: Cyborg, Martian Manhunter, Hawkgirl and league crossovers (Batman, Superman and Wonder Woman are sold as their own packages)|1960|4500000|Superhero|DC / Warner Bros.|Comics & graphic novels|blockbuster",
  "The Flash|Comic universe|Barry Allen|Film-rights package including Barry Allen, Wally West, Kid Flash and the Reverse-Flash|1940|450000|Superhero|DC / Warner Bros.|Comics & graphic novels|blockbuster",
  "Green Lantern|Comic universe|Hal Jordan|Film-rights package including Hal Jordan, John Stewart, the Green Lantern Corps and Sinestro|1940|350000|Superhero|DC / Warner Bros.|Comics & graphic novels|major",
  "Aquaman|Comic universe|Aquaman|Film-rights package including Aquaman, Mera and the kingdoms of Atlantis|1941|300000|Superhero|DC / Warner Bros.|Comics & graphic novels|major",
  "Teen Titans|Comic universe|Robin|Film-rights package including the Teen Titans: Robin, Starfire, Raven, Beast Boy and Cyborg|1964|150000|Superhero|DC / Warner Bros.|Comics & graphic novels|major",
  "Cowboy Bebop|Graphic novel|Spike Spiegel|A crew of bounty hunters drift through the solar system|1997|45000|Sci-Fi|Sunrise|Anime & manga|major",
  "Neon Genesis Evangelion|Graphic novel|Shinji Ikari|Teen pilots defend Tokyo-3 from Angels in giant mechs|1995|60000|Sci-Fi|Khara / Gainax|Anime & manga|major",
  "Death Note|Graphic novel|Light Yagami|A student finds a notebook that kills anyone whose name is written in it|2003|40000|Thriller|Shueisha|Anime & manga|major",
  "Jujutsu Kaisen|Graphic novel|Yuji Itadori|A student swallows a cursed finger and joins sorcerers battling curses|2018|55000|Action|Shueisha / MAPPA|Anime & manga|major",
  "Chainsaw Man|Graphic novel|Denji|A debt-ridden devil hunter fuses with his chainsaw devil dog|2018|30000|Action|Shueisha / MAPPA|Anime & manga|major",
  "Dungeons & Dragons|Dormant franchise|The Dungeon Master|Adventurers delve into dungeons across the Forgotten Realms and beyond|1974|180000|Fantasy|Wizards of the Coast|Classic franchises|blockbuster",
  "Warhammer 40,000|Dormant franchise|The Emperor of Mankind|Grimdark war across a far-future galaxy of Space Marines, Chaos and xenos|1987|250000|Sci-Fi|Games Workshop|Classic franchises|blockbuster",
  "Magic: The Gathering|Dormant franchise|The Planeswalkers|Planeswalkers duel across the Multiverse with spells and creatures|1993|60000|Fantasy|Wizards of the Coast|Classic franchises|major",
  "Transformers|Dormant franchise|Optimus Prime|Autobots and Decepticons, robots in disguise, battle on Earth|1984|500000|Action|Hasbro|Classic franchises|blockbuster",
  "Gears of War|Video game|Marcus Fenix|Soldiers fight the Locust Horde on the planet Sera|2006|45000|Sci-Fi|Xbox Game Studios|Video games|major",
  "Minecraft|Video game|Steve|Build, mine and survive in a world made of blocks|2011|2500000|Animation|Mojang / Microsoft|Video games|blockbuster",
  "Call of Duty|Video game|Soap MacTavish|Modern and historical warfare across campaigns and multiplayer|2003|2000000|Action|Activision|Video games|blockbuster",
  "Warcraft|Video game|Thrall|Orcs, humans and the Alliance-Horde war across Azeroth|1994|400000|Fantasy|Blizzard Entertainment|Video games|blockbuster",
  "Diablo|Video game|Deckard Cain|Heroes descend into Hell to confront the Lord of Terror|1996|150000|Horror|Blizzard Entertainment|Video games|major",
  "StarCraft|Video game|Jim Raynor|Terrans, Zerg and Protoss wage war in the Koprulu sector|1998|90000|Sci-Fi|Blizzard Entertainment|Video games|major",
  "League of Legends|Video game|Jinx|Champions clash across Runeterra|2009|350000|Fantasy|Riot Games|Video games|blockbuster",
  "James Bond|Novel|James Bond|Film-rights package for the British secret agent 007 and his world of spies and villains|1953|3000000|Action|Eon Productions / Danjaq|Novels & series|blockbuster",
  "Mission: Impossible|Dormant franchise|Ethan Hunt|An elite IMF team takes on impossible covert missions|1966|600000|Action|Paramount Pictures|Classic franchises|blockbuster",
  "John Wick|Dormant franchise|John Wick|A retired hitman returns to the underworld for revenge|2014|150000|Action|Lionsgate|Classic franchises|major",
  "Fast & Furious|Dormant franchise|Dominic Toretto|Street racers, heists and found family at high speed|2001|700000|Action|Universal Pictures|Classic franchises|blockbuster",
  "Star Wars|Dormant franchise|Luke Skywalker|A galaxy-spanning saga of Jedi, Sith, rebels and the Force|1977|12000000|Sci-Fi|Lucasfilm|Classic franchises|blockbuster",
  "Star Trek|Dormant franchise|James T. Kirk|Starfleet crews explore strange new worlds|1966|800000|Sci-Fi|Paramount Pictures|Classic franchises|blockbuster",
  "Alien|Dormant franchise|Ellen Ripley|A crew is hunted by a xenomorph in deep space|1979|450000|Horror|20th Century Studios|Classic franchises|blockbuster",
  "Predator|Dormant franchise|Dutch|An alien hunter stalks soldiers in the jungle|1987|200000|Action|20th Century Studios|Classic franchises|major",
  "Terminator|Dormant franchise|Sarah Connor|A cyborg assassin from a machine future hunts the mother of humanity's savior|1984|350000|Sci-Fi|StudioCanal|Classic franchises|blockbuster",
  "Mad Max|Dormant franchise|Max Rockatansky|A lone road warrior survives a post-apocalyptic wasteland|1979|250000|Action|Warner Bros.|Classic franchises|major",
  "The Matrix|Dormant franchise|Neo|A hacker learns reality is a simulated prison run by machines|1999|400000|Sci-Fi|Warner Bros.|Classic franchises|blockbuster",
  "Percy Jackson|Book series|Percy Jackson|A demigod discovers the Greek gods are real|2005|120000|Fantasy|Riordan|Novels & series|major",
  "The Stormlight Archive|Book series|Kaladin|Knights Radiant rise again on the storm-swept world of Roshar|2010|40000|Fantasy|Sanderson|Novels & series|major",
  "The Wheel of Time|Book series|Rand al'Thor|A farm boy learns he is the Dragon Reborn in a world where time turns in cycles|1990|90000|Fantasy|Jordan Estate|Novels & series|blockbuster",
  "Discworld|Book series|Sam Vimes|Satirical fantasy across a flat world carried by four elephants on a giant turtle|1983|60000|Comedy|Pratchett Estate|Novels & series|major",
  "The Dresden Files|Book series|Harry Dresden|A wizard private investigator works Chicago's supernatural cases|2000|18000|Fantasy|Butcher|Novels & series|mid",
  "Outlander|Book series|Claire Randall|A WWII nurse is transported to 18th-century Scotland|1991|45000|Drama|Gabaldon|Novels & series|major",
  "The Expanse|Book series|James Holden|Humanity spreads across the solar system as an alien protomolecule emerges|2011|35000|Sci-Fi|Corey|Novels & series|major",
  "Good Omens|Novel|Crowley|An angel and a demon team up to prevent the apocalypse|1990|22000|Comedy|Gaiman / Pratchett Estate|Novels & series|major",
  "American Gods|Novel|Shadow Moon|Old gods battle new gods for the soul of America|2001|24000|Fantasy|Gaiman|Novels & series|major",
  "Coraline|Novel|Coraline Jones|A girl discovers a sinister other world behind a small door|2002|18000|Fantasy|Gaiman|Novels & series|mid",
  "Stardust|Novel|Tristan Thorn|A young man crosses into Faerie to retrieve a fallen star|1999|12000|Fantasy|Gaiman|Novels & series|mid",
  "Neverwhere|Novel|Richard Mayhew|A Londoner falls into the hidden world of London Below|1996|9000|Fantasy|Gaiman|Novels & series|mid",
  "Jonathan Strange & Mr Norrell|Novel|Jonathan Strange|Two magicians revive English magic during the Napoleonic Wars|2004|8000|Fantasy|Clarke|Novels & series|mid",
  "The Night Circus|Novel|Celia Bowen|Two young magicians compete inside a mysterious circus|2011|9000|Fantasy|Morgenstern|Novels & series|mid",
  "The Invisible Life of Addie LaRue|Novel|Addie LaRue|A woman makes a Faustian bargain to live forever but be forgotten|2020|6000|Fantasy|Schwab|Novels & series|mid",
  "Mexican Gothic|Novel|Noemí Taboada|A socialite investigates a sinister estate in 1950s Mexico|2020|4000|Horror|Moreno-Garcia|Novels & series|mid",
  "The Seven Husbands of Evelyn Hugo|Novel|Evelyn Hugo|An aging Hollywood icon recounts her scandalous life|2017|7000|Drama|Reid|Novels & series|mid",
  "Daisy Jones & The Six|Novel|Daisy Jones|The rise and fall of a 1970s rock band|2019|9000|Drama|Reid|Novels & series|mid",
  "Lessons in Chemistry|Novel|Elizabeth Zott|A chemist becomes an unlikely TV cooking star in the 1960s|2022|6000|Drama|Garmus|Novels & series|mid",
  "Normal People|Novel|Marianne Sheridan|Two Irish teenagers drift together and apart over the years|2018|5000|Romance|Rooney|Novels & series|mid",
  "Pachinko|Novel|Sunja|A Korean family endures generations in Japan|2017|7000|Drama|Lee|Novels & series|mid",
  "Crazy Rich Asians|Novel|Rachel Chu|A professor meets her boyfriend's fabulously wealthy Singapore family|2013|8000|Romance|Kwan|Novels & series|mid",
  "The Time Traveler's Wife|Novel|Henry DeTamble|A man with a genetic time disorder and the woman who loves him|2003|9000|Romance|Niffenegger|Novels & series|mid",
  "The Lovely Bones|Novel|Susie Salmon|A murdered girl watches her family from the afterlife|2002|7000|Drama|Sebold|Novels & series|mid",
  "Water for Elephants|Novel|Jacob Jankowski|A veterinary student joins a circus during the Depression|2006|5000|Drama|Gruen|Novels & series|mid",
  "Memoirs of a Geisha|Novel|Sayuri|A young girl becomes a celebrated geisha in Kyoto|1997|8000|Drama|Golden|Novels & series|mid",
  "The Notebook|Novel|Noah Calhoun|An elderly man reads a love story to a woman with dementia|1996|6000|Romance|Sparks|Novels & series|mid",
  "The Help|Novel|Skeeter Phelan|Black maids in 1960s Mississippi tell their stories|2009|7000|Drama|Stockett|Novels & series|mid",
  "Bridget Jones|Novel|Bridget Jones|A single Londoner chronicles her chaotic love life|1996|6000|Romance|Fielding|Novels & series|mid",
  "Cloud Atlas|Novel|Six Souls|Six interconnected stories across centuries|2004|6000|Sci-Fi|Mitchell|Novels & series|mid",
  "The Remains of the Day|Novel|Stevens|An English butler reflects on duty and regret|1989|3000|Drama|Ishiguro|Novels & series|indie",
  "Never Let Me Go|Novel|Kathy H.|Clones raised at a boarding school confront their purpose|2005|4000|Sci-Fi|Ishiguro|Novels & series|mid",
  "It|Novel|Pennywise|Childhood friends confront an ancient shape-shifting evil|1986|45000|Horror|King|Novels & series|blockbuster",
  "Pet Sematary|Novel|Louis Creed|A burial ground brings the dead back wrong|1983|18000|Horror|King|Novels & series|major",
  "Misery|Novel|Paul Sheldon|A famous novelist is held captive by his biggest fan|1987|12000|Thriller|King|Novels & series|major",
  "The Green Mile|Novel|John Coffey|A death-row guard meets an inmate with miraculous powers|1996|15000|Drama|King|Novels & series|major",
  "Salem's Lot|Novel|Ben Mears|Vampires take over a small Maine town|1975|9000|Horror|King|Novels & series|mid",
  "The Dark Tower|Book series|Roland Deschain|A gunslinger pursues the Man in Black across worlds|1982|40000|Fantasy|King|Novels & series|major",
  "The Talisman|Novel|Jack Sawyer|A boy journeys across a parallel America to save his mother|1984|7000|Fantasy|King / Straub|Novels & series|mid",
  "Firestarter|Novel|Charlie McGee|A girl with pyrokinetic powers is hunted by a secret agency|1980|6000|Thriller|King|Novels & series|mid",
  "The Dead Zone|Novel|Johnny Smith|A man wakes from a coma able to see the future|1979|6000|Thriller|King|Novels & series|mid",
  "Christine|Novel|Arnie Cunningham|A teenager is possessed by a killer car|1983|5000|Horror|King|Novels & series|mid",
  "Cujo|Novel|Donna Trenton|A rabid Saint Bernard traps a mother and son|1981|4000|Horror|King|Novels & series|mid",
  "Red Dragon|Novel|Will Graham|An FBI profiler hunts a serial killer with help from Hannibal Lecter|1981|9000|Thriller|Harris|Novels & series|mid",
  "The Girl on the Train|Novel|Rachel Watson|An alcoholic commuter becomes entangled in a missing-person case|2015|6000|Thriller|Hawkins|Novels & series|mid",
  "Sharp Objects|Novel|Camille Preaker|A reporter returns home to cover the murders of young girls|2006|4000|Thriller|Flynn|Novels & series|mid",
  "Big Little Lies|Novel|Madeline Mackenzie|School-gate rivalries among mothers end in a death|2014|7000|Drama|Moriarty|Novels & series|mid",
  "Jack Reacher|Book series|Jack Reacher|A drifter ex-military cop wanders America righting wrongs|1997|40000|Thriller|Child|Novels & series|major",
  "Alex Cross|Book series|Alex Cross|A Washington detective and psychologist hunts serial killers|1993|15000|Thriller|Patterson|Novels & series|mid",
  "Jack Ryan|Book series|Jack Ryan|A CIA analyst is drawn into international crises|1984|45000|Thriller|Clancy Estate|Novels & series|major",
  "Alex Rider|Book series|Alex Rider|A teenager is recruited as a spy by MI6|2000|9000|Action|Horowitz|Novels & series|mid",
  "Artemis Fowl|Book series|Artemis Fowl|A boy genius criminal mastermind clashes with fairies|2001|12000|Fantasy|Colfer|Novels & series|mid",
  "The Spiderwick Chronicles|Book series|Jared Grace|Siblings discover a field guide to the invisible world of faerie|2003|6000|Fantasy|Black / DiTerlizzi|Novels & series|mid",
  "A Series of Unfortunate Events|Book series|Violet Baudelaire|Three orphaned siblings flee the villainous Count Olaf|1999|18000|Comedy|Snicket|Novels & series|major",
  "The Maze Runner|Book series|Thomas|Teens trapped in a giant maze search for escape|2009|15000|Sci-Fi|Dashner|Novels & series|major",
  "Divergent|Book series|Tris Prior|A girl defies a society divided into factions|2011|12000|Sci-Fi|Roth|Novels & series|major",
  "The Giver|Novel|Jonas|A boy is chosen to receive his community's hidden memories|1993|9000|Sci-Fi|Lowry|Novels & series|mid",
  "Holes|Novel|Stanley Yelnats|A boy sent to a desert detention camp uncovers a family curse|1998|6000|Comedy|Sachar|Novels & series|mid",
  "Matilda|Novel|Matilda Wormwood|A brilliant girl with telekinetic powers stands up to tyrants|1988|18000|Comedy|Dahl Estate|Novels & series|major",
  "Charlie and the Chocolate Factory|Novel|Charlie Bucket|A poor boy wins a tour of Willy Wonka's chocolate factory|1964|35000|Fantasy|Dahl Estate|Novels & series|major",
  "Fantastic Mr Fox|Novel|Mr Fox|A clever fox outwits three nasty farmers|1970|9000|Comedy|Dahl Estate|Novels & series|mid",
  "The BFG|Novel|The BFG|An orphan befriends the Big Friendly Giant|1982|8000|Fantasy|Dahl Estate|Novels & series|mid",
  "The Witches|Novel|The Boy|A boy discovers witches plotting to turn children into mice|1983|6000|Fantasy|Dahl Estate|Novels & series|mid",
  "Goosebumps|Book series|Slappy|Kid-friendly horror tales of monsters and haunted masks|1992|25000|Horror|Stine|Novels & series|major",
  "Animorphs|Book series|Jake|Teenagers gain the power to morph into animals to fight alien invaders|1996|6000|Sci-Fi|Applegate|Novels & series|mid",
  "Captain Underpants|Book series|George and Harold|Two pranksters hypnotize their principal into a superhero|1997|12000|Comedy|Pilkey|Novels & series|mid",
  "Diary of a Wimpy Kid|Book series|Greg Heffley|A middle schooler's illustrated journal of awkward adolescence|2007|15000|Comedy|Kinney|Novels & series|mid",
  "The Baby-Sitters Club|Book series|Kristy Thomas|Friends run a neighborhood babysitting business|1986|6000|Drama|Martin|Novels & series|mid",
  "Twilight|Book series|Bella Swan|A teenager falls for a vampire in a rainy Washington town|2005|60000|Romance|Meyer|Novels & series|blockbuster",
  "The Mortal Instruments|Book series|Clary Fray|A girl discovers she is a Shadowhunter who battles demons|2007|18000|Fantasy|Clare|Novels & series|major",
  "Vampire Academy|Book series|Rose Hathaway|A dhampir guardian trains to protect a vampire princess|2007|5000|Fantasy|Mead|Novels & series|mid",
  "Legend|Book series|Day|A prodigy and a fugitive collide in a dystopian Los Angeles|2011|4000|Sci-Fi|Lu|Novels & series|mid",
  "Six of Crows|Book series|Kaz Brekker|A crew of outcasts attempts an impossible heist in Ketterdam|2015|7000|Fantasy|Bardugo|Novels & series|mid",
  "Shadow and Bone|Book series|Alina Starkov|A mapmaker discovers she can summon light in a war-torn land|2012|9000|Fantasy|Bardugo|Novels & series|mid",
  "Throne of Glass|Book series|Celaena Sardothien|An assassin competes to become the king's champion|2012|8000|Fantasy|Maas|Novels & series|mid",
  "A Court of Thorns and Roses|Book series|Feyre Archeron|A huntress is taken to a faerie realm|2015|12000|Fantasy|Maas|Novels & series|major",
  "The Poppy War|Book series|Rin|A war orphan discovers shamanic powers at a military academy|2018|4000|Fantasy|Kuang|Novels & series|mid",
  "Uprooted|Novel|Agnieszka|A village girl is chosen by a wizard to serve in his tower|2015|3000|Fantasy|Novik|Novels & series|indie",
  "Spinning Silver|Novel|Miryem|A moneylender's daughter is drawn into a bargain with the Staryk|2018|3000|Fantasy|Novik|Novels & series|indie",
  "The Song of Achilles|Novel|Patroclus|The Trojan War told through the bond of Achilles and Patroclus|2011|6000|Drama|Miller|Novels & series|mid",
  "Ninth House|Novel|Alex Stern|A Yale student polices the secret societies' occult dealings|2019|4000|Fantasy|Bardugo|Novels & series|mid",
  "Artemis|Novel|Jazz Bashara|A smuggler on a lunar city pulls off a heist|2017|4000|Sci-Fi|Weir|Novels & series|mid",
  "Children of Time|Novel|Holsten|Uplifted spiders evolve a civilization on a terraformed world|2015|4000|Sci-Fi|Tchaikovsky|Novels & series|mid",
  "The Dispossessed|Novel|Shevek|A physicist travels between an anarchist moon and a capitalist planet|1974|2500|Sci-Fi|Le Guin Estate|Novels & series|indie",
  "A Wizard of Earthsea|Book series|Ged|A young mage unleashes a shadow and must face it|1968|9000|Fantasy|Le Guin Estate|Novels & series|mid",
  "Kindred|Novel|Dana|A Black woman is pulled back to the antebellum South|1979|4000|Sci-Fi|Butler Estate|Novels & series|mid",
  "Parable of the Sower|Novel|Lauren Olamina|A young woman leads survivors through a collapsing America|1993|4000|Sci-Fi|Butler Estate|Novels & series|mid",
  "The Forever War|Novel|William Mandella|Soldiers fight an interstellar war across centuries of time dilation|1974|3000|Sci-Fi|Haldeman|Novels & series|indie",
  "Old Man's War|Book series|John Perry|Senior citizens enlist to fight alien wars in new bodies|2005|6000|Sci-Fi|Scalzi|Novels & series|mid",
  "Altered Carbon|Book series|Takeshi Kovacs|A consciousness stored in new bodies investigates a murder|2002|12000|Sci-Fi|Morgan|Novels & series|major",
  "Wool|Book series|Juliette|Survivors live in a giant underground silo|2011|12000|Sci-Fi|Howey|Novels & series|major",
  "Oryx and Crake|Book series|Snowman|A survivor wanders a world remade by genetic engineering|2003|5000|Sci-Fi|Atwood|Novels & series|mid",
  "The Blind Assassin|Novel|Iris Chase|A novelist unravels her sister's death and a hidden manuscript|2000|2500|Drama|Atwood|Novels & series|indie",
  "1Q84|Novel|Aomame|Two strangers' lives intertwine in a subtly altered 1984 Tokyo|2009|4000|Drama|Murakami|Novels & series|mid",
  "Kafka on the Shore|Novel|Kafka Tamura|A runaway teenager and an old man follow strange destinies|2002|3000|Drama|Murakami|Novels & series|indie",
  "Norwegian Wood|Novel|Toru Watanabe|A student recalls love and loss in 1960s Tokyo|1987|3000|Drama|Murakami|Novels & series|indie",
  "Shōgun|Novel|John Blackthorne|An English pilot is shipwrecked in feudal Japan|1975|18000|Drama|Clavell Estate|Novels & series|major",
  "Tai-Pan|Novel|Dirk Struan|A trader builds a trading empire in 1840s Hong Kong|1966|5000|Drama|Clavell Estate|Novels & series|mid",
  "The Pillars of the Earth|Novel|Tom Builder|Ambition, faith and revenge during the building of a cathedral|1989|12000|Drama|Follett|Novels & series|major",
  "Lonesome Dove|Novel|Augustus McCrae|Two retired Texas Rangers drive cattle to Montana|1985|9000|Western|McMurtry Estate|Novels & series|mid",
  "The Princess Bride|Novel|Westley|A farm boy turned pirate rescues his true love|1973|15000|Comedy|Goldman Estate|Novels & series|major",
  "Watership Down|Novel|Hazel|A band of rabbits searches for a new home|1972|8000|Drama|Adams Estate|Novels & series|mid",
  "The Thorn Birds|Novel|Meggie Cleary|Forbidden love on an Australian sheep station|1977|5000|Drama|McCullough Estate|Novels & series|mid",
  "The Clan of the Cave Bear|Book series|Ayla|A Cro-Magnon girl is raised by Neanderthals|1980|5000|Drama|Auel|Novels & series|mid",
  "Flowers in the Attic|Book series|Cathy Dollanganger|Siblings imprisoned in an attic by their mother|1979|6000|Drama|Andrews Estate|Novels & series|mid",
  "The Outsiders|Novel|Ponyboy Curtis|Rival teenage gangs clash in 1960s Oklahoma|1967|6000|Drama|Hinton|Novels & series|mid",
  "The Perks of Being a Wallflower|Novel|Charlie|A shy freshman navigates friendship and trauma|1999|4000|Drama|Chbosky|Novels & series|mid",
  "Looking for Alaska|Novel|Miles Halter|A boarding-school student falls for a troubled girl|2005|4000|Drama|Green|Novels & series|mid",
  "The House of the Spirits|Novel|Clara del Valle|A family's saga across generations of Chilean upheaval|1982|3000|Drama|Allende|Novels & series|indie",
  "Like Water for Chocolate|Novel|Tita|A forbidden love expressed through cooking in revolutionary Mexico|1989|3000|Drama|Esquivel|Novels & series|indie",
  "One Hundred Years of Solitude|Novel|José Arcadio Buendía|The rise and fall of the Buendía family in Macondo|1967|5000|Drama|García Márquez Estate|Novels & series|mid",
  "Love in the Time of Cholera|Novel|Florentino Ariza|A man waits decades for his lost love|1985|3000|Drama|García Márquez Estate|Novels & series|indie",
  "The Name of the Rose|Novel|William of Baskerville|A monk investigates murders in a medieval abbey|1980|6000|Thriller|Eco Estate|Novels & series|mid",
  "Perfume|Novel|Jean-Baptiste Grenouille|A murderer with an extraordinary sense of smell in 18th-century France|1985|5000|Thriller|Süskind|Novels & series|mid",
  "The Shadow of the Wind|Novel|Daniel Sempere|A boy discovers a mysterious book in post-war Barcelona|2001|4000|Drama|Zafón Estate|Novels & series|mid",
  "The Alchemist|Novel|Santiago|A shepherd journeys to the pyramids in search of treasure|1988|6000|Drama|Coelho|Novels & series|mid",
  "Life After Life|Novel|Ursula Todd|A woman lives her life again and again|2013|2500|Drama|Atkinson|Novels & series|indie",
  "The Goldfinch|Novel|Theo Decker|A boy survives a museum bombing and becomes tied to a painting|2013|4000|Drama|Tartt|Novels & series|mid",
  "A Little Life|Novel|Jude St. Francis|Four friends navigate decades of friendship and trauma in New York|2015|3000|Drama|Yanagihara|Novels & series|indie",
  "The Overstory|Novel|Olivia Vandergriff|Nine strangers' lives intertwine with the lives of trees|2018|2500|Drama|Powers|Novels & series|indie",
  "Demon Copperhead|Novel|Demon|A boy born in Appalachia struggles through foster care and addiction|2022|3000|Drama|Kingsolver|Novels & series|indie",
  "Remarkably Bright Creatures|Novel|Marcellus|A widow forms a friendship with a giant Pacific octopus|2022|2500|Drama|Van Pelt|Novels & series|indie",
  "Tomorrow, When the War Began|Book series|Ellie Linton|Teenagers wage guerrilla resistance after an invasion of Australia|1993|3000|Action|Marsden|Novels & series|indie",
  "Wings of Fire|Book series|Clay|Dragonets of prophecy try to end a war among dragon tribes|2012|9000|Fantasy|Sutherland|Novels & series|mid",
  "Warrior Cats|Book series|Firestar|Clans of wild cats battle for territory in the forest|2003|7000|Fantasy|Hunter|Novels & series|mid",
  "Redwall|Book series|Matthias|Mice and woodland creatures defend an abbey|1986|5000|Fantasy|Jacques Estate|Novels & series|mid",
  "The Inheritance Cycle|Book series|Eragon|A farm boy and his dragon join a rebellion|2002|15000|Fantasy|Paolini|Novels & series|major",
  "The Ranger's Apprentice|Book series|Will|An orphan trains as a ranger in a medieval kingdom|2004|4000|Fantasy|Flanagan|Novels & series|mid",
  "Skulduggery Pleasant|Book series|Skulduggery Pleasant|A girl teams up with a skeleton detective|2007|3000|Fantasy|Landy|Novels & series|indie",
  "The Kane Chronicles|Book series|Carter Kane|Siblings discover they descend from Egyptian pharaohs and magicians|2010|5000|Fantasy|Riordan|Novels & series|mid",
  "Magnus Chase|Book series|Magnus Chase|A homeless teen learns he is the son of a Norse god|2015|4000|Fantasy|Riordan|Novels & series|mid",
  "The Dark Is Rising|Book series|Will Stanton|A boy discovers he is an Old One in a battle against the Dark|1965|3000|Fantasy|Cooper Estate|Novels & series|indie",
  "Howl's Moving Castle|Novel|Sophie Hatter|A cursed young woman finds refuge in a wizard's walking castle|1986|9000|Fantasy|Jones Estate|Novels & series|mid",
  "Chrestomanci|Book series|Christopher Chant|A nine-lived enchanter oversees magic across parallel worlds|1977|3000|Fantasy|Jones Estate|Novels & series|indie",
  "Mary Poppins|Book series|Mary Poppins|A magical nanny arrives on the east wind|1934|25000|Fantasy|Travers Estate|Novels & series|major",
  "Paddington|Book series|Paddington|A bear from Peru is adopted by a London family|1958|30000|Comedy|Bond Estate|Novels & series|major",
  "Curious George|Book series|Curious George|A mischievous monkey's adventures|1941|12000|Animation|Rey Estate|Novels & series|mid",
  "Where the Wild Things Are|Novel|Max|A boy sails to an island of wild things|1963|9000|Fantasy|Sendak Estate|Novels & series|mid",
  "Olivia|Book series|Olivia|A piglet with a big personality|2000|2500|Animation|Falconer Estate|Novels & series|indie",
  "The Railway Series|Book series|Thomas|Talking engines work on the island of Sodor|1945|40000|Animation|Awdry Estate|Novels & series|major",
  "Chitty Chitty Bang Bang|Novel|Caractacus Potts|A magical car takes a family on adventures|1964|6000|Fantasy|Fleming Estate|Novels & series|mid",
  "James and the Giant Peach|Novel|James Henry Trotter|An orphan escapes inside a giant peach|1961|5000|Fantasy|Dahl Estate|Novels & series|mid",
  "Charlotte's Web|Novel|Wilbur|A spider saves a pig with words written in her web|1952|9000|Drama|White Estate|Novels & series|mid",
  "Stuart Little|Novel|Stuart Little|A mouse born to a human family searches for a bird friend|1945|6000|Comedy|White Estate|Novels & series|mid",
  "The Trumpet of the Swan|Novel|Louis|A mute swan learns to play the trumpet|1970|2000|Drama|White Estate|Novels & series|indie",
  "Bridge to Terabithia|Novel|Jess Aarons|Two friends create a magical kingdom in the woods|1977|4000|Drama|Paterson Estate|Novels & series|mid",
  "A Wrinkle in Time|Book series|Meg Murry|Children travel across the universe to rescue their father|1962|12000|Sci-Fi|L'Engle Estate|Novels & series|major",
  "The Westing Game|Novel|Turtle Wexler|Heirs compete in a puzzle game for a fortune|1978|2000|Thriller|Raskin Estate|Novels & series|indie",
  "Hatchet|Novel|Brian Robeson|A boy survives alone in the Canadian wilderness|1987|2500|Drama|Paulsen|Novels & series|indie",
  "The Phantom Tollbooth|Novel|Milo|A bored boy drives through a tollbooth into a land of words|1961|2500|Fantasy|Juster|Novels & series|indie",
  "The Boys|Comic book|Billy Butcher|Vigilantes take on corrupt celebrity superheroes|2006|60000|Superhero|Dynamite / Amazon|Comics & graphic novels|blockbuster",
  "Shazam|Comic universe|Billy Batson|Film-rights package including Shazam, the wizard's champion, Black Adam and the Marvel family|1940|250000|Superhero|DC / Warner Bros.|Comics & graphic novels|blockbuster",
  "Green Arrow|Comic book|Oliver Queen|A billionaire archer fights corruption in Star City|1941|90000|Superhero|DC / Warner Bros.|Comics & graphic novels|major",
  "Blue Beetle|Comic book|Jaime Reyes|A teenager bonds with an alien scarab|1939|40000|Superhero|DC / Warner Bros.|Comics & graphic novels|major",
  "Swamp Thing|Comic book|Swamp Thing|A scientist transformed into a plant elemental protects the Green|1971|35000|Horror|DC / Warner Bros.|Comics & graphic novels|major",
  "Constantine|Comic book|John Constantine|A cynical occult detective battles demons and angels|1985|45000|Horror|DC / Warner Bros.|Comics & graphic novels|major",
  "Doom Patrol|Comic book|The Chief|A team of misfit heroes protects the world from the bizarre|1963|30000|Superhero|DC / Warner Bros.|Comics & graphic novels|major",
  "Lucifer|Comic book|Lucifer Morningstar|The former lord of Hell runs a piano bar and meddles in creation|1999|15000|Fantasy|DC / Warner Bros.|Comics & graphic novels|mid",
  "Suicide Squad|Comic universe|Amanda Waller|Supervillains coerced into deniable government missions|1959|120000|Superhero|DC / Warner Bros.|Comics & graphic novels|blockbuster",
  "Static Shock|Comic book|Virgil Hawkins|A teenager gains electromagnetic powers|1993|25000|Superhero|DC / Warner Bros.|Comics & graphic novels|major",
  "Black Lightning|Comic book|Jefferson Pierce|A teacher becomes a superhero in Suicide Slum|1977|20000|Superhero|DC / Warner Bros.|Comics & graphic novels|mid",
  "Hawkman|Comic book|Carter Hall|A reincarnated warrior with wings of Nth metal|1940|18000|Superhero|DC / Warner Bros.|Comics & graphic novels|mid",
  "Legion of Super-Heroes|Comic universe|Cosmic Boy|Teenage heroes from the 30th century|1958|20000|Superhero|DC / Warner Bros.|Comics & graphic novels|mid",
  "Lobo|Comic book|Lobo|An intergalactic bounty hunter with a love of violence|1983|15000|Action|DC / Warner Bros.|Comics & graphic novels|mid",
  "Moon Knight|Comic book|Marc Spector|A mercenary becomes the fist of the moon god Khonshu|1975|60000|Superhero|Marvel|Comics & graphic novels|major",
  "Howard the Duck|Comic book|Howard the Duck|A cynical anthropomorphic duck trapped in a world he never made|1973|12000|Comedy|Marvel|Comics & graphic novels|mid",
  "Werewolf by Night|Comic book|Jack Russell|A man cursed to become a werewolf|1972|15000|Horror|Marvel|Comics & graphic novels|mid",
  "Man-Thing|Comic book|Ted Sallis|A swamp creature that burns those who feel fear|1971|10000|Horror|Marvel|Comics & graphic novels|mid",
  "Runaways|Comic book|Nico Minoru|Teenagers discover their parents are supervillains|2003|18000|Superhero|Marvel|Comics & graphic novels|mid",
  "Cloak and Dagger|Comic book|Tyrone Johnson|Two teenage runaways with light and darkness powers|1982|15000|Superhero|Marvel|Comics & graphic novels|mid",
  "Nova|Comic book|Richard Rider|A teenager inherits the powers of the Nova Corps|1976|20000|Superhero|Marvel|Comics & graphic novels|mid",
  "Inhumans|Comic universe|Black Bolt|A hidden race of superpowered beings ruled by a silent king|1965|35000|Superhero|Marvel|Comics & graphic novels|major",
  "Luke Cage|Comic book|Luke Cage|A wrongly imprisoned man gains unbreakable skin and protects Harlem|1972|25000|Superhero|Marvel|Comics & graphic novels|major",
  "Iron Fist|Comic book|Danny Rand|A martial artist wields the power of the Iron Fist|1974|22000|Superhero|Marvel|Comics & graphic novels|major",
  "Jessica Jones|Comic book|Jessica Jones|A former superhero turned private investigator|2001|20000|Thriller|Marvel|Comics & graphic novels|major",
  "Squirrel Girl|Comic book|Squirrel Girl|An unbeatable heroine who talks to squirrels|1992|6000|Comedy|Marvel|Comics & graphic novels|mid",
  "Ms. Marvel|Comic book|Kamala Khan|A Jersey City teenager gains shapeshifting powers|2014|25000|Superhero|Marvel|Comics & graphic novels|major",
  "She-Hulk|Comic book|Jennifer Walters|A lawyer who transforms into a green super-strong hero|1980|30000|Comedy|Marvel|Comics & graphic novels|major",
  "The Tick|Comic book|The Tick|A big blue nigh-invulnerable hero and his moth sidekick|1986|8000|Comedy|Ben Edlund|Comics & graphic novels|mid",
  "Archie|Comic book|Archie Andrews|Teen romance and comedy in Riverdale|1941|35000|Comedy|Archie Comics|Comics & graphic novels|major",
  "Sabrina the Teenage Witch|Comic book|Sabrina Spellman|A teenage witch balances magic and high school|1962|15000|Comedy|Archie Comics|Comics & graphic novels|mid",
  "Garfield|Comic strip|Garfield|A lasagna-loving cat torments his owner Jon|1978|60000|Comedy|Paws|Comics & graphic novels|blockbuster",
  "Peanuts|Comic strip|Charlie Brown|Charlie Brown, Snoopy and the gang|1950|90000|Comedy|Peanuts Worldwide|Comics & graphic novels|blockbuster",
  "Calvin and Hobbes|Comic strip|Calvin|A boy and his stuffed tiger's imaginative adventures|1985|25000|Comedy|Watterson|Comics & graphic novels|major",
  "Asterix|Comic book|Asterix|A Gaulish warrior resists the Roman Empire with magic potion|1959|70000|Comedy|Hachette|Comics & graphic novels|blockbuster",
  "Tintin|Comic book|Tintin|A young reporter's adventures around the world|1929|60000|Action|Moulinsart|Comics & graphic novels|blockbuster",
  "Lucky Luke|Comic book|Lucky Luke|A cowboy who shoots faster than his shadow|1946|20000|Western|Dargaud|Comics & graphic novels|major",
  "Corto Maltese|Graphic novel|Corto Maltese|A romantic sea captain wanders the early 20th century|1967|6000|Action|Cong|Comics & graphic novels|mid",
  "Valerian and Laureline|Comic book|Valerian|Space-time agents of the Terran empire|1967|15000|Sci-Fi|Dargaud|Comics & graphic novels|mid",
  "Blake and Mortimer|Comic book|Captain Francis Blake|Two British friends battle megalomaniac scientists|1946|5000|Thriller|Dargaud|Comics & graphic novels|mid",
  "XIII|Graphic novel|XIII|An amnesiac hunted across America searches for his identity|1984|6000|Thriller|Dargaud|Comics & graphic novels|mid",
  "Blacksad|Graphic novel|John Blacksad|A feline private eye in noir 1950s America|2000|5000|Thriller|Dargaud|Comics & graphic novels|mid",
  "Maus|Graphic novel|Vladek Spiegelman|A son's account of his father's survival of the Holocaust|1980|4000|Drama|Spiegelman|Comics & graphic novels|mid",
  "Fun Home|Graphic novel|Alison Bechdel|A cartoonist examines her relationship with her father|2006|2000|Drama|Bechdel|Comics & graphic novels|indie",
  "Ghost World|Graphic novel|Enid Coleslaw|Two teenage friends face the summer after graduation|1993|2500|Comedy|Clowes|Comics & graphic novels|indie",
  "American Born Chinese|Graphic novel|Jin Wang|Three stories about identity intertwine|2006|3000|Fantasy|Yang|Comics & graphic novels|indie",
  "Daytripper|Graphic novel|Brás de Oliva Domingos|An obituary writer imagines the many deaths of one life|2010|2500|Drama|Moon / Bá|Comics & graphic novels|indie",
  "Transmetropolitan|Comic book|Spider Jerusalem|A gonzo journalist battles corruption in a future city|1997|6000|Sci-Fi|Ellis / Robertson|Comics & graphic novels|mid",
  "Planetary|Comic book|Elijah Snow|Archaeologists of the impossible uncover secret history|1999|5000|Sci-Fi|Ellis / Cassaday|Comics & graphic novels|mid",
  "The Authority|Comic book|Jenny Sparks|Superhumans take extreme measures to change the world|1999|6000|Superhero|DC / Warner Bros.|Comics & graphic novels|mid",
  "100 Bullets|Comic book|Agent Graves|A mysterious agent offers victims a chance at revenge|1999|5000|Thriller|DC / Warner Bros.|Comics & graphic novels|mid",
  "Scalped|Comic book|Dash Bad Horse|An undercover FBI agent returns to a reservation|2007|3000|Thriller|DC / Warner Bros.|Comics & graphic novels|indie",
  "DMZ|Comic book|Matty Roth|A medic embedded in a Manhattan demilitarized zone|2005|3000|Drama|DC / Warner Bros.|Comics & graphic novels|indie",
  "Ex Machina|Comic book|Mitchell Hundred|The world's first superhero becomes mayor of New York|2004|3000|Sci-Fi|Vaughan / Harris|Comics & graphic novels|indie",
  "Descender|Comic book|Tim-21|A robot boy is hunted after robots are blamed for an attack|2015|3000|Sci-Fi|Lemire / Nguyen|Comics & graphic novels|indie",
  "Something Is Killing the Children|Comic book|Erica Slaughter|A monster hunter protects children from creatures only kids can see|2019|8000|Horror|Boom! Studios|Comics & graphic novels|mid",
  "Chew|Comic book|Tony Chu|A detective with psychic powers solves crimes by eating|2009|4000|Comedy|Image Comics|Comics & graphic novels|mid",
  "Sex Criminals|Comic book|Suzie|A couple discovers sex can stop time|2013|3000|Comedy|Image Comics|Comics & graphic novels|indie",
  "The Maxx|Comic book|The Maxx|A homeless superhero protects a social worker across two worlds|1993|2500|Fantasy|Kieth|Comics & graphic novels|indie",
  "Tank Girl|Comic book|Tank Girl|A punk antiheroine drives a tank across a future Australia|1988|5000|Action|Hewlett / Martin|Comics & graphic novels|mid",
  "Judge Dredd|Comic book|Judge Dredd|A lawman dispenses justice in Mega-City One|1977|45000|Sci-Fi|Rebellion|Comics & graphic novels|major",
  "Dan Dare|Comic book|Dan Dare|A pilot of the future explores the solar system|1950|4000|Sci-Fi|Dan Dare Corporation|Comics & graphic novels|mid",
  "The Spirit|Comic book|Denny Colt|A masked crimefighter protects Central City|1940|8000|Action|Eisner Estate|Comics & graphic novels|mid",
  "Little Orphan Annie|Comic strip|Annie|An orphan girl and her dog Sandy|1924|12000|Drama|Tribune Content Agency|Comics & graphic novels|mid",
  "Mandrake the Magician|Comic strip|Mandrake|A magician and his giant companion Lothar fight crime|1934|3000|Action|King Features|Comics & graphic novels|indie",
  "Krazy Kat|Comic strip|Krazy Kat|A cat, a mouse and a brick in Coconino County|1913|1500|Comedy|King Features|Comics & graphic novels|indie",
  "Little Nemo|Comic strip|Nemo|A boy journeys through Slumberland|1905|0|Fantasy|Public domain|Comics & graphic novels|pd",
  "Usagi Yojimbo|Comic book|Miyamoto Usagi|A rabbit ronin wanders feudal Japan|1984|6000|Action|Sakai|Comics & graphic novels|mid",
  "Sailor Moon|Graphic novel|Usagi Tsukino|A schoolgirl becomes a guardian of love and justice|1991|150000|Animation|Toei / Kodansha|Anime & manga|blockbuster",
  "Bleach|Graphic novel|Ichigo Kurosaki|A teenager becomes a Soul Reaper protecting spirits|2001|120000|Action|Shueisha|Anime & manga|blockbuster",
  "Hunter x Hunter|Graphic novel|Gon Freecss|A boy becomes a Hunter to find his father|1998|60000|Action|Shueisha|Anime & manga|major",
  "YuYu Hakusho|Graphic novel|Yusuke Urameshi|A delinquent becomes a Spirit Detective|1990|25000|Action|Shueisha|Anime & manga|major",
  "Inuyasha|Graphic novel|Inuyasha|A half-demon and a modern girl hunt shards of a jewel|1996|30000|Fantasy|Shogakukan|Anime & manga|major",
  "Ranma ½|Graphic novel|Ranma Saotome|A martial artist cursed to change gender with water|1987|15000|Comedy|Shogakukan|Anime & manga|mid",
  "Case Closed|Graphic novel|Conan Edogawa|A teen detective shrunk to a child solves mysteries|1994|40000|Thriller|Shogakukan|Anime & manga|major",
  "Lupin the Third|Graphic novel|Arsène Lupin III|A gentleman thief and his gang pull off heists|1967|45000|Action|TMS Entertainment|Anime & manga|major",
  "Fist of the North Star|Graphic novel|Kenshiro|A martial artist wanders a post-apocalyptic wasteland|1983|18000|Action|Coamix|Anime & manga|major",
  "JoJo's Bizarre Adventure|Graphic novel|Jonathan Joestar|Generations of the Joestar family battle supernatural foes|1987|90000|Action|Shueisha|Anime & manga|blockbuster",
  "Saint Seiya|Graphic novel|Seiya|Bronze saints defend Athena with cosmic armor|1986|18000|Action|Shueisha / Toei|Anime & manga|major",
  "Slam Dunk|Graphic novel|Hanamichi Sakuragi|A delinquent joins his high school basketball team|1990|20000|Sports|Shueisha|Anime & manga|major",
  "Initial D|Graphic novel|Takumi Fujiwara|A tofu delivery driver becomes a legendary street racer|1995|12000|Action|Kodansha|Anime & manga|mid",
  "Gundam|Dormant franchise|Amuro Ray|Mobile suit pilots fight in wars across space colonies|1979|250000|Sci-Fi|Bandai Namco Filmworks|Anime & manga|blockbuster",
  "Macross|Dormant franchise|Hikaru Ichijyo|Pilots and idols caught in a war with giant aliens|1982|35000|Sci-Fi|Big West / Studio Nue|Anime & manga|major",
  "Space Battleship Yamato|Dormant franchise|Susumu Kodai|A rebuilt battleship journeys across the galaxy to save Earth|1974|18000|Sci-Fi|Tohokushinsha|Anime & manga|major",
  "Samurai Champloo|Dormant franchise|Mugen|Two swordsmen escort a waitress across Edo Japan|2004|9000|Action|Manglobe|Anime & manga|mid",
  "Trigun|Graphic novel|Vash the Stampede|A pacifist gunman with a huge bounty wanders a desert planet|1995|12000|Action|Shonen Gahosha|Anime & manga|mid",
  "Cardcaptor Sakura|Graphic novel|Sakura Kinomoto|A girl collects magical cards with a guardian beast|1996|20000|Fantasy|Kodansha|Anime & manga|major",
  "Fruits Basket|Graphic novel|Tohru Honda|A girl lives with a family cursed to turn into zodiac animals|1998|12000|Drama|Hakusensha|Anime & manga|mid",
  "Monster|Graphic novel|Kenzo Tenma|A surgeon hunts the psychopath he once saved|1994|12000|Thriller|Shogakukan|Anime & manga|mid",
  "20th Century Boys|Graphic novel|Kenji Endo|Childhood friends confront a cult fulfilling their old prophecy|1999|9000|Thriller|Shogakukan|Anime & manga|mid",
  "Spy x Family|Graphic novel|Loid Forger|A spy builds a fake family with an assassin and a telepath|2019|60000|Comedy|Shueisha|Anime & manga|major",
  "My Hero Academia|Graphic novel|Izuku Midoriya|A powerless boy inherits the power to become a hero|2014|120000|Superhero|Shueisha|Anime & manga|blockbuster",
  "One Punch Man|Graphic novel|Saitama|A hero who defeats any foe with one punch seeks a challenge|2012|45000|Comedy|Shueisha|Anime & manga|major",
  "Mob Psycho 100|Graphic novel|Shigeo Kageyama|A powerful psychic middle schooler tries to live normally|2012|15000|Comedy|Shogakukan|Anime & manga|mid",
  "Tokyo Ghoul|Graphic novel|Ken Kaneki|A student becomes half-ghoul in a city of flesh-eaters|2011|25000|Horror|Shueisha|Anime & manga|major",
  "Parasyte|Graphic novel|Shinichi Izumi|A parasite takes over a teenager's hand|1988|9000|Horror|Kodansha|Anime & manga|mid",
  "Vinland Saga|Graphic novel|Thorfinn|A young Viking seeks revenge and later peace|2005|18000|Action|Kodansha|Anime & manga|major",
  "Vagabond|Graphic novel|Miyamoto Musashi|The life of the legendary swordsman|1998|12000|Action|Kodansha|Anime & manga|mid",
  "Code Geass|Dormant franchise|Lelouch vi Britannia|A prince gains the power to command anyone and leads a rebellion|2006|30000|Sci-Fi|Sunrise|Anime & manga|major",
  "Steins;Gate|Video game|Rintaro Okabe|A self-proclaimed mad scientist discovers time travel|2009|9000|Sci-Fi|MAGES.|Anime & manga|mid",
  "Fate|Video game|Shirou Emiya|Mages summon legendary heroes to fight for the Holy Grail|2004|45000|Fantasy|Type-Moon|Anime & manga|major",
  "Sword Art Online|Novel|Kirito|Players trapped in a virtual reality MMORPG must clear the game|2009|35000|Sci-Fi|Kadokawa|Anime & manga|major",
  "Re:Zero|Novel|Subaru Natsuki|A boy transported to another world relives death in loops|2014|12000|Fantasy|Kadokawa|Anime & manga|mid",
  "Overlord|Novel|Ainz Ooal Gown|A player trapped as an undead overlord conquers a fantasy world|2012|9000|Fantasy|Kadokawa|Anime & manga|mid",
  "That Time I Got Reincarnated as a Slime|Novel|Rimuru Tempest|A man reincarnated as a slime builds a nation of monsters|2013|12000|Fantasy|Kodansha|Anime & manga|mid",
  "Psycho-Pass|Dormant franchise|Akane Tsunemori|Inspectors police a society where crime is predicted|2012|9000|Sci-Fi|Production I.G|Anime & manga|mid",
  "Serial Experiments Lain|Dormant franchise|Lain Iwakura|A girl blurs the line between reality and the Wired|1998|4000|Sci-Fi|Pioneer|Anime & manga|indie",
  "Paprika|Novel|Paprika|A dream detective enters patients' dreams|1993|4000|Sci-Fi|Tsutsui|Anime & manga|indie",
  "Battle Angel Alita|Graphic novel|Alita|A cyborg girl rediscovered in a scrapyard becomes a hunter-warrior|1990|25000|Sci-Fi|Kodansha|Anime & manga|major",
  "Golden Kamuy|Graphic novel|Saichi Sugimoto|A veteran hunts hidden Ainu gold in Hokkaido|2014|8000|Action|Shueisha|Anime & manga|mid",
  "Kingdom|Graphic novel|Xin|A war orphan rises through the armies of ancient China|2006|15000|Action|Shueisha|Anime & manga|mid",
  "Gurren Lagann|Dormant franchise|Simon|Drill-piloting rebels overthrow a subterranean tyranny|2007|12000|Action|Gainax|Anime & manga|mid",
  "Kill la Kill|Dormant franchise|Ryuko Matoi|A girl with a sentient uniform battles a school ruled by clothing|2013|8000|Action|Trigger|Anime & manga|mid",
  "FLCL|Dormant franchise|Naota Nandaba|A boy is struck by a bass guitar and robots emerge from his head|2000|5000|Comedy|Gainax|Anime & manga|mid",
  "Mazinger|Graphic novel|Koji Kabuto|A giant robot piloted by a teenager defends Earth|1972|15000|Action|Go Nagai / Dynamic Planning|Anime & manga|mid",
  "Black Jack|Graphic novel|Black Jack|An unlicensed genius surgeon operates for a price|1973|9000|Drama|Tezuka Productions|Anime & manga|mid",
  "Dororo|Graphic novel|Hyakkimaru|A boy robbed of his body parts by demons reclaims them|1967|6000|Action|Tezuka Productions|Anime & manga|mid",
  "Nausicaä of the Valley of the Wind|Graphic novel|Nausicaä|A princess seeks peace between humans and a toxic jungle|1982|15000|Sci-Fi|Studio Ghibli|Anime & manga|major",
  "Haikyu!!|Graphic novel|Shoyo Hinata|A short volleyball player strives to reach the top|2012|15000|Sports|Shueisha|Anime & manga|mid",
  "Banana Fish|Graphic novel|Ash Lynx|A gang leader uncovers a conspiracy in New York|1985|4000|Thriller|Shogakukan|Anime & manga|indie",
  "Dorohedoro|Graphic novel|Caiman|A man with a reptile head hunts the sorcerer who cursed him|2000|5000|Fantasy|Shogakukan|Anime & manga|mid",
  "Appleseed|Graphic novel|Deunan Knute|A soldier protects a utopian city of cyborgs|1985|5000|Sci-Fi|Seishinsha|Anime & manga|mid",
  "Golgo 13|Graphic novel|Duke Togo|A legendary assassin takes contracts worldwide|1968|12000|Thriller|Shogakukan|Anime & manga|mid",
  "Lady Snowblood|Graphic novel|Yuki|A woman raised for revenge hunts her family's killers|1972|3000|Action|Koike Estate|Anime & manga|indie",
  "Kirby|Video game|Kirby|A pink puffball inhales enemies across Dream Land|1992|250000|Animation|Nintendo|Video games|blockbuster",
  "Donkey Kong|Video game|Donkey Kong|A gorilla defends his banana hoard on DK Island|1981|300000|Animation|Nintendo|Video games|blockbuster",
  "Star Fox|Video game|Fox McCloud|A team of pilots battles Andross across the Lylat system|1993|60000|Sci-Fi|Nintendo|Video games|major",
  "F-Zero|Video game|Captain Falcon|High-speed futuristic racing|1990|25000|Sci-Fi|Nintendo|Video games|major",
  "Pikmin|Video game|Captain Olimar|A tiny astronaut commands plant-like creatures|2001|30000|Animation|Nintendo|Video games|major",
  "Animal Crossing|Video game|Tom Nook|Build a life in a village of friendly animals|2001|150000|Animation|Nintendo|Video games|blockbuster",
  "Splatoon|Video game|Inkling|Inklings battle turf wars with ink|2015|60000|Animation|Nintendo|Video games|major",
  "Fire Emblem|Video game|Marth|Tactical wars of lords, knights and dragons|1990|90000|Fantasy|Nintendo / Intelligent Systems|Video games|major",
  "Xenoblade|Video game|Shulk|Heroes journey across the bodies of fallen titans|2010|45000|Fantasy|Nintendo / Monolith Soft|Video games|major",
  "EarthBound|Video game|Ness|A boy and friends stop an alien invasion of Eagleland|1989|15000|Comedy|Nintendo / Ape|Video games|mid",
  "Kid Icarus|Video game|Pit|An angel warrior battles Medusa and the underworld|1986|20000|Fantasy|Nintendo|Video games|mid",
  "Punch-Out!!|Video game|Little Mac|A small boxer climbs the ranks against giant opponents|1984|12000|Sports|Nintendo|Video games|mid",
  "Luigi's Mansion|Video game|Luigi|A timid brother vacuums ghosts to rescue Mario|2001|35000|Comedy|Nintendo|Video games|major",
  "Bayonetta|Video game|Bayonetta|An Umbra Witch battles angels|2009|35000|Action|Sega|Video games|major",
  "Persona|Video game|Joker|Students summon Personas to explore the collective unconscious|1996|60000|Fantasy|Atlus / Sega|Video games|major",
  "Shin Megami Tensei|Video game|The Demifiend|Demons, angels and humanity clash over the world's fate|1992|25000|Fantasy|Atlus / Sega|Video games|major",
  "Like a Dragon|Video game|Kazuma Kiryu|Yakuza drama and street brawls in Kamurocho|2005|60000|Thriller|Sega|Video games|major",
  "Shenmue|Video game|Ryo Hazuki|A young martial artist seeks his father's killer|1999|15000|Drama|Sega|Video games|mid",
  "Jet Set Radio|Video game|Beat|Inline skaters tag Tokyo while dodging police|2000|6000|Action|Sega|Video games|mid",
  "Phantasy Star|Video game|Alis Landale|Heroes defend the Algol star system|1987|18000|Sci-Fi|Sega|Video games|mid",
  "Streets of Rage|Video game|Axel Stone|Ex-cops fight a crime syndicate through the city|1991|12000|Action|Sega|Video games|mid",
  "Golden Axe|Video game|Ax Battler|Barbarians quest to defeat Death Adder|1989|6000|Fantasy|Sega|Video games|mid",
  "Mega Man|Video game|Mega Man|A robot hero battles Dr. Wily's robot masters|1987|60000|Sci-Fi|Capcom|Video games|major",
  "Devil May Cry|Video game|Dante|A demon hunter battles the forces of hell|2001|60000|Action|Capcom|Video games|major",
  "Monster Hunter|Video game|The Hunter|Hunters track colossal monsters across wild lands|2004|150000|Fantasy|Capcom|Video games|blockbuster",
  "Ace Attorney|Video game|Phoenix Wright|A defense attorney turns trials around in court|2001|25000|Comedy|Capcom|Video games|major",
  "Dragon's Dogma|Video game|The Arisen|A hero whose heart was taken by a dragon|2012|20000|Fantasy|Capcom|Video games|major",
  "Onimusha|Video game|Samanosuke Akechi|Samurai battle demons in feudal Japan|2001|9000|Action|Capcom|Video games|mid",
  "Ghosts 'n Goblins|Video game|Arthur|A knight rescues a princess from demons|1985|6000|Fantasy|Capcom|Video games|mid",
  "Okami|Video game|Amaterasu|A wolf goddess restores a cursed land with a celestial brush|2006|12000|Fantasy|Capcom|Video games|mid",
  "Dragon Quest|Video game|The Hero|A hero sets out to defeat the Dragonlord|1986|250000|Fantasy|Square Enix|Video games|blockbuster",
  "Chrono|Video game|Crono|Friends travel through time to save the world|1995|35000|Fantasy|Square Enix|Video games|major",
  "Secret of Mana|Video game|Randi|Three heroes seek the Mana Sword|1991|12000|Fantasy|Square Enix|Video games|mid",
  "Octopath Traveler|Video game|Olberic|Eight travelers' tales across the realm of Orsterra|2018|12000|Fantasy|Square Enix|Video games|mid",
  "The World Ends with You|Video game|Neku Sakuraba|Teens play a deadly game in Shibuya|2007|6000|Fantasy|Square Enix|Video games|mid",
  "Tales|Video game|Cress Albane|Heroes journey to protect worlds and spirits|1995|25000|Fantasy|Bandai Namco|Video games|major",
  "Tekken|Video game|Kazuya Mishima|The King of Iron Fist tournament and the Mishima feud|1994|90000|Action|Bandai Namco|Video games|major",
  "Soulcalibur|Video game|Sophitia|Warriors battle for the cursed sword Soul Edge|1995|25000|Action|Bandai Namco|Video games|major",
  "Pac-Man|Video game|Pac-Man|A yellow hero chomps dots while dodging ghosts|1980|150000|Animation|Bandai Namco|Video games|blockbuster",
  "Ace Combat|Video game|Mobius 1|Fighter pilots wage aerial wars over Strangereal|1995|15000|Action|Bandai Namco|Video games|mid",
  "Sekiro|Video game|Wolf|A shinobi seeks to rescue his kidnapped lord|2019|45000|Action|Activision / FromSoftware|Video games|major",
  "Armored Core|Video game|The Raven|Mercenary pilots fight in customizable mechs|1997|20000|Sci-Fi|Bandai Namco / FromSoftware|Video games|mid",
  "Fatal Frame|Video game|Miku Hinasaki|A girl photographs ghosts with a spirit camera|2001|9000|Horror|Koei Tecmo|Video games|mid",
  "Ninja Gaiden|Video game|Ryu Hayabusa|A ninja battles fiends with the Dragon Sword|1988|25000|Action|Koei Tecmo|Video games|major",
  "Dead or Alive|Video game|Kasumi|Martial artists compete in a fighting tournament|1996|15000|Action|Koei Tecmo|Video games|mid",
  "Dynasty Warriors|Video game|Zhao Yun|Warriors of the Three Kingdoms battle vast armies|1997|18000|Action|Koei Tecmo|Video games|mid",
  "Professor Layton|Video game|Hershel Layton|A gentleman professor and his apprentice solve puzzles|2007|20000|Thriller|Level-5|Video games|major",
  "Danganronpa|Video game|Makoto Naegi|Students forced into a deadly mutual killing game|2010|15000|Thriller|Spike Chunsoft|Video games|mid",
  "Zero Escape|Video game|Junpei|Nine strangers trapped in a deadly puzzle game|2009|6000|Thriller|Spike Chunsoft|Video games|mid",
  "Suikoden|Video game|Tir McDohl|A young leader gathers 108 Stars of Destiny|1995|9000|Fantasy|Konami|Video games|mid",
  "Contra|Video game|Bill Rizer|Commandos battle alien invaders|1987|12000|Action|Konami|Video games|mid",
  "Bomberman|Video game|Bomberman|A robot plants bombs in maze battles|1983|15000|Animation|Konami|Video games|mid",
  "Crash Bandicoot|Video game|Crash Bandicoot|A bandicoot battles Dr. Neo Cortex|1996|60000|Animation|Activision|Video games|major",
  "Spyro|Video game|Spyro|A young dragon rescues his elders|1998|45000|Animation|Activision|Video games|major",
  "Jak and Daxter|Video game|Jak|A boy and his ottsel friend battle dark eco|2001|25000|Animation|Sony Interactive Entertainment|Video games|major",
  "Ratchet & Clank|Video game|Ratchet|A lombax and a robot battle galactic threats|2002|45000|Animation|Sony Interactive Entertainment|Video games|major",
  "Sly Cooper|Video game|Sly Cooper|A raccoon thief and his gang pull off heists|2002|15000|Animation|Sony Interactive Entertainment|Video games|mid",
  "Infamous|Video game|Cole MacGrath|A courier gains electrical powers after an explosion|2009|25000|Superhero|Sony Interactive Entertainment|Video games|major",
  "Killzone|Video game|Jan Templar|Human soldiers fight the Helghast|2004|15000|Sci-Fi|Sony Interactive Entertainment|Video games|mid",
  "Twisted Metal|Video game|Sweet Tooth|Vehicular combat in a deadly tournament|1995|12000|Action|Sony Interactive Entertainment|Video games|mid",
  "Gran Turismo|Video game|The Driver|Realistic racing across the world's tracks|1997|35000|Sports|Sony Interactive Entertainment|Video games|major",
  "Ico|Video game|Ico|A horned boy escorts a princess out of a castle|2001|6000|Fantasy|Sony Interactive Entertainment|Video games|mid",
  "The Last Guardian|Video game|The Boy|A boy befriends a giant feathered creature|2016|6000|Fantasy|Sony Interactive Entertainment|Video games|mid",
  "Astro Bot|Video game|Astro|A tiny robot rescues his crew across planets|2018|20000|Animation|Sony Interactive Entertainment|Video games|major",
  "Fable|Video game|The Hero of Oakvale|A hero's choices shape the land of Albion|2004|25000|Fantasy|Xbox Game Studios|Video games|major",
  "Forza|Video game|The Driver|Racing across open roads and tracks|2005|45000|Sports|Xbox Game Studios|Video games|major",
  "Banjo-Kazooie|Video game|Banjo|A bear and bird duo rescue Banjo's sister|1998|15000|Animation|Xbox Game Studios|Video games|mid",
  "Perfect Dark|Video game|Joanna Dark|A secret agent battles conspiracies|2000|12000|Sci-Fi|Xbox Game Studios|Video games|mid",
  "Sea of Thieves|Video game|The Pirate|Pirate crews sail a shared sea|2018|15000|Action|Xbox Game Studios|Video games|mid",
  "Ori|Video game|Ori|A forest spirit restores a dying forest|2015|9000|Fantasy|Xbox Game Studios|Video games|mid",
  "Age of Empires|Video game|The Commander|Civilizations rise through the ages|1997|35000|Action|Xbox Game Studios|Video games|major",
  "Fallout|Video game|The Vault Dweller|Survivors explore a retro-futuristic nuclear wasteland|1997|250000|Sci-Fi|Bethesda Softworks|Video games|blockbuster",
  "The Elder Scrolls|Video game|The Dragonborn|Heroes shape the fate of Tamriel|1994|350000|Fantasy|Bethesda Softworks|Video games|blockbuster",
  "Starfield|Video game|The Explorer|Explorers chart the Settled Systems|2023|60000|Sci-Fi|Bethesda Softworks|Video games|major",
  "Dishonored|Video game|Corvo Attano|A framed bodyguard takes revenge in plague-ridden Dunwall|2012|25000|Thriller|Bethesda Softworks|Video games|major",
  "Prey|Video game|Morgan Yu|A scientist uncovers an alien infestation aboard a space station|2017|9000|Sci-Fi|Bethesda Softworks|Video games|mid",
  "Wolfenstein|Video game|B.J. Blazkowicz|A soldier fights the Nazi regime|1981|45000|Action|Bethesda Softworks|Video games|major",
  "Quake|Video game|Ranger|A lone marine battles Lovecraftian horrors|1996|12000|Horror|Bethesda Softworks|Video games|mid",
  "Dragon Age|Video game|The Warden|Heroes defend Thedas from the Blight|2009|60000|Fantasy|Electronic Arts|Video games|major",
  "Dead Space|Video game|Isaac Clarke|An engineer survives necromorphs aboard a mining ship|2008|35000|Horror|Electronic Arts|Video games|major",
  "Battlefield|Video game|The Soldier|Large-scale modern and historical warfare|2002|90000|Action|Electronic Arts|Video games|major",
  "The Sims|Video game|The Sims|Guide simulated people through everyday life|2000|150000|Comedy|Electronic Arts|Video games|blockbuster",
  "SimCity|Video game|The Mayor|Build and manage a city|1989|25000|Drama|Electronic Arts|Video games|major",
  "Need for Speed|Video game|The Racer|Street racing and police chases|1994|60000|Action|Electronic Arts|Video games|major",
  "Command & Conquer|Video game|Kane|Global war between GDI and the Brotherhood of Nod|1995|25000|Sci-Fi|Electronic Arts|Video games|major",
  "Titanfall|Video game|Jack Cooper|Pilots and their Titans battle on frontier worlds|2014|20000|Sci-Fi|Electronic Arts|Video games|major",
  "Plants vs. Zombies|Video game|Crazy Dave|Homeowners defend against zombie hordes with plants|2009|25000|Comedy|Electronic Arts|Video games|major",
  "Mirror's Edge|Video game|Faith Connors|A courier parkours across a surveillance city|2008|9000|Action|Electronic Arts|Video games|mid",
  "Crysis|Video game|Nomad|Soldiers in nanosuits battle aliens on a tropical island|2007|9000|Sci-Fi|Electronic Arts|Video games|mid",
  "Hitman|Video game|Agent 47|A genetically engineered assassin fulfills contracts|2000|45000|Thriller|IO Interactive|Video games|major",
  "Just Cause|Video game|Rico Rodriguez|An agent topples dictators with a grappling hook|2006|15000|Action|Square Enix|Video games|mid",
  "Thief|Video game|Garrett|A master thief steals through a steampunk city|1998|9000|Thriller|Eidos|Video games|mid",
  "Legacy of Kain|Video game|Kain|A vampire lord defies destiny in Nosgoth|1996|9000|Horror|Crystal Dynamics|Video games|mid",
  "System Shock|Video game|The Hacker|A hacker battles the AI SHODAN aboard a space station|1994|9000|Sci-Fi|Night Dive Studios|Video games|mid",
  "Left 4 Dead|Video game|The Survivors|Survivors fight through zombie hordes|2008|15000|Horror|Valve|Video games|mid",
  "Counter-Strike|Video game|The Operative|Counter-terrorists battle terrorists|2000|45000|Action|Valve|Video games|major",
  "Team Fortress|Video game|The Mercenaries|Mercenary teams battle for control|1999|12000|Comedy|Valve|Video games|mid",
  "Dota|Video game|The Ancients|Heroes battle to destroy the enemy Ancient|2003|60000|Fantasy|Valve|Video games|major",
  "Far Cry|Video game|The Survivor|Open-world battles against tyrants on exotic islands|2004|60000|Action|Ubisoft|Video games|major",
  "Watch Dogs|Video game|Aiden Pearce|Hackers manipulate a connected city|2014|35000|Thriller|Ubisoft|Video games|major",
  "Splinter Cell|Video game|Sam Fisher|A stealth operative undertakes covert missions|2002|25000|Thriller|Ubisoft|Video games|major",
  "Rainbow Six|Video game|The Operator|Counter-terror operators execute tactical missions|1998|35000|Thriller|Ubisoft|Video games|major",
  "Ghost Recon|Video game|The Ghosts|Special forces operate behind enemy lines|2001|20000|Action|Ubisoft|Video games|mid",
  "Tom Clancy's The Division|Video game|The Agent|Agents restore order in a pandemic-stricken New York|2016|20000|Thriller|Ubisoft|Video games|mid",
  "Rayman|Video game|Rayman|A limbless hero saves the Glade of Dreams|1995|15000|Animation|Ubisoft|Video games|mid",
  "Beyond Good & Evil|Video game|Jade|A reporter uncovers an alien conspiracy|2003|6000|Sci-Fi|Ubisoft|Video games|mid",
  "Civilization|Video game|The Leader|Build an empire to stand the test of time|1991|45000|Drama|Take-Two Interactive|Video games|major",
  "XCOM|Video game|The Commander|Humanity defends against alien invasion|1994|25000|Sci-Fi|Take-Two Interactive|Video games|major",
  "Max Payne|Video game|Max Payne|A detective seeks revenge in a noir New York|2001|20000|Thriller|Remedy / Rockstar|Video games|major",
  "Quantum Break|Video game|Jack Joyce|A man gains time powers after an experiment|2016|6000|Sci-Fi|Remedy|Video games|mid",
  "L.A. Noire|Video game|Cole Phelps|A detective investigates crimes in 1940s Los Angeles|2011|12000|Thriller|Rockstar Games|Video games|mid",
  "Bully|Video game|Jimmy Hopkins|A troublemaker navigates a boarding school|2006|6000|Comedy|Rockstar Games|Video games|mid",
  "Heavy Rain|Video game|Ethan Mars|A father searches for his kidnapped son|2010|9000|Thriller|Quantic Dream|Video games|mid",
  "Until Dawn|Video game|Sam|Friends trapped on a mountain face a masked killer|2015|12000|Horror|Sony Interactive Entertainment|Video games|mid",
  "Stardew Valley|Video game|The Farmer|Restore a farm and befriend a village|2016|12000|Animation|ConcernedApe|Video games|mid",
  "Terraria|Video game|The Terrarian|Dig, build and fight across a 2D world|2011|15000|Fantasy|Re-Logic|Video games|mid",
  "Celeste|Video game|Madeline|A young woman climbs a mountain and confronts herself|2018|4000|Drama|Extremely OK Games|Video games|indie",
  "Shovel Knight|Video game|Shovel Knight|A knight rescues his partner with a shovel|2014|4000|Animation|Yacht Club Games|Video games|indie",
  "Dead Cells|Video game|The Prisoner|A prisoner fights through a cursed island|2018|4000|Action|Motion Twin|Video games|indie",
  "Slay the Spire|Video game|The Ironclad|Climb a spire building a deck of cards|2019|4000|Fantasy|Mega Crit|Video games|indie",
  "Subnautica|Video game|Ryley Robinson|A crash survivor explores an alien ocean|2018|9000|Sci-Fi|Unknown Worlds|Video games|mid",
  "No Man's Sky|Video game|The Traveller|Explore a procedurally generated universe|2016|15000|Sci-Fi|Hello Games|Video games|mid",
  "Fortnite|Video game|The Looper|Battle royale on an ever-changing island|2017|600000|Action|Epic Games|Video games|blockbuster",
  "Overwatch|Video game|Tracer|Heroes battle across a near-future world|2016|150000|Sci-Fi|Blizzard Entertainment|Video games|blockbuster",
  "Roblox|Video game|The Builder|A platform of user-created worlds|2006|400000|Animation|Roblox Corporation|Video games|blockbuster",
  "Among Us|Video game|The Crewmate|Crewmates find the impostors among them|2018|9000|Comedy|Innersloth|Video games|mid",
  "Deltarune|Video game|Kris|A teen enters a dark world of heroes|2018|6000|Fantasy|Toby Fox|Video games|mid",
  "Bendy and the Ink Machine|Video game|Henry Stein|A cartoonist returns to a studio haunted by ink creatures|2017|6000|Horror|Joey Drew Studios|Video games|mid",
  "Little Nightmares|Video game|Six|A small girl escapes a grotesque world|2017|6000|Horror|Bandai Namco|Video games|mid",
  "Limbo|Video game|The Boy|A boy searches for his sister in a dark world|2010|2500|Horror|Playdead|Video games|indie",
  "Inside|Video game|The Boy|A boy infiltrates a sinister facility|2016|2500|Horror|Playdead|Video games|indie",
  "Amnesia|Video game|Daniel|An amnesiac explores a castle hunted by horrors|2010|4000|Horror|Frictional Games|Video games|indie",
  "Outlast|Video game|Miles Upshur|A journalist investigates an asylum with only a camcorder|2013|6000|Horror|Red Barrels|Video games|mid",
  "Journey|Video game|The Traveler|A robed figure journeys toward a distant mountain|2012|3000|Fantasy|Annapurna Interactive|Video games|indie",
  "Firewatch|Video game|Henry|A fire lookout unravels a mystery in the Wyoming wilderness|2016|3000|Drama|Campo Santo|Video games|indie",
  "What Remains of Edith Finch|Video game|Edith Finch|A young woman explores her family's strange deaths|2017|2500|Drama|Annapurna Interactive|Video games|indie",
  "Hellblade|Video game|Senua|A Pict warrior journeys into Helheim|2017|9000|Action|Ninja Theory|Video games|mid",
  "Sifu|Video game|The Student|A kung fu student seeks revenge against five assassins|2022|6000|Action|Sloclap|Video games|mid",
  "Hi-Fi Rush|Video game|Chai|A wannabe rockstar fights to the beat|2023|4000|Comedy|Bethesda Softworks|Video games|indie",
  "Palworld|Video game|The Survivor|Survive and craft with creatures on an island|2024|15000|Animation|Pocketpair|Video games|mid",
  "Divinity|Video game|The Godwoken|Heroes battle the Void across Rivellon|2002|15000|Fantasy|Larian Studios|Video games|mid",
  "Planescape: Torment|Video game|The Nameless One|An immortal seeks to know what can change the nature of a man|1999|6000|Fantasy|Beamdog|Video games|mid",
  "Pathfinder|Dormant franchise|The Pathfinder|Adventurers explore the world of Golarion|2009|6000|Fantasy|Paizo|Tabletop & toys|mid",
  "The Twilight Zone|Dormant franchise|Rod Serling|Strange tales of science fiction, fantasy and morality|1959|60000|Sci-Fi|CBS Studios|Television|major",
  "The X-Files|Dormant franchise|Fox Mulder|FBI agents investigate paranormal cases and a government conspiracy|1993|60000|Sci-Fi|20th Television|Television|major",
  "Buffy the Vampire Slayer|Dormant franchise|Buffy Summers|A teenage girl chosen to fight vampires and demons|1997|45000|Horror|20th Television|Television|major",
  "Firefly|Dormant franchise|Malcolm Reynolds|A crew of outlaws fly a spaceship on the frontier|2002|25000|Sci-Fi|20th Television|Television|major",
  "Lost|Dormant franchise|Jack Shephard|Survivors of a plane crash uncover the mysteries of an island|2004|35000|Thriller|ABC Signature|Television|major",
  "Breaking Bad|Dormant franchise|Walter White|A chemistry teacher turns to cooking meth|2008|60000|Thriller|Sony Pictures Television|Television|major",
  "The Sopranos|Dormant franchise|Tony Soprano|A New Jersey mob boss juggles family and crime|1999|35000|Thriller|Warner Bros. Television|Television|major",
  "The Wire|Dormant franchise|Jimmy McNulty|Baltimore police, dealers and institutions collide|2002|15000|Thriller|Warner Bros. Television|Television|major",
  "Mad Men|Dormant franchise|Don Draper|Advertising executives navigate 1960s Madison Avenue|2007|12000|Drama|Lionsgate Television|Television|mid",
  "Stranger Things|Dormant franchise|Eleven|Kids in a small town confront monsters from the Upside Down|2016|250000|Sci-Fi|Netflix|Television|blockbuster",
  "Westworld|Dormant franchise|Dolores Abernathy|Androids in a Wild West theme park gain consciousness|1973|45000|Sci-Fi|Warner Bros. Television|Television|major",
  "Black Mirror|Dormant franchise|The Anthology|Standalone tales of technology's dark side|2011|35000|Sci-Fi|Banijay|Television|major",
  "The Crown|Dormant franchise|Queen Elizabeth II|The reign of Queen Elizabeth II|2016|15000|Drama|Sony Pictures Television|Television|mid",
  "Downton Abbey|Dormant franchise|Lady Mary Crawley|An aristocratic family and their servants through upheaval|2010|25000|Drama|Carnival Films|Television|major",
  "Peaky Blinders|Dormant franchise|Tommy Shelby|A Birmingham gang rises after World War I|2013|35000|Thriller|BBC Studios|Television|major",
  "True Detective|Dormant franchise|Rust Cohle|Detectives investigate haunting crimes across seasons|2014|20000|Thriller|Warner Bros. Television|Television|major",
  "Fargo|Dormant franchise|Lorne Malvo|Crime stories across the Midwest|2014|15000|Thriller|MGM Television|Television|mid",
  "Supernatural|Dormant franchise|Sam Winchester|Brothers hunt demons, ghosts and monsters across America|2005|35000|Horror|Warner Bros. Television|Television|major",
  "Charmed|Dormant franchise|Prue Halliwell|Three sisters discover they are witches|1998|15000|Fantasy|CBS Studios|Television|mid",
  "The Vampire Diaries|Book series|Elena Gilbert|A teenager torn between two vampire brothers|1991|15000|Drama|Alloy Entertainment|Novels & series|mid",
  "True Blood|Novel|Sookie Stackhouse|A telepathic waitress falls for a vampire in Louisiana|2001|12000|Fantasy|Harris|Novels & series|mid",
  "The Magicians|Novel|Quentin Coldwater|A depressed graduate discovers a secret school of magic|2009|9000|Fantasy|Grossman|Novels & series|mid",
  "Heroes|Dormant franchise|Hiro Nakamura|Ordinary people discover extraordinary abilities|2006|15000|Superhero|NBCUniversal|Television|mid",
  "Prison Break|Dormant franchise|Michael Scofield|A man breaks his brother out of prison|2005|12000|Thriller|20th Television|Television|mid",
  "24|Dormant franchise|Jack Bauer|A counter-terror agent races against the clock|2001|25000|Thriller|20th Television|Television|major",
  "Fringe|Dormant franchise|Olivia Dunham|Agents investigate fringe science cases across parallel universes|2008|12000|Sci-Fi|Warner Bros. Television|Television|mid",
  "Orphan Black|Dormant franchise|Sarah Manning|A con artist discovers she is one of many clones|2013|6000|Sci-Fi|BBC Studios|Television|mid",
  "Sense8|Dormant franchise|The Sensates|Eight strangers become psychically linked|2015|5000|Sci-Fi|Netflix|Television|indie",
  "Dark|Dormant franchise|Jonas Kahnwald|Disappearances expose time travel across generations in a German town|2017|9000|Sci-Fi|Netflix|Television|mid",
  "The Prisoner|Dormant franchise|Number Six|A former spy is held in a mysterious village|1967|9000|Thriller|ITV Studios|Television|mid",
  "The Saint|Novel|Simon Templar|A charming vigilante adventurer|1928|6000|Action|Charteris Estate|Novels & series|mid",
  "MacGyver|Dormant franchise|Angus MacGyver|A resourceful agent solves problems with everyday objects|1985|15000|Action|CBS Studios|Television|mid",
  "Knight Rider|Dormant franchise|Michael Knight|A crime fighter and his talking car KITT|1982|18000|Action|NBCUniversal|Television|mid",
  "The A-Team|Dormant franchise|Hannibal Smith|Former commandos work as soldiers of fortune|1983|18000|Action|NBCUniversal|Television|mid",
  "Magnum, P.I.|Dormant franchise|Thomas Magnum|A private investigator in Hawaii|1980|9000|Action|NBCUniversal|Television|mid",
  "Miami Vice|Dormant franchise|Sonny Crockett|Undercover detectives fight crime in Miami|1984|12000|Thriller|NBCUniversal|Television|mid",
  "Columbo|Dormant franchise|Columbo|A rumpled detective outwits clever murderers|1968|12000|Thriller|NBCUniversal|Television|mid",
  "Law & Order|Dormant franchise|The Detectives|Police and prosecutors pursue justice in New York|1990|25000|Thriller|NBCUniversal|Television|major",
  "CSI|Dormant franchise|Gil Grissom|Crime scene investigators solve murders|2000|20000|Thriller|CBS Studios|Television|major",
  "NCIS|Dormant franchise|Leroy Jethro Gibbs|Naval investigators solve crimes|2003|15000|Thriller|CBS Studios|Television|mid",
  "Criminal Minds|Dormant franchise|Aaron Hotchner|FBI profilers hunt serial criminals|2005|12000|Thriller|CBS Studios|Television|mid",
  "Friends|Dormant franchise|Rachel Green|Six friends navigate life and love in New York|1994|45000|Comedy|Warner Bros. Television|Television|major",
  "Seinfeld|Dormant franchise|Jerry Seinfeld|A show about nothing|1989|25000|Comedy|Sony Pictures Television|Television|major",
  "The Office|Dormant franchise|Michael Scott|Mockumentary of a paper company's office|2001|35000|Comedy|NBCUniversal|Television|major",
  "Parks and Recreation|Dormant franchise|Leslie Knope|Local government workers in Pawnee, Indiana|2009|9000|Comedy|NBCUniversal|Television|mid",
  "Arrested Development|Dormant franchise|Michael Bluth|A dysfunctional wealthy family loses its fortune|2003|6000|Comedy|20th Television|Television|mid",
  "The Simpsons|Dormant franchise|Homer Simpson|A yellow family in Springfield|1989|600000|Animation|20th Television|Television|blockbuster",
  "Family Guy|Dormant franchise|Peter Griffin|An animated family's outrageous misadventures|1999|90000|Animation|20th Television|Television|major",
  "South Park|Dormant franchise|Stan Marsh|Four boys in a Colorado mountain town|1997|90000|Animation|Paramount|Television|major",
  "Futurama|Dormant franchise|Fry|A pizza delivery boy frozen into the year 3000|1999|45000|Animation|20th Television|Television|major",
  "King of the Hill|Dormant franchise|Hank Hill|A propane salesman and his Texas family|1997|15000|Animation|20th Television|Television|mid",
  "Archer|Dormant franchise|Sterling Archer|A spy agency run by the hero's mother|2009|12000|Comedy|FX Productions|Television|mid",
  "Rick and Morty|Dormant franchise|Rick Sanchez|A genius scientist drags his grandson across dimensions|2013|150000|Animation|Warner Bros. Television|Television|blockbuster",
  "BoJack Horseman|Dormant franchise|BoJack Horseman|A washed-up sitcom star, a horse, in Hollywood|2014|12000|Drama|Tornante / Netflix|Television|mid",
  "Adventure Time|Dormant franchise|Finn|A boy and his magical dog explore the Land of Ooo|2010|35000|Animation|Warner Bros. Television|Television|major",
  "Steven Universe|Dormant franchise|Steven Universe|A boy joins the Crystal Gems to protect Earth|2013|25000|Animation|Warner Bros. Television|Television|major",
  "Gravity Falls|Dormant franchise|Dipper Pines|Twins uncover mysteries in a strange Oregon town|2012|35000|Animation|Disney Television Animation|Television|major",
  "Avatar: The Last Airbender|Dormant franchise|Aang|The last Airbender masters the elements to restore balance|2005|150000|Animation|Paramount|Television|blockbuster",
  "Scooby-Doo|Dormant franchise|Scooby-Doo|Mystery Inc. unmasks monsters|1969|250000|Animation|Warner Bros. Animation|Television|blockbuster",
  "Looney Tunes|Dormant franchise|Bugs Bunny|Bugs Bunny, Daffy Duck and friends|1930|350000|Animation|Warner Bros. Animation|Television|blockbuster",
  "Tom and Jerry|Dormant franchise|Tom|A cat and mouse chase each other endlessly|1940|200000|Animation|Warner Bros. Animation|Television|blockbuster",
  "The Flintstones|Dormant franchise|Fred Flintstone|A Stone Age family in Bedrock|1960|60000|Animation|Warner Bros. Animation|Television|major",
  "The Jetsons|Dormant franchise|George Jetson|A family lives in a futuristic city|1962|45000|Animation|Warner Bros. Animation|Television|major",
  "Yogi Bear|Dormant franchise|Yogi Bear|A picnic-basket-stealing bear in Jellystone Park|1958|25000|Animation|Warner Bros. Animation|Television|major",
  "Johnny Quest|Dormant franchise|Jonny Quest|A boy adventurer and his family battle villains worldwide|1964|15000|Animation|Warner Bros. Animation|Television|mid",
  "Inspector Gadget|Dormant franchise|Inspector Gadget|A bumbling cyborg detective fights Dr. Claw|1983|25000|Animation|WildBrain|Television|major",
  "My Little Pony|Dormant franchise|Twilight Sparkle|Ponies learn friendship in Equestria|1983|90000|Animation|Hasbro|Tabletop & toys|major",
  "G.I. Joe|Dormant franchise|Duke|A special mission force battles the terrorist Cobra|1964|150000|Action|Hasbro|Tabletop & toys|blockbuster",
  "She-Ra|Dormant franchise|Adora|A princess leads a rebellion against the Horde|1985|45000|Animation|Mattel|Tabletop & toys|major",
  "Barbie|Dormant franchise|Barbie|A fashion doll and her world of dreams and careers|1959|600000|Comedy|Mattel|Tabletop & toys|blockbuster",
  "Hot Wheels|Dormant franchise|The Driver|Die-cast cars and high-speed stunts|1968|60000|Animation|Mattel|Tabletop & toys|major",
  "Monster High|Dormant franchise|Frankie Stein|The teenage children of famous monsters|2010|25000|Animation|Mattel|Tabletop & toys|major",
  "Care Bears|Dormant franchise|Tenderheart Bear|Colorful bears spread caring from Care-a-Lot|1981|15000|Animation|Cloudco Entertainment|Tabletop & toys|mid",
  "Yu-Gi-Oh!|Graphic novel|Yugi Mutou|A boy duels with ancient Egyptian magic cards|1996|250000|Animation|Konami / Shueisha|Anime & manga|blockbuster",
  "Digimon|Dormant franchise|Tai Kamiya|Children partner with digital monsters|1997|90000|Animation|Bandai|Anime & manga|major",
  "Beyblade|Dormant franchise|Tyson Granger|Bladers battle with spinning tops|1999|25000|Animation|Takara Tomy / d-rights|Anime & manga|major",
  "Bakugan|Dormant franchise|Dan Kuso|Kids battle with transforming ball creatures|2007|15000|Animation|Spin Master|Anime & manga|mid",
  "Tamagotchi|Dormant franchise|Mametchi|Pocket digital pets|1996|15000|Animation|Bandai|Tabletop & toys|mid",
  "Kamen Rider|Dormant franchise|Takeshi Hongo|Masked heroes on motorcycles battle evil organizations|1971|60000|Action|Toei|Television|major",
  "Gamera|Dormant franchise|Gamera|A giant turtle kaiju defends Earth|1965|25000|Action|Kadokawa|Classic franchises|major",
  "Men in Black|Comic book|Agent J|Secret agents monitor alien activity on Earth|1990|90000|Sci-Fi|Malibu / Marvel|Comics & graphic novels|major",
  "The Mask|Comic book|Stanley Ipkiss|A magical mask unleashes its wearer's wildest impulses|1989|25000|Comedy|Dark Horse|Comics & graphic novels|major",
  "Pacific Rim|Dormant franchise|Raleigh Becket|Pilots control giant robots to fight kaiju|2013|45000|Sci-Fi|Legendary|Classic franchises|major",
  "Beetlejuice|Dormant franchise|Beetlejuice|A mischievous bio-exorcist haunts a Connecticut house|1988|60000|Comedy|Warner Bros.|Classic franchises|major",
  "The Addams Family|Dormant franchise|Gomez Addams|A macabre family delights in the ghoulish|1938|120000|Comedy|Metro-Goldwyn-Mayer|Classic franchises|blockbuster",
  "Ghostbusters|Dormant franchise|Peter Venkman|Paranormal investigators catch ghosts in New York|1984|250000|Comedy|Sony Pictures|Classic franchises|blockbuster",
  "Back to the Future|Dormant franchise|Marty McFly|A teenager travels through time in a DeLorean|1985|200000|Sci-Fi|Universal Pictures|Classic franchises|blockbuster",
  "Indiana Jones|Dormant franchise|Indiana Jones|An archaeologist adventurer hunts legendary artifacts|1981|900000|Action|Lucasfilm|Classic franchises|blockbuster",
  "Rocky|Dormant franchise|Rocky Balboa|A Philadelphia club fighter gets a shot at the title|1976|150000|Sports|MGM / United Artists|Classic franchises|blockbuster",
  "Rambo|Novel|John Rambo|A troubled Vietnam veteran fights for survival|1972|60000|Action|Morrell|Novels & series|major",
  "RoboCop|Dormant franchise|RoboCop|A murdered officer rebuilt as a cyborg police officer|1987|60000|Sci-Fi|Amazon MGM Studios|Classic franchises|major",
  "The Karate Kid|Dormant franchise|Daniel LaRusso|A teenager learns karate from a wise mentor|1984|90000|Sports|Sony Pictures|Classic franchises|major",
  "Die Hard|Novel|John McClane|A cop battles terrorists in a Los Angeles skyscraper|1979|90000|Action|Universal Pictures|Classic franchises|major",
  "Lethal Weapon|Dormant franchise|Martin Riggs|A reckless cop and his partner take down criminals|1987|45000|Action|Warner Bros.|Classic franchises|major",
  "Beverly Hills Cop|Dormant franchise|Axel Foley|A Detroit detective investigates in Beverly Hills|1984|35000|Comedy|Paramount Pictures|Classic franchises|major",
  "Top Gun|Dormant franchise|Pete Mitchell|Elite naval aviators train and fight|1986|150000|Action|Paramount Pictures|Classic franchises|blockbuster",
  "The Mummy|Dormant franchise|Rick O'Connell|Adventurers awaken an ancient Egyptian priest|1932|60000|Action|Universal Pictures|Classic franchises|major",
  "Jumanji|Novel|Alan Parrish|A board game pulls players into a jungle world|1981|90000|Fantasy|Van Allsburg / Sony|Classic franchises|major",
  "Clue|Dormant franchise|Mr. Boddy|Guests solve a murder in a mansion|1949|35000|Comedy|Hasbro|Tabletop & toys|major",
  "Monopoly|Dormant franchise|Mr. Monopoly|Players buy and trade properties to bankrupt rivals|1935|25000|Comedy|Hasbro|Tabletop & toys|major",
  "Battleship|Dormant franchise|The Admiral|Naval fleets battle an alien invasion|1967|15000|Sci-Fi|Hasbro|Tabletop & toys|mid",
  "Ouija|Dormant franchise|The Spirit Board|A spirit board opens a door to the dead|1891|15000|Horror|Hasbro|Tabletop & toys|mid",
  "Candyland|Dormant franchise|King Kandy|A journey through a candy kingdom|1949|6000|Animation|Hasbro|Tabletop & toys|mid",
  "Vampire: The Masquerade|Dormant franchise|The Kindred|Vampires scheme in the shadows of modern cities|1991|15000|Horror|Paradox Interactive|Tabletop & toys|mid",
  "Call of Cthulhu|Novel|Cthulhu|Investigators confront cosmic horrors|1928|0|Horror|Public domain|Novels & series|pd",
  "Arkham Horror|Dormant franchise|The Investigators|Investigators battle cosmic horrors in Arkham|1987|6000|Horror|Fantasy Flight Games|Tabletop & toys|mid",
  "Catan|Dormant franchise|The Settlers|Settlers trade and build on an island|1995|4000|Drama|Catan GmbH|Tabletop & toys|indie",
  "Gloomhaven|Dormant franchise|The Mercenaries|Mercenaries adventure through a fantasy world|2017|3000|Fantasy|Cephalofair Games|Tabletop & toys|indie",
  "Risk|Dormant franchise|The General|Armies conquer the world|1957|4000|Action|Hasbro|Tabletop & toys|indie",
  "Cats|Stage play|Grizabella|Jellicle cats gather to choose one to ascend|1981|25000|Musical|Really Useful Group|Stage|major",
  "The Lion King|Dormant franchise|Simba|A lion prince returns to reclaim Pride Rock|1994|900000|Animation|Disney|Classic franchises|blockbuster",
  "Grease|Stage play|Danny Zuko|High school romance and rock and roll in the 1950s|1971|15000|Musical|Samuel French|Stage|mid",
  "Annie|Stage play|Annie|An optimistic orphan finds a home with a billionaire|1977|18000|Musical|Tribune|Stage|mid",
  "The Sound of Music|Stage play|Maria|A governess brings music to a family in Austria|1959|15000|Musical|Rodgers & Hammerstein|Stage|mid",
  "Oklahoma!|Stage play|Curly McLain|Cowboys and farmers court on the frontier|1943|5000|Musical|Rodgers & Hammerstein|Stage|mid",
  "The King and I|Stage play|Anna Leonowens|A British teacher tutors the King of Siam's children|1951|5000|Musical|Rodgers & Hammerstein|Stage|mid",
  "West Side Story|Stage play|Tony|Rival gangs and doomed love in 1950s New York|1957|20000|Musical|Laurents / Bernstein Estates|Stage|major",
  "Guys and Dolls|Stage play|Sky Masterson|Gamblers and missionaries in Damon Runyon's New York|1950|4000|Musical|Music Theatre International|Stage|mid",
  "Gypsy|Stage play|Rose|A stage mother pushes her daughters to stardom|1959|4000|Musical|Music Theatre International|Stage|mid",
  "Cabaret|Stage play|Sally Bowles|A cabaret singer in Weimar Berlin|1966|6000|Musical|Roundabout|Stage|mid",
  "Jesus Christ Superstar|Stage play|Jesus|The last days of Jesus told through rock music|1970|9000|Musical|Really Useful Group|Stage|mid",
  "Evita|Stage play|Eva Perón|The rise of Argentina's first lady|1976|6000|Musical|Really Useful Group|Stage|mid",
  "Rent|Stage play|Mark Cohen|Young artists struggle with love and AIDS in the East Village|1996|9000|Musical|Music Theatre International|Stage|mid",
  "Into the Woods|Stage play|The Baker|Fairy-tale characters venture into the woods|1987|12000|Musical|Music Theatre International|Stage|mid",
  "Little Shop of Horrors|Stage play|Seymour Krelborn|A nerdy florist raises a man-eating plant|1982|9000|Musical|Music Theatre International|Stage|mid",
  "The Rocky Horror Show|Stage play|Frank-N-Furter|A couple stumbles into a castle of aliens|1973|9000|Musical|Rocky Horror|Stage|mid",
  "Miss Saigon|Stage play|Kim|A tragic romance during the fall of Saigon|1989|6000|Musical|Cameron Mackintosh|Stage|mid",
  "Six|Stage play|The Queens|Henry VIII's six wives compete in a pop concert|2017|6000|Musical|Six the Musical|Stage|mid",
  "Hairspray|Stage play|Tracy Turnblad|A teenager dances for integration on a TV show|2002|6000|Musical|Music Theatre International|Stage|mid",
  "Legally Blonde|Stage play|Elle Woods|A sorority girl goes to Harvard Law|2007|5000|Musical|Music Theatre International|Stage|mid",
  "Mean Girls|Stage play|Cady Heron|A girl raised in Africa navigates high school cliques|2017|6000|Musical|Music Theatre International|Stage|mid",
  "Mamma Mia!|Stage play|Sophie Sheridan|A bride-to-be invites three possible fathers to her wedding|1999|9000|Musical|Littlestar|Stage|mid",
  "Jersey Boys|Stage play|Frankie Valli|The rise of Frankie Valli and the Four Seasons|2005|5000|Musical|Dodger Theatricals|Stage|mid",
  "A Chorus Line|Stage play|Cassie|Dancers audition for a Broadway chorus|1975|3000|Musical|Music Theatre International|Stage|indie",
  "Dreamgirls|Stage play|Effie White|A girl group's rise in the 1960s|1981|4000|Musical|Music Theatre International|Stage|mid",
  "The Wiz|Stage play|Dorothy|A soul retelling of The Wizard of Oz|1974|5000|Musical|Music Theatre International|Stage|mid",
  "Moulin Rouge!|Stage play|Satine|A courtesan and a writer fall in love in Paris|2001|6000|Musical|Global Creatures|Stage|mid",
  "In the Heights|Stage play|Usnavi|A day in the life of a Washington Heights neighborhood|2005|5000|Musical|Miranda|Stage|mid",
  "Spring Awakening|Stage play|Melchior|Teenagers awaken to sexuality in 1890s Germany|2006|3000|Musical|Music Theatre International|Stage|indie",
  "Avenue Q|Stage play|Princeton|Puppets and humans navigate adulthood|2003|2500|Musical|Music Theatre International|Stage|indie",
  "Newsies|Stage play|Jack Kelly|Newsboys strike against publishing tycoons in 1899|2011|4000|Musical|Disney|Stage|mid",
  "Billy Elliot|Stage play|Billy Elliot|A miner's son discovers ballet during a strike|2005|5000|Musical|Universal|Stage|mid",
  "Becoming|Biography|Michelle Obama|The former First Lady's memoir|2018|6000|Drama|Obama|Biography & non-fiction|mid",
  "Wild|Biography|Cheryl Strayed|A grieving woman hikes the Pacific Crest Trail|2012|4000|Drama|Strayed|Biography & non-fiction|mid",
  "Hillbilly Elegy|Biography|J. D. Vance|A memoir of Appalachian family and culture|2016|3000|Drama|Vance|Biography & non-fiction|indie",
  "Night|Biography|Elie Wiesel|A teenager's survival of the Holocaust|1956|3000|Drama|Wiesel Estate|Biography & non-fiction|indie",
  "The Lost City of Z|Biography|Percy Fawcett|An explorer vanishes searching for a lost Amazon city|2009|4000|Action|Grann|Biography & non-fiction|mid",
  "When Breath Becomes Air|Biography|Paul Kalanithi|A neurosurgeon faces terminal cancer|2016|2000|Drama|Kalanithi Estate|Biography & non-fiction|indie",
  "Brain on Fire|Biography|Susannah Cahalan|A journalist's battle with a rare autoimmune disease|2012|2000|Drama|Cahalan|Biography & non-fiction|indie",
  "Eat Pray Love|Biography|Elizabeth Gilbert|A writer travels Italy, India and Indonesia|2006|4000|Drama|Gilbert|Biography & non-fiction|mid",
  "Apollo 13|Biography|Jim Lovell|Astronauts fight to survive a crippled moon mission|1994|6000|Drama|Lovell / Kluger|Biography & non-fiction|mid",
  "Rocket Boys|Biography|Homer Hickam|Coal miners' sons build rockets in West Virginia|1998|3000|Drama|Hickam|Biography & non-fiction|indie",
  "The Pursuit of Happyness|Biography|Chris Gardner|A struggling salesman becomes a stockbroker|2006|4000|Drama|Gardner|Biography & non-fiction|mid",
  "Erin Brockovich|Biography|Erin Brockovich|A legal clerk takes on a utility over contaminated water|2000|3000|Drama|Brockovich|Biography & non-fiction|indie",
  "12 Years a Slave|Biography|Solomon Northup|A free man kidnapped and sold into slavery|1853|0|Drama|Public domain|Biography & non-fiction|pd",
  "Narrative of the Life of Frederick Douglass|Biography|Frederick Douglass|An enslaved man's journey to freedom|1845|0|Drama|Public domain|Biography & non-fiction|pd",
  "The Interesting Narrative of Olaudah Equiano|Biography|Olaudah Equiano|A formerly enslaved man's life and abolition|1789|0|Drama|Public domain|Biography & non-fiction|pd",
  "A Tale of Two Cities|Novel|Sydney Carton|Love and sacrifice during the French Revolution|1859|0|Drama|Public domain|Novels & series|pd",
  "Great Expectations|Novel|Pip|An orphan rises with a mysterious fortune|1861|0|Drama|Public domain|Novels & series|pd",
  "David Copperfield|Novel|David Copperfield|A young man's journey through Victorian England|1850|0|Drama|Public domain|Novels & series|pd",
  "Sense and Sensibility|Novel|Elinor Dashwood|Two sisters navigate love and heartbreak|1811|0|Romance|Public domain|Novels & series|pd",
  "Emma|Novel|Emma Woodhouse|A matchmaking young woman learns humility|1815|0|Romance|Public domain|Novels & series|pd",
  "Persuasion|Novel|Anne Elliot|A woman reunites with a lost love years later|1817|0|Romance|Public domain|Novels & series|pd",
  "Northanger Abbey|Novel|Catherine Morland|A young woman obsessed with gothic novels|1817|0|Comedy|Public domain|Novels & series|pd",
  "Mansfield Park|Novel|Fanny Price|A poor niece grows up among wealthy cousins|1814|0|Drama|Public domain|Novels & series|pd",
  "Middlemarch|Novel|Dorothea Brooke|Provincial life and idealism in Victorian England|1871|0|Drama|Public domain|Novels & series|pd",
  "Vanity Fair|Novel|Becky Sharp|A cunning woman climbs Regency society|1848|0|Drama|Public domain|Novels & series|pd",
  "The Moonstone|Novel|Franklin Blake|A stolen diamond and an early detective mystery|1868|0|Thriller|Public domain|Novels & series|pd",
  "The Woman in White|Novel|Walter Hartright|A conspiracy against two sisters|1859|0|Thriller|Public domain|Novels & series|pd",
  "Carmilla|Novel|Carmilla|A vampire seduces a young woman|1872|0|Horror|Public domain|Novels & series|pd",
  "The Island of Doctor Moreau|Novel|Edward Prendick|A shipwrecked man finds a scientist creating beast-men|1896|0|Horror|Public domain|Novels & series|pd",
  "The First Men in the Moon|Novel|Mr. Bedford|Two men travel to the moon and meet the Selenites|1901|0|Sci-Fi|Public domain|Novels & series|pd",
  "She|Novel|Ayesha|Explorers discover an immortal queen in Africa|1887|0|Fantasy|Public domain|Novels & series|pd",
  "Ivanhoe|Novel|Wilfred of Ivanhoe|A disinherited knight in medieval England|1819|0|Action|Public domain|Novels & series|pd",
  "Kidnapped|Novel|David Balfour|A young Scot is kidnapped and escapes across the Highlands|1886|0|Action|Public domain|Novels & series|pd",
  "The Red Badge of Courage|Novel|Henry Fleming|A young soldier faces fear in the Civil War|1895|0|Drama|Public domain|Novels & series|pd",
  "Uncle Tom's Cabin|Novel|Uncle Tom|The cruelty of slavery in the antebellum South|1852|0|Drama|Public domain|Novels & series|pd",
  "A Little Princess|Novel|Sara Crewe|A wealthy girl is reduced to servitude at boarding school|1905|0|Drama|Public domain|Novels & series|pd",
  "The Railway Children|Novel|Bobbie|Three siblings move near a railway after their father's disappearance|1906|0|Drama|Public domain|Novels & series|pd",
  "The Jungle Book|Novel|Mowgli|A boy raised by wolves in the Indian jungle|1894|0|Fantasy|Public domain|Novels & series|pd",
  "Kim|Novel|Kim|An Irish orphan becomes a player in the Great Game|1901|0|Action|Public domain|Novels & series|pd",
  "The Adventures of Pinocchio|Novel|Pinocchio|A wooden puppet learns to become a real boy|1883|0|Fantasy|Public domain|Novels & series|pd",
  "Heidi|Novel|Heidi|An orphan girl lives with her grandfather in the Alps|1881|0|Drama|Public domain|Novels & series|pd",
  "Black Beauty|Novel|Black Beauty|A horse recounts his life with many owners|1877|0|Drama|Public domain|Novels & series|pd",
  "The Swiss Family Robinson|Novel|The Robinson Family|A shipwrecked family builds a life on an island|1812|0|Action|Public domain|Novels & series|pd",
  "The Mysterious Island|Novel|Cyrus Smith|Castaways build a civilization on a remote island|1875|0|Sci-Fi|Public domain|Novels & series|pd",
  "From the Earth to the Moon|Novel|Impey Barbicane|A gun club launches a projectile to the moon|1865|0|Sci-Fi|Public domain|Novels & series|pd",
  "Winnie-the-Pooh|Novel|Winnie-the-Pooh|A bear and his friends in the Hundred Acre Wood|1926|0|Animation|Public domain|Novels & series|pd",
  "Bambi|Novel|Bambi|A young deer grows up in the forest|1923|0|Drama|Public domain|Novels & series|pd",
  "The Tale of Peter Rabbit|Novel|Peter Rabbit|A mischievous rabbit sneaks into Mr. McGregor's garden|1902|0|Animation|Public domain|Novels & series|pd",
  "The Velveteen Rabbit|Novel|The Velveteen Rabbit|A stuffed rabbit longs to become real|1922|0|Animation|Public domain|Novels & series|pd",
  "The Wonderful Adventures of Nils|Novel|Nils Holgersson|A boy journeys across Sweden on the back of a goose|1906|0|Fantasy|Public domain|Novels & series|pd",
  "The Prince and the Pauper|Novel|Tom Canty|A prince and a pauper swap places|1881|0|Drama|Public domain|Novels & series|pd",
  "A Connecticut Yankee in King Arthur's Court|Novel|Hank Morgan|A 19th-century man wakes in Camelot|1889|0|Comedy|Public domain|Novels & series|pd",
  "The Man in the Iron Mask|Novel|d'Artagnan|Musketeers uncover a royal prisoner|1847|0|Action|Public domain|Novels & series|pd",
  "Billy Budd|Novel|Billy Budd|An innocent sailor faces naval justice|1924|0|Drama|Public domain|Novels & series|pd",
  "Flatland|Novel|A Square|A square discovers higher dimensions|1884|0|Sci-Fi|Public domain|Novels & series|pd",
  "Candide|Novel|Candide|A naive young man travels a cruel world|1759|0|Comedy|Public domain|Novels & series|pd",
  "The Divine Comedy|Novel|Dante|A journey through Hell, Purgatory and Paradise|1320|0|Fantasy|Public domain|Novels & series|pd",
  "Paradise Lost|Novel|Satan|The fall of Lucifer and of man|1667|0|Fantasy|Public domain|Novels & series|pd",
  "The Aeneid|Novel|Aeneas|A Trojan hero journeys to found Rome|-19|0|Action|Public domain|Novels & series|pd",
  "The Epic of Gilgamesh|Novel|Gilgamesh|A king seeks immortality after his friend's death|-2100|0|Fantasy|Public domain|Novels & series|pd",
  "Romance of the Three Kingdoms|Novel|Liu Bei|Warlords contend for China after the Han dynasty|1522|0|Action|Public domain|Novels & series|pd",
  "Water Margin|Novel|Song Jiang|Outlaws gather at Liangshan Marsh to resist corrupt officials|1589|0|Action|Public domain|Novels & series|pd",
  "The Tale of Genji|Novel|Hikaru Genji|The life and loves of an imperial prince|1008|0|Drama|Public domain|Novels & series|pd",
  "The Canterbury Tales|Novel|The Pilgrims|Pilgrims tell tales on the road to Canterbury|1400|0|Comedy|Public domain|Novels & series|pd",
  "The Decameron|Novel|The Storytellers|Ten young people tell stories while fleeing the plague|1353|0|Comedy|Public domain|Novels & series|pd",
  "Othello|Stage play|Othello|Jealousy destroys a Moorish general|1603|0|Drama|Public domain|Stage|pd",
  "King Lear|Stage play|King Lear|An aging king divides his kingdom among his daughters|1606|0|Drama|Public domain|Stage|pd",
  "The Tempest|Stage play|Prospero|A sorcerer stranded on an island seeks reconciliation|1611|0|Fantasy|Public domain|Stage|pd",
  "Twelfth Night|Stage play|Viola|Mistaken identities and love in Illyria|1602|0|Comedy|Public domain|Stage|pd",
  "Much Ado About Nothing|Stage play|Beatrice|Witty lovers spar in Messina|1598|0|Comedy|Public domain|Stage|pd",
  "Julius Caesar|Stage play|Brutus|Conspirators assassinate Caesar and face civil war|1599|0|Drama|Public domain|Stage|pd",
  "The Taming of the Shrew|Stage play|Katherina|A battle of wills between Petruchio and Katherina|1590|0|Comedy|Public domain|Stage|pd",
  "As You Like It|Stage play|Rosalind|Lovers flee to the Forest of Arden|1599|0|Comedy|Public domain|Stage|pd",
  "Doctor Faustus|Stage play|Doctor Faustus|A scholar sells his soul to the devil|1592|0|Drama|Public domain|Stage|pd",
  "Cyrano de Bergerac|Stage play|Cyrano de Bergerac|A brilliant swordsman and poet loves from afar|1897|0|Drama|Public domain|Stage|pd",
  "Faust|Stage play|Faust|A scholar bargains with Mephistopheles|1808|0|Drama|Public domain|Stage|pd",
  "A Doll's House|Stage play|Nora Helmer|A wife awakens to the constraints of her marriage|1879|0|Drama|Public domain|Stage|pd",
  "Hedda Gabler|Stage play|Hedda Gabler|A bored woman manipulates those around her|1891|0|Drama|Public domain|Stage|pd",
  "The Cherry Orchard|Stage play|Lyubov Ranevskaya|An aristocratic family loses its estate|1904|0|Drama|Public domain|Stage|pd",
  "Uncle Vanya|Stage play|Vanya|Disillusioned relatives confront wasted lives|1899|0|Drama|Public domain|Stage|pd",
  "Tartuffe|Stage play|Tartuffe|A hypocrite deceives a wealthy household|1664|0|Comedy|Public domain|Stage|pd",
  "The Misanthrope|Stage play|Alceste|A man who hates hypocrisy struggles in society|1666|0|Comedy|Public domain|Stage|pd",
  "The School for Scandal|Stage play|Lady Teazle|Gossip and scandal in fashionable London|1777|0|Comedy|Public domain|Stage|pd",
  "The Beggar's Opera|Stage play|Macheath|A highwayman's loves and crimes|1728|0|Musical|Public domain|Stage|pd",
  "Peer Gynt|Stage play|Peer Gynt|A Norwegian wanderer's fantastical journey|1867|0|Fantasy|Public domain|Stage|pd",
  "The Inspector General|Stage play|Khlestakov|A minor clerk is mistaken for a government inspector|1836|0|Comedy|Public domain|Stage|pd",
  "Salome|Stage play|Salome|A princess demands the head of John the Baptist|1891|0|Drama|Public domain|Stage|pd",
  "An Ideal Husband|Stage play|Sir Robert Chiltern|A political scandal threatens a marriage|1895|0|Comedy|Public domain|Stage|pd",
  "Lady Windermere's Fan|Stage play|Lady Windermere|A wife suspects her husband of infidelity|1892|0|Comedy|Public domain|Stage|pd",
  "The Playboy of the Western World|Stage play|Christy Mahon|A young man claims to have killed his father|1907|0|Comedy|Public domain|Stage|pd",
  "The 100|Dormant franchise|Clarke Griffin|One hundred juvenile delinquents are sent from a dying space station to test if post-apocalyptic Earth is survivable|2013|9000|Sci-Fi|Alloy Entertainment / Warner Bros. Television|Television|mid",
];

const slug = (t) =>
  t
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

const TIER_STATS = {
  pd: { pop: 62, potential: 74, franchise: 55, fans: 900 },
  classic: { pop: 58, potential: 66, franchise: 62, fans: 700 },
  indie: { pop: 48, potential: 72, franchise: 30, fans: 350 },
  mid: { pop: 66, potential: 70, franchise: 48, fans: 1400 },
  major: { pop: 80, potential: 76, franchise: 70, fans: 4200 },
  blockbuster: { pop: 94, potential: 82, franchise: 92, fans: 14000 },
};

function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export const REAL_ADAPTATION_RIGHTS = RAW.map((line) => {
  const [title, type, hero, description, year, price, genre, holder, category, tier] =
    line.split("|");
  const base = TIER_STATS[tier] || TIER_STATS.mid;
  const h = hash(title);
  const jitter = (shift, span) => ((h >>> shift) % span) - Math.floor(span / 2);
  const clamp = (n) => Math.max(5, Math.min(99, Math.round(n)));
  return {
    key: slug(title),
    title,
    type,
    hero,
    description,
    year: Number(year),
    price: Number(price),
    genre,
    holder,
    category,
    tier,
    pop: clamp(base.pop + jitter(0, 9)),
    potential: clamp(base.potential + jitter(4, 13)),
    franchise: clamp(base.franchise + jitter(8, 13)),
    expect: clamp(base.pop + 4 + jitter(12, 9)),
    fans: Math.round(base.fans * (0.8 + ((h >>> 16) % 41) / 100)),
  };
});

export const realWorldTimeline = (s) => s?.timeline !== "fictional";

export const marketYear = (s) =>
  (Number(s?.year) || 2026) + Math.floor((Number(s?.week) || 0) / 52);

export function eligibleRealRights(s) {
  if (!realWorldTimeline(s)) return [];
  const year = marketYear(s);
  return REAL_ADAPTATION_RIGHTS.filter((r) => r.year <= year);
}


// ---------------------------------------------------------------------------
// Crown-jewel and tier pricing (mature buyout values, in $K).
// Public-domain works are free ($0) and always non-exclusive.
// ---------------------------------------------------------------------------
const MATURE_PRICES = {
  "Pokémon": 25000000,
  "The Avengers": 15000000,
  "Star Wars": 12000000,
  "Spider-Man": 8000000,
  "Harry Potter": 8000000,
  Batman: 6000000,
  "Grand Theft Auto": 5000000,
  "Justice League": 4500000,
  "X-Men": 4000000,
  "Super Mario": 3500000,
  "Jurassic Park": 3000000,
  "James Bond": 3000000,
  Superman: 2500000,
  "The Legend of Zelda": 2500000,
  Minecraft: 2500000,
  "The Lord of the Rings": 2200000,
  "Call of Duty": 2000000,
  "Fantastic Four": 2000000,
  "Dragon Ball": 1500000,
  "One Piece": 1400000,
  "Star Trek": 800000,
  "Fast & Furious": 700000,
  "Mission: Impossible": 600000,
  "Wonder Woman": 600000,
  Transformers: 500000,
  "The Hunger Games": 500000,
  "A Song of Ice and Fire": 450000,
  Alien: 450000,
  "The Flash": 450000,
  "Lord of the Rings": 2200000,
  Warcraft: 400000,
  "The Matrix": 400000,
  Naruto: 400000,
  "Sonic the Hedgehog": 400000,
  Godzilla: 350000,
  Terminator: 350000,
  "Green Lantern": 350000,
  "League of Legends": 350000,
  Dune: 350000,
  Halo: 350000,
  "Teenage Mutant Ninja Turtles": 350000,
  Aquaman: 300000,
  "The Lion King": 300000,
  "God of War": 300000,
  "Final Fantasy": 280000,
  "Resident Evil": 280000,
  "The Last of Us": 260000,
  "Warhammer 40,000": 250000,
  "Mad Max": 250000,
  "Assassin's Creed": 250000,
  "Mortal Kombat": 220000,
  "Street Fighter": 220000,
  "Doctor Who": 220000,
  "The Chronicles of Narnia": 220000,
  Predator: 200000,
  "Dungeons & Dragons": 180000,
  "Guardians of the Galaxy": 180000,
  "King Kong": 180000,
  "The Witcher": 180000,
  "Shrek": 180000,
  "Red Dead": 160000,
  "Elden Ring": 160000,
  "The Hobbit": 160000,
  "Teen Titans": 150000,
  Diablo: 150000,
  "John Wick": 150000,
  "Tomb Raider": 150000,
  "Demon Slayer": 140000,
  "Attack on Titan": 130000,
  "Percy Jackson": 120000,
  "Power Rangers": 120000,
  "Masters of the Universe": 120000,
  "Mass Effect": 110000,
  "Metal Gear": 100000,
  "Indiana Jones": 100000,
};

// Smaller Marvel film-rights packages: $30M–$150M.
const MARVEL_SMALL = { Blade: 60000, Daredevil: 65000, "Ghost Rider": 40000, "The Punisher": 40000, Eternals: 55000 };

export const isPublicDomainRight = (x) =>
  !!x && (x.tier === "pd" || x.holder === "Public domain" || x.publicDomain === true);

// Market momentum by calendar year: the adaptation market peaks from 2022 on.
function momentum(year) {
  if (year >= 2022) return 1;
  const t = Math.max(0, Math.min(1, (year - 1975) / (2022 - 1975)));
  return 0.3 + 0.62 * t;
}

// Maturity since publication: a brand-new property is worth less than an
// established one; full maturity after ~10 years.
function maturity(year, published) {
  const age = year - published;
  if (age >= 10) return 1;
  return 0.6 + 0.4 * Math.max(0, age) / 10;
}

// Dynamic buyout price for a catalog entry in a given simulation year.
export function dynamicBuyout(r, year, pop = r.pop) {
  if (isPublicDomainRight(r)) return 0;
  const mature = r.maturePrice ?? r.price;
  let m = momentum(year) * maturity(year, r.year);
  if (year < 2022) {
    // Popularity nudges pre-peak pricing by up to ±5%.
    m *= 1 + ((Number(pop) || 60) - 60) / 800;
  }
  m = Math.min(1, m);
  const price = Math.round(mature * m);
  return Math.max(Math.min(mature, 50), price);
}

// Current IP Marketplace list/buyout for a listing. Unowned real-world rights
// use the live era-adjusted price the marketplace card reads; catalog fallback
// uses the same dynamicBuyout() path as repriceRealAdaptationRights.
export function marketplaceBuyoutPrice(s, x) {
  if (!x || isPublicDomainRight(x)) return 0;
  const key = canonicalKey(x.realKey || "");
  const r = key ? catalogByKey.get(key) : null;
  // Unowned real-world rights: same era curve repriceRealAdaptationRights writes
  // onto the listing, without mutating marketplace state.
  if (r && !x.deal) return dynamicBuyout(r, marketYear(s), x.pop ?? r.pop);
  if (!x.deal && typeof x.price === "number") return Math.max(0, x.price);
  if (r) return dynamicBuyout(r, marketYear(s), x.pop ?? r.pop);
  return Math.max(0, Number(x.price) || 0);
}

// Included character rosters for multi-character universe packages.
export const PACKAGE_ROSTERS = {
  "The Avengers": ["Iron Man", "Captain America", "Thor", "Hulk", "Black Widow", "Hawkeye", "Ant-Man", "Doctor Strange", "Black Panther", "Captain Marvel", "Shang-Chi", "Scarlet Witch", "Vision"],
  "Spider-Man": ["Peter Parker", "Miles Morales", "Venom", "Carnage", "Morbius", "Kraven", "Green Goblin", "Doctor Octopus"],
  "X-Men": ["Professor X", "Wolverine", "Cyclops", "Jean Grey", "Storm", "Magneto", "Deadpool", "Rogue", "Beast", "Nightcrawler"],
  "Fantastic Four": ["Reed Richards", "Sue Storm", "Johnny Storm", "The Thing", "Doctor Doom", "Silver Surfer", "Galactus"],
  "Guardians of the Galaxy": ["Star-Lord", "Gamora", "Drax", "Rocket", "Groot", "Nebula"],
  Blade: ["Blade", "Deacon Frost"],
  Daredevil: ["Daredevil", "Elektra", "Kingpin", "Bullseye"],
  "Ghost Rider": ["Johnny Blaze", "Robbie Reyes"],
  "The Punisher": ["Frank Castle"],
  Eternals: ["Sersi", "Ikaris", "Thena", "Kingo", "Druig", "Deviants"],
  Batman: ["Batman", "Joker", "Catwoman", "Robin", "Nightwing", "Penguin", "Riddler"],
  Superman: ["Superman", "Supergirl", "Lois Lane", "Lex Luthor", "General Zod"],
  "Wonder Woman": ["Wonder Woman", "Steve Trevor", "Hippolyta", "Cheetah"],
  "Justice League": ["Cyborg", "Martian Manhunter", "Hawkgirl", "Green Arrow"],
  "The Flash": ["Barry Allen", "Wally West", "Kid Flash", "Reverse-Flash"],
  "Green Lantern": ["Hal Jordan", "John Stewart", "Sinestro"],
  Aquaman: ["Aquaman", "Mera", "Orm"],
  "Teen Titans": ["Robin", "Starfire", "Raven", "Beast Boy", "Cyborg"],
  "Star Wars": ["Luke Skywalker", "Darth Vader", "Princess Leia", "Han Solo", "Obi-Wan Kenobi", "Yoda"],
  "Harry Potter": ["Harry Potter", "Hermione Granger", "Ron Weasley", "Dumbledore", "Voldemort"],
  "The Lord of the Rings": ["Frodo", "Gandalf", "Aragorn", "Legolas", "Gimli", "Sam"],
  Transformers: ["Optimus Prime", "Bumblebee", "Megatron", "Starscream"],
  "Teenage Mutant Ninja Turtles": ["Leonardo", "Raphael", "Michelangelo", "Donatello", "Splinter", "Shredder"],
  "Star Trek": ["James T. Kirk", "Spock", "McCoy", "Uhura"],
  "James Bond": ["James Bond", "M", "Q", "Moneypenny"],
  "Dungeons & Dragons": ["Dungeon Master", "Drizzt Do'Urden"],
};

export const rosterFor = (x) => {
  if (!x) return [];
  if (Array.isArray(x.roster) && x.roster.length) return x.roster;
  return PACKAGE_ROSTERS[x.title] || [];
};

function audienceFor(r) {
  if (r.genre === "Animation" || ["Pokémon", "Super Mario", "Minecraft", "Sonic the Hedgehog", "Transformers", "Harry Potter"].includes(r.title)) return "Family";
  if (r.tier === "blockbuster" || r.genre === "Superhero") return "Four-quadrant";
  if (r.category === "Anime & manga" || r.category === "Video games" || r.genre === "Fantasy") return "Young Adults";
  if (r.category === "Classic franchises") return "Four-quadrant";
  return "Adults";
}

export function franchisePotentialLabel(x) {
  const f = Number(x?.franchise) || 0;
  const mature = Number(x?.maturePrice ?? x?.price) || 0;
  if (x?.tier === "blockbuster" && mature >= 1000000) return "Mega-Franchise";
  if (f >= 80 || x?.tier === "blockbuster") return "Mega-Franchise";
  if (f >= 60) return "High";
  if (f >= 40) return "Moderate";
  return "Standalone";
}

// Apply mature pricing, public-domain freedom, rosters and merchandising
// metadata to the catalog.
for (const r of REAL_ADAPTATION_RIGHTS) {
  if (MATURE_PRICES[r.title] != null) r.price = MATURE_PRICES[r.title];
  if (MARVEL_SMALL[r.title] != null) r.price = MARVEL_SMALL[r.title];
  if (r.tier === "pd" || r.holder === "Public domain") {
    r.price = 0;
    r.publicDomain = true;
  }
  r.maturePrice = r.price;
  r.roster = PACKAGE_ROSTERS[r.title] ? [...PACKAGE_ROSTERS[r.title]] : [];
  r.audience = audienceFor(r);
}

const catalogByKey = new Map(REAL_ADAPTATION_RIGHTS.map((r) => [r.key, r]));

// Reprice unowned real-world listings for the current simulation year and
// refresh catalog metadata (roster, audience, public-domain flag).
export function repriceRealAdaptationRights(s) {
  const e = s?.empire;
  if (!e || !Array.isArray(e.ips) || !realWorldTimeline(s)) return;
  const year = marketYear(s);
  for (const x of e.ips) {
    if (!x?.realWorld || !x.realKey) continue;
    const r = catalogByKey.get(canonicalKey(x.realKey));
    if (!r) continue;
    if (x.realKey !== r.key && FOLDED_CHARACTERS.has(x.realKey)) continue;
    x.maturePrice = r.maturePrice;
    x.roster = [...r.roster];
    x.audience = r.audience;
    if (r.publicDomain) x.publicDomain = true;
    if (!x.deal) {
      x.price = dynamicBuyout(r, year, x.pop);
      if (r.publicDomain) x.price = 0;
    }
  }
}

// Seed a package's included characters under the acquired brand so the studio
// can develop standalone character films and crossovers under one license.
export function seedPackageCharacters(s, x) {
  if (!x || x.brand == null || !Array.isArray(s.characters)) return 0;
  const roster = rosterFor(x);
  if (!roster.length) return 0;
  const have = new Set(
    s.characters.filter((c) => c.brand === x.brand).map((c) => String(c.name || "").toLowerCase()),
  );
  let added = 0;
  for (const name of roster) {
    if (have.has(name.toLowerCase())) continue;
    s.characters.push({
      id: ++s.seq,
      brand: x.brand,
      name,
      description: x.title + " character · included in the " + x.title + " rights package",
      prior: "",
      status: "Active",
      parts: [],
      pop: Math.max(20, Math.round((x.pop || 60) * 0.85)),
      packageCharacter: true,
    });
    have.add(name.toLowerCase());
    added++;
  }
  return added;
}

// Backfill rosters for packages the studio already holds (older saves).
export function seedHeldPackageCharacters(s) {
  const e = s?.empire;
  if (!e || !Array.isArray(e.ips)) return 0;
  let added = 0;
  for (const x of e.ips) {
    if (x?.realWorld && x.deal && x.brand != null && !x.retired) added += seedPackageCharacters(s, x);
  }
  return added;
}

// Older saves stored installment-level or individual-character listings.
// Map those legacy keys onto the franchise / film-rights package that replaced them.
export const LEGACY_REAL_KEYS = {
  "grand-theft-auto-iii": "grand-theft-auto",
  "super-mario-bros": "super-mario",
  "metal-gear-solid": "metal-gear",
  "red-dead-redemption": "red-dead",
  "red-dead-redemption-2": "red-dead",
  "baldur-s-gate-3": "baldur-s-gate",
  "alan-wake-2": "alan-wake",
  "the-lion-the-witch-and-the-wardrobe": "the-chronicles-of-narnia",
  "tarzan-of-the-apes": "tarzan",
  "john-carter-of-mars": "john-carter",
  "the-wonderful-wizard-of-oz": "the-wizard-of-oz",
  "alice-s-adventures-in-wonderland": "alice-in-wonderland",
  "nier-automata": "nier",
  "horizon-zero-dawn": "horizon",
  "cyberpunk-2077": "cyberpunk",
  // Individual Avengers / X-Men members fold into their film-rights package.
  "iron-man": "the-avengers",
  "thor": "the-avengers",
  "captain-america": "the-avengers",
  "black-panther": "the-avengers",
  "deadpool": "x-men",
};

const canonicalKey = (key) => LEGACY_REAL_KEYS[key] || key;
// Individual Marvel characters folded into a package. A player who already
// signed one of these keeps that listing as signed; it is never widened.
const FOLDED_CHARACTERS = new Set(["iron-man", "thor", "captain-america", "black-panther", "deadpool"]);
const catalog = new Map(REAL_ADAPTATION_RIGHTS.map((r) => [r.key, r]));

function applyCatalog(x, r, { price }) {
  x.realKey = r.key;
  x.title = r.title;
  x.type = r.type;
  x.hero = r.hero;
  x.description = r.description;
  x.genre = r.genre;
  x.holder = r.holder;
  x.category = r.category;
  x.tier = r.tier;
  x.published = r.year;
  if (price) x.price = r.price;
}

// Upgrade real-world listings already in a save: franchise-level titles,
// Marvel film-rights packages, realistic prices on unowned rights, and no
// rival studio holds. Player deals (owned, licensed, optioned) keep their
// signed price and terms. Ids and indexes never change; redundant unowned
// duplicates are flagged `retired` and hidden instead of spliced out.
export function upgradeRealAdaptationRights(s) {
  const e = s?.empire;
  if (!e || !Array.isArray(e.ips) || !realWorldTimeline(s)) return;
  const groups = new Map();
  for (const x of e.ips) {
    if (!x?.realWorld || !x.realKey) continue;
    const key = canonicalKey(x.realKey);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(x);
  }
  for (const [key, list] of groups) {
    const r = catalog.get(key);
    for (const x of list) {
      // Rival studios no longer hold real-world marketplace rights.
      if (!x.deal && x.rival) {
        x.rival = 0;
        delete x.bidder;
      }
    }
    if (!r) continue;
    const active = list.filter((x) => !x.retired);
    if (!active.length) continue;
    const dealt = active.filter((x) => x.deal && !(FOLDED_CHARACTERS.has(x.realKey)));
    const survivor = dealt.find((x) => x.realKey === key) || dealt[0] || active.find((x) => x.realKey === key && !x.deal) || active.find((x) => !x.deal && !FOLDED_CHARACTERS.has(x.realKey));
    for (const x of active) {
      if (FOLDED_CHARACTERS.has(x.realKey) && !x.deal) x.retired = true;
    }
    for (const x of active) {
      if (x === survivor) {
        applyCatalog(x, r, { price: !x.deal });
      } else if (x.deal && FOLDED_CHARACTERS.has(x.realKey)) {
        // Keep the player's signed individual-character deal as it was.
      } else if (!x.deal) {
        // Redundant installment / individual listing nobody holds: hide it.
        x.retired = true;
      }
      // Other player-held legacy listings keep their signed deal untouched.
    }
  }
}

// Append era-appropriate real-world properties that are not already listed,
// after upgrading listings carried over from older saves.
export function syncRealAdaptationRights(s) {
  const e = s?.empire;
  if (!e || !Array.isArray(e.ips) || !realWorldTimeline(s)) return 0;
  upgradeRealAdaptationRights(s);
  const present = new Set(
    e.ips
      .filter((x) => !x.retired && !(x.deal && FOLDED_CHARACTERS.has(x.realKey)))
      .map((x) => x.realKey && canonicalKey(x.realKey))
      .filter(Boolean),
  );
  // A package the player already holds under a legacy individual listing counts as present.
  const titles = new Set(e.ips.filter((x) => !x.retired).map((x) => String(x.title || "").toLowerCase()));
  let added = 0;
  for (const r of eligibleRealRights(s)) {
    if (present.has(r.key)) continue;
    // A player-directed property with the same title already covers it.
    if (titles.has(r.title.toLowerCase())) {
      present.add(r.key);
      continue;
    }
    e.ips.push({
      id: e.ips.length,
      realKey: r.key,
      maturePrice: r.maturePrice,
      roster: [...r.roster],
      audience: r.audience,
      publicDomain: !!r.publicDomain,
      realWorld: true,
      published: r.year,
      category: r.category,
      tier: r.tier,
      title: r.title,
      type: r.type,
      hero: r.hero,
      description: r.description,
      genre: r.genre,
      pop: r.pop,
      fans: r.fans,
      potential: r.potential,
      expect: r.expect,
      franchise: r.franchise,
      holder: r.holder,
      price: r.price,
      rate: 6,
      weeks: 156,
    });
    present.add(r.key);
    added++;
  }
  repriceRealAdaptationRights(s);
  seedHeldPackageCharacters(s);
  return added;
}
