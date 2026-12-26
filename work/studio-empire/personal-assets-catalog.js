// Personal wealth catalog shared by personal-wealth.js and career.js (no imports, avoids cycles).
// cost/upkeep are $K. resale is the share of cost recovered when sold (0 = gift, not sellable).
export const PERSONAL_ASSET_CATEGORIES = [
  ["vehicles", "Vehicles & Toys"],
  ["realestate", "Real Estate"],
  ["collectibles", "Collectibles & Luxury"],
  ["passion", "Passion Investments & Trophy Assets"],
  ["legacy", "Legacy & Philanthropy"],
];

// Price bands used by the Lifestyle & Spending catalog filters. cost is $K.
export const PERSONAL_ASSET_PRICE_BANDS = [
  ["all", "All prices"],
  ["starter", "Under $50K"],
  ["enthusiast", "$50K–$150K"],
  ["luxury", "$150K–$20M"],
  ["mogul", "$20M+"],
];

export function personalAssetPriceBand(cost) {
  const n = Number(cost) || 0;
  if (n < 50) return "starter";
  if (n < 150) return "enthusiast";
  if (n < 20000) return "luxury";
  return "mogul";
}

export const PERSONAL_ASSETS = [
  // Vehicles & Toys — existing IDs, prices, resale, and upkeep stay unchanged.
  { id: "used-daily-driver", category: "vehicles", label: "Reliable Daily Driver", cost: 8, resale: 0.55, upkeep: 0.02, blurb: "A used sedan that starts every morning and gets you to the lot on time." },
  { id: "vintage-motorcycle", category: "vehicles", label: "Vintage Motorcycle", cost: 18, resale: 0.7, upkeep: 0.03, blurb: "A restored cafe racer for canyon mornings before the first meeting." },
  { id: "lakeside-speed-boat", category: "vehicles", label: "Lakeside Speed Boat", cost: 42, resale: 0.65, upkeep: 0.06, blurb: "A compact runabout for weekends on the water, trailer included." },
  { id: "classic-sports-coupe", category: "vehicles", label: "Classic Sports Coupe", cost: 65, resale: 0.7, upkeep: 0.08, blurb: "A tidy 1970s coupe with a rebuilt engine and weekend-only miles." },
  { id: "classic-sports-car", category: "vehicles", label: "Classic Sports Car", cost: 185, resale: 0.7, upkeep: 0.1, blurb: "A restored 1960s roadster for Sunday canyon drives." },
  { id: "grand-tourer", category: "vehicles", label: "Grand Tourer", cost: 280, resale: 0.65, upkeep: 0.25, blurb: "A long-legged coupe for festival runs up the coast." },
  { id: "exotic-supercar", category: "vehicles", label: "Exotic Supercar", cost: 450, resale: 0.6, upkeep: 0.4, blurb: "Mid-engine, loud, and parked where everyone can see it." },
  { id: "vintage-seaplane", category: "vehicles", label: "Vintage Seaplane", cost: 950, resale: 0.6, upkeep: 1.1, blurb: "A restored floatplane for island hops and location scouting." },
  { id: "classic-car-collection", category: "vehicles", label: "Classic Car Collection", cost: 1800, resale: 0.7, upkeep: 0.8, blurb: "A climate-controlled garage of concours roadsters and muscle cars." },
  { id: "sport-fishing-yacht", category: "vehicles", label: "Sport Fishing Yacht", cost: 2400, resale: 0.65, upkeep: 2.2, blurb: "A 70-foot sportfisher with a crew cabin and a tournament rig." },
  { id: "custom-yacht", category: "vehicles", label: "Custom Yacht", cost: 12000, resale: 0.65, upkeep: 12, blurb: "A 150-foot yacht with a crew, a cinema deck, and a Cannes berth." },
  { id: "private-jet", category: "vehicles", label: "Private Jet", cost: 25000, resale: 0.6, upkeep: 30, blurb: "Long-range jet for festivals, premieres, and location scouting." },
  { id: "hypercar-collection", category: "vehicles", label: "Bespoke Hypercar Collection", cost: 45000, resale: 0.6, upkeep: 18, blurb: "A private stable of coachbuilt hypercars, each with a factory provenance file." },
  { id: "vip-airliner", category: "vehicles", label: "Long-Range VIP Airliner", cost: 85000, resale: 0.55, upkeep: 55, blurb: "A converted wide-body with a bedroom suite, office, and screening cabin." },
  { id: "mega-yacht", category: "vehicles", label: "300-ft Superyacht", cost: 120000, resale: 0.6, upkeep: 70, blurb: "A 300-foot yacht with a helipad, cinema, and a crew that stays with the boat." },

  // Real Estate — existing IDs, prices, resale, and upkeep stay unchanged.
  { id: "starter-investment-condo", category: "realestate", label: "Starter Investment Condo", cost: 95, resale: 0.9, upkeep: 0.08, blurb: "A small rental condo that covers its own carrying costs most months." },
  { id: "lakefront-cabin", category: "realestate", label: "Lakefront Cabin", cost: 850, resale: 0.9, upkeep: 0.3, blurb: "A quiet writing retreat on the water." },
  { id: "desert-ranch", category: "realestate", label: "Desert Horse Ranch", cost: 4200, resale: 0.9, upkeep: 1.8, blurb: "Acreage, stables, and a guest house an hour outside the city." },
  { id: "london-pied-a-terre", category: "realestate", label: "London Pied-à-Terre", cost: 5500, resale: 0.9, upkeep: 1.6, blurb: "A Mayfair flat kept ready for premieres and awards travel." },
  { id: "aspen-ski-chalet", category: "realestate", label: "Aspen Ski Chalet", cost: 6500, resale: 0.9, upkeep: 2.5, blurb: "Slopeside chalet for festival-season downtime." },
  { id: "wine-country-villa", category: "realestate", label: "Wine Country Villa", cost: 7200, resale: 0.9, upkeep: 2.4, blurb: "A hillside villa with a guest cottage and a small olive grove." },
  { id: "hamptons-beach-house", category: "realestate", label: "Hamptons Beach House", cost: 9800, resale: 0.9, upkeep: 3.2, blurb: "An oceanfront house for summer weekends and East Coast premieres." },
  { id: "manhattan-penthouse", category: "realestate", label: "Manhattan Penthouse", cost: 18000, resale: 0.9, upkeep: 6, blurb: "Top-floor penthouse for awards season and East Coast premieres." },
  { id: "historic-movie-palace", category: "realestate", label: "Historic Movie Palace", cost: 55000, resale: 0.8, upkeep: 15, blurb: "A restored downtown palace with a working booth and a private balcony." },
  { id: "private-island", category: "realestate", label: "Private Island", cost: 60000, resale: 0.85, upkeep: 25, blurb: "Your own island, airstrip included." },
  { id: "napa-estate-winery", category: "realestate", label: "Napa Valley Estate Winery", cost: 75000, resale: 0.88, upkeep: 22, blurb: "A producing vineyard, crush pad, and hilltop residence." },
  { id: "manhattan-trophy-penthouse", category: "realestate", label: "Manhattan Trophy Penthouse", cost: 95000, resale: 0.9, upkeep: 18, blurb: "A full-floor penthouse with park views, staff rooms, and a private elevator." },
  { id: "bel-air-architectural-estate", category: "realestate", label: "Bel Air Architectural Estate", cost: 140000, resale: 0.9, upkeep: 28, blurb: "A gated architectural estate with a screening pavilion and canyon views." },

  // Collectibles & Luxury
  { id: "contemporary-art-print", category: "collectibles", label: "Contemporary Art Print", cost: 3.5, resale: 0.75, upkeep: 0, blurb: "A signed limited print from a working gallery artist." },
  { id: "film-poster-35mm", category: "collectibles", label: "Rare 35mm Film Poster", cost: 4.5, resale: 0.8, upkeep: 0, blurb: "An original one-sheet from a landmark studio release, linen-backed." },
  { id: "cinema-lobby-cards", category: "collectibles", label: "Vintage Cinema Lobby Cards", cost: 6.5, resale: 0.8, upkeep: 0, blurb: "A framed set of original lobby cards from Hollywood's studio era." },
  { id: "home-screening-rig", category: "collectibles", label: "Home Screening Room", cost: 12, resale: 0.5, upkeep: 0.02, blurb: "A 4K projector, calibrated screen, and a proper soundbar for dailies at home." },
  { id: "music-studio-setup", category: "collectibles", label: "Custom Music Studio Setup", cost: 22, resale: 0.55, upkeep: 0.03, blurb: "An acoustic-treated room with a console, monitors, and a vocal booth." },
  { id: "swiss-luxury-watch", category: "collectibles", label: "Swiss Luxury Watch", cost: 28, resale: 0.85, upkeep: 0, blurb: "A single dress watch from a storied Swiss house, boxed and serviced." },
  { id: "vintage-watches", category: "collectibles", label: "Vintage Watch Collection", cost: 250, resale: 0.8, upkeep: 0, blurb: "A vault of rare chronographs." },
  { id: "historic-camera-collection", category: "collectibles", label: "Historic Camera Collection", cost: 420, resale: 0.8, upkeep: 0, blurb: "Working 35mm and large-format cameras from cinema's first decades." },
  { id: "cinema-memorabilia", category: "collectibles", label: "Cinema Memorabilia Archive", cost: 600, resale: 0.75, upkeep: 0, blurb: "Original posters, props, and signed scripts from Hollywood history." },
  { id: "wine-cellar", category: "collectibles", label: "Private Wine Cellar", cost: 850, resale: 0.7, upkeep: 0.15, blurb: "A temperature-controlled cellar stocked for premieres and quiet dinners." },
  { id: "awards-night-archive", category: "collectibles", label: "Awards Night Memorabilia", cost: 1100, resale: 0.75, upkeep: 0, blurb: "Signed programs, campaign books, and a display of historic statuettes." },
  { id: "fine-art-portfolio", category: "collectibles", label: "Fine Art Portfolio", cost: 3000, resale: 0.85, upkeep: 0.5, blurb: "Museum-grade paintings, insured and climate controlled." },
  { id: "masterpiece-collection", category: "collectibles", label: "Fine Art Masterpiece Collection", cost: 180000, resale: 0.85, upkeep: 12, blurb: "A museum-loan collection of landmark paintings, held in a private vault." },

  // Passion Investments & Trophy Assets
  { id: "broadway-stake", category: "passion", label: "Broadway Production Stake", cost: 1200, resale: 0.4, upkeep: 0, blurb: "A producer share in a Broadway transfer, with opening-night seats." },
  { id: "indie-studio-stake", category: "passion", label: "Minority Stake in an Indie Studio", cost: 3500, resale: 0.7, upkeep: 0, blurb: "A quiet ownership slice in a respected independent production company." },
  { id: "sports-team-minority", category: "passion", label: "Minority Pro Sports Team Stake", cost: 250000, resale: 0.75, upkeep: 0, blurb: "A minority ownership stake in a major professional sports franchise." },
  { id: "sports-team-control", category: "passion", label: "Controlling Pro Sports Team Stake", cost: 500000, resale: 0.7, upkeep: 0, blurb: "A controlling stake, a suite, and a seat in the ownership meetings." },

  // Legacy & Philanthropy — existing gifts stay unchanged.
  { id: "neighborhood-cinema-seat", category: "legacy", label: "Name a Neighborhood Cinema Seat", cost: 1.5, resale: 0, upkeep: 0, blurb: "Put your name on a seat at a local revival house. A gift, not an asset." },
  { id: "festival-patron-pass", category: "legacy", label: "Indie Film Festival Patron Pass", cost: 2.5, resale: 0, upkeep: 0, blurb: "Underwrite a year of passes for emerging filmmakers. A gift, not an asset." },
  { id: "film-school-scholarship", category: "legacy", label: "Film School Scholarship", cost: 100, resale: 0, upkeep: 0, blurb: "Fund a year of tuition for emerging filmmakers. A gift, not an asset." },
  { id: "indie-cinema-grant", category: "legacy", label: "Indie Cinema Grant", cost: 500, resale: 0, upkeep: 0, blurb: "Back independent theaters and first-time directors. A gift, not an asset." },
  { id: "studio-museum-wing", category: "legacy", label: "Studio Museum Wing", cost: 10000, resale: 0, upkeep: 0, blurb: "Endow a museum wing in your name. A gift, not an asset." },
  { id: "film-archive-endowment", category: "legacy", label: "National Film Archive Endowment", cost: 25000, resale: 0, upkeep: 0, blurb: "Endow preservation work for at-risk studio negatives. A gift, not an asset." },
  { id: "childrens-hospital-wing", category: "legacy", label: "Children's Hospital Wing", cost: 40000, resale: 0, upkeep: 0, blurb: "Fund a hospital wing in your name. A gift, not an asset." },
];

export const PERSONAL_ASSET_BY_ID = Object.fromEntries(PERSONAL_ASSETS.map((a) => [a.id, a]));

// Resale value of owned personal assets (gifts count as $0). Safe on old saves.
export function ownedPersonalAssetsValue(career) {
  const owned = Array.isArray(career?.personalAssets) ? career.personalAssets : [];
  const total = owned.reduce((n, o) => {
    const spec = o && PERSONAL_ASSET_BY_ID[o.id];
    return spec ? n + (o.paid ?? spec.cost) * spec.resale : n;
  }, 0);
  return Math.round(total * 100000) / 100000;
}
