// Films whose full rights left the player studio, typically via Indie Auction.
export function isSoldStudioFilm(f) {
  return Boolean(f && (f.stage === "Sold" || f.soldViaIndieAuction || f.indieSale));
}
