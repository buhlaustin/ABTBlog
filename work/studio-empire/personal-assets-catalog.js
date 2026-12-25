// Personal wealth catalog shared by personal-wealth.js and career.js (no imports, avoids cycles).
// cost/upkeep are $K. resale is the share of cost recovered when sold (0 = gift, not sellable).
export const PERSONAL_ASSET_CATEGORIES = [
  ["vehicles", "Vehicles & Toys"],
  ["realestate", "Real Estate"],
  ["collectibles", "Collectibles & Luxury"],
  ["legacy", "Legacy & Philanthropy"],
];

export const PERSONAL_ASSETS = [
  { id: "classic-sports-car", category: "vehicles", label: "Classic Sports Car", cost: 185, resale: 0.7, upkeep: 0.1, blurb: "A restored 1960s roadster for Sunday canyon drives." },
  { id: "exotic-supercar", category: "vehicles", label: "Exotic Supercar", cost: 450, resale: 0.6, upkeep: 0.4, blurb: "Mid-engine, loud, and parked where everyone can see it." },
  { id: "custom-yacht", category: "vehicles", label: "Custom Yacht", cost: 12000, resale: 0.65, upkeep: 12, blurb: "A 150-foot yacht with a crew, a cinema deck, and a Cannes berth." },
  { id: "private-jet", category: "vehicles", label: "Private Jet", cost: 25000, resale: 0.6, upkeep: 30, blurb: "Long-range jet for festivals, premieres, and location scouting." },
  { id: "lakefront-cabin", category: "realestate", label: "Lakefront Cabin", cost: 850, resale: 0.9, upkeep: 0.3, blurb: "A quiet writing retreat on the water." },
  { id: "aspen-ski-chalet", category: "realestate", label: "Aspen Ski Chalet", cost: 6500, resale: 0.9, upkeep: 2.5, blurb: "Slopeside chalet for festival-season downtime." },
  { id: "manhattan-penthouse", category: "realestate", label: "Manhattan Penthouse", cost: 18000, resale: 0.9, upkeep: 6, blurb: "Top-floor penthouse for awards season and East Coast premieres." },
  { id: "private-island", category: "realestate", label: "Private Island", cost: 60000, resale: 0.85, upkeep: 25, blurb: "Your own island, airstrip included." },
  { id: "vintage-watches", category: "collectibles", label: "Vintage Watch Collection", cost: 250, resale: 0.8, upkeep: 0, blurb: "A vault of rare chronographs." },
  { id: "cinema-memorabilia", category: "collectibles", label: "Cinema Memorabilia Archive", cost: 600, resale: 0.75, upkeep: 0, blurb: "Original posters, props, and signed scripts from Hollywood history." },
  { id: "fine-art-portfolio", category: "collectibles", label: "Fine Art Portfolio", cost: 3000, resale: 0.85, upkeep: 0.5, blurb: "Museum-grade paintings, insured and climate controlled." },
  { id: "film-school-scholarship", category: "legacy", label: "Film School Scholarship", cost: 100, resale: 0, upkeep: 0, blurb: "Fund a year of tuition for emerging filmmakers. A gift, not an asset." },
  { id: "indie-cinema-grant", category: "legacy", label: "Indie Cinema Grant", cost: 500, resale: 0, upkeep: 0, blurb: "Back independent theaters and first-time directors. A gift, not an asset." },
  { id: "studio-museum-wing", category: "legacy", label: "Studio Museum Wing", cost: 10000, resale: 0, upkeep: 0, blurb: "Endow a museum wing in your name. A gift, not an asset." },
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
