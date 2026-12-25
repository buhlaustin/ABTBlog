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
];

// title|type|hero|description|published|price|genre|holder|category|tier
const RAW = [
  "The Odyssey|Novel|Odysseus|Homer's epic of a ten-year voyage home after the Trojan War|-800|139|Drama|Public domain|Novels & series|pd",
  "Don Quixote|Novel|Don Quixote|A country gentleman rides out as a knight-errant with Sancho Panza|1605|177|Comedy|Public domain|Novels & series|pd",
  "Hamlet|Stage play|Hamlet|A Danish prince weighs revenge after his father's murder|1601|154|Drama|Public domain|Stage|pd",
  "Macbeth|Stage play|Macbeth|Ambition, prophecy and murder undo a Scottish general|1606|128|Thriller|Public domain|Stage|pd",
  "Romeo and Juliet|Stage play|Romeo|Two young lovers from feuding Veronese families|1597|114|Drama|Public domain|Stage|pd",
  "A Midsummer Night's Dream|Stage play|Puck|Lovers and actors stumble through an enchanted Athenian wood|1595|144|Fantasy|Public domain|Stage|pd",
  "Robinson Crusoe|Novel|Robinson Crusoe|A castaway builds a life on a remote island|1719|127|Drama|Public domain|Novels & series|pd",
  "Gulliver's Travels|Novel|Lemuel Gulliver|A ship's surgeon voyages among tiny and giant civilizations|1726|128|Fantasy|Public domain|Novels & series|pd",
  "Pride and Prejudice|Novel|Elizabeth Bennet|Wit, class and misunderstanding in Regency England|1813|59|Comedy|Public domain|Novels & series|pd",
  "Frankenstein|Novel|Victor Frankenstein|A scientist creates life and is haunted by his creation|1818|159|Horror|Public domain|Novels & series|pd",
  "The Legend of Sleepy Hollow|Novel|Ichabod Crane|A schoolmaster is pursued by the Headless Horseman|1820|59|Horror|Public domain|Novels & series|pd",
  "The Last of the Mohicans|Novel|Hawkeye|Frontier scouts and sisters caught in the French and Indian War|1826|161|Action|Public domain|Novels & series|pd",
  "The Hunchback of Notre-Dame|Novel|Quasimodo|The bell-ringer of Notre-Dame and the outcasts of medieval Paris|1831|125|Drama|Public domain|Novels & series|pd",
  "Oliver Twist|Novel|Oliver Twist|An orphan falls in with a gang of London pickpockets|1838|64|Drama|Public domain|Novels & series|pd",
  "A Christmas Carol|Novel|Ebenezer Scrooge|A miser is visited by three spirits on Christmas Eve|1843|143|Fantasy|Public domain|Novels & series|pd",
  "The Three Musketeers|Novel|d'Artagnan|A young Gascon joins three royal musketeers in Paris|1844|71|Action|Public domain|Novels & series|pd",
  "The Count of Monte Cristo|Novel|Edmond Dantès|A wrongly imprisoned sailor escapes and plots an elaborate revenge|1844|165|Drama|Public domain|Novels & series|pd",
  "Jane Eyre|Novel|Jane Eyre|A governess falls for her brooding employer at Thornfield Hall|1847|80|Drama|Public domain|Novels & series|pd",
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
  "Superman|Comic universe|Superman|The last son of Krypton protects Metropolis|1938|250000|Superhero|DC|Comics & graphic novels|blockbuster",
  "Batman|Comic universe|Batman|The Dark Knight wages war on crime in Gotham City|1939|350000|Superhero|DC|Comics & graphic novels|blockbuster",
  "The Great Gatsby|Novel|Jay Gatsby|A mysterious millionaire pursues a lost love in the Jazz Age|1925|11832|Drama|Scribner|Novels & series|mid",
  "The Maltese Falcon|Novel|Sam Spade|A private detective is drawn into a hunt for a jeweled falcon|1930|11024|Thriller|Hammett Estate|Novels & series|mid",
  "Brave New World|Novel|Bernard Marx|A engineered future society trades freedom for stability|1932|5412|Sci-Fi|Huxley Estate|Novels & series|mid",
  "Gone with the Wind|Novel|Scarlett O'Hara|Love and survival in the Civil War South|1936|4017|Drama|Mitchell Estate|Novels & series|mid",
  "Wonder Woman|Comic universe|Wonder Woman|An Amazon princess becomes a champion of peace|1941|32270|Superhero|DC|Comics & graphic novels|blockbuster",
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
  "Lone Wolf and Cub|Graphic novel|Ogami Itto|A disgraced executioner wanders feudal Japan with his son|1970|11121|Action|Koike / Kojima estates|Comics & graphic novels|mid",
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
  "Akira|Graphic novel|Kaneda|Biker gangs and psychic children in neo-Tokyo|1982|14355|Sci-Fi|Kodansha|Comics & graphic novels|major",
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
  "Dragon Ball|Graphic novel|Goku|A martial artist seeks the Dragon Balls|1984|31447|Action|Shueisha / Toei|Comics & graphic novels|blockbuster",
  "Teenage Mutant Ninja Turtles|Comic book|Leonardo|Four mutated turtles fight crime in New York|1984|6115|Action|Paramount|Comics & graphic novels|major",
  "Voltron|Dormant franchise|Keith|Pilots combine robot lions into a giant defender|1984|11162|Animation|World Events Productions|Classic franchises|mid",
  "Final Fantasy|Video game|Cloud|Warriors of light across many worlds|1987|51687|Fantasy|Square Enix|Video games|blockbuster",
  "Street Fighter|Video game|Ryu|World warriors compete in global tournaments|1987|9396|Action|Capcom|Video games|major",
  "The Silence of the Lambs|Novel|Clarice Starling|An FBI trainee seeks a killer with a cannibal's help|1988|12805|Thriller|Harris Estate|Novels & series|major",
  "Hyperion|Book series|The Consul|Pilgrims tell their stories en route to the Time Tombs|1989|14432|Sci-Fi|Simmons|Novels & series|major",
  "Sandman|Graphic novel|Dream|The lord of dreams and his Endless siblings|1989|13636|Fantasy|DC|Comics & graphic novels|major",
  "Ghost in the Shell|Graphic novel|Major Motoko Kusanagi|A cyborg officer hunts a hacker in a networked future|1989|8055|Sci-Fi|Kodansha|Comics & graphic novels|major",
  "Berserk|Graphic novel|Guts|A lone swordsman in a brutal dark-fantasy world|1989|7204|Fantasy|Hakusensha|Comics & graphic novels|major",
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
  "One Piece|Graphic novel|Monkey D. Luffy|A pirate crew searches for the ultimate treasure|1997|25317|Action|Shueisha / Toei|Comics & graphic novels|blockbuster",
  "The Perfect Storm|Biography|Billy Tyne|A fishing crew caught in a historic storm|1997|2252|Drama|Junger|Biography & non-fiction|indie",
  "Into Thin Air|Biography|Jon Krakauer|A deadly season on Mount Everest|1997|2257|Drama|Krakauer|Biography & non-fiction|indie",
  "Metal Gear|Video game|Solid Snake|Solid Snake and Big Boss in stealth missions and Cold War conspiracies|1987|13751|Action|Konami|Video games|major",
  "Half-Life|Video game|Gordon Freeman|A physicist survives an alien invasion at Black Mesa|1998|9746|Sci-Fi|Valve|Video games|major",
  "300|Graphic novel|Leonidas|The Spartans' last stand at Thermopylae|1998|8595|Action|Frank Miller / Dark Horse|Comics & graphic novels|mid",
  "A Beautiful Mind|Biography|John Nash|The mathematician who battled schizophrenia|1998|2293|Drama|Nasar|Biography & non-fiction|indie",
  "Seabiscuit|Biography|Seabiscuit|An unlikely racehorse and Depression-era America|1999|13788|Drama|Hillenbrand|Biography & non-fiction|mid",
  "Black Hawk Down|Biography|Task Force Ranger|The 1993 Battle of Mogadishu|1999|9181|Action|Bowden|Biography & non-fiction|mid",
  "Silent Hill|Video game|Harry Mason|A father searches a fog-shrouded town for his daughter|1999|6862|Horror|Konami|Video games|major",
  "Naruto|Graphic novel|Naruto Uzumaki|A young ninja strives to become village leader|1999|55585|Action|Shueisha|Comics & graphic novels|blockbuster",
  "Deus Ex|Video game|JC Denton|A nano-augmented agent uncovers conspiracies|2000|8107|Sci-Fi|Eidos|Video games|major",
  "Persepolis|Graphic novel|Marjane Satrapi|A girl grows up during the Iranian Revolution|2000|2381|Drama|Satrapi|Comics & graphic novels|indie",
  "Life of Pi|Novel|Pi Patel|A boy survives at sea with a Bengal tiger|2001|10220|Drama|Martel|Novels & series|mid",
  "Halo|Video game|Master Chief|A super-soldier defends humanity from the Covenant|2001|48704|Sci-Fi|Xbox Game Studios|Video games|blockbuster",
  "Grand Theft Auto|Video game|Claude|Open-world crime across Liberty City, Vice City and San Andreas|1997|300000|Thriller|Rockstar Games|Video games|major",
  "Fullmetal Alchemist|Graphic novel|Edward Elric|Brothers seek the Philosopher's Stone|2001|9605|Fantasy|Square Enix / Bones|Comics & graphic novels|major",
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
  "Attack on Titan|Graphic novel|Eren Yeager|Humanity shelters behind walls from giant Titans|2009|10395|Action|Kodansha|Comics & graphic novels|major",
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
  "The Fault in Our Stars|Novel|Hazel Grace Lancaster|Two teenagers with cancer fall in love|2012|6040|Drama|Green|Novels & series|mid",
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
  "Demon Slayer|Graphic novel|Tanjiro Kamado|A boy becomes a demon slayer to save his sister|2016|3378|Action|Shueisha|Comics & graphic novels|major",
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
  return added;
}
