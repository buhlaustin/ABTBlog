// Shared detector for films bought on the festival acquisitions market.
// Full-ownership packages set distributionOnly to false, so callers must not
// rely on that flag alone.

export function isFestivalAcquisition(f) {
  if (!f) return false;
  // Indie Auction sales keep the founder's filmmaker credit and also stamp rightsPackage.
  if (f.indieSale || f.soldViaIndieAuction) return false;
  const rights = String(f.rightsPackage || "");
  const festivalRights = Boolean(rights) && !/^Sold\b/i.test(rights);
  return Boolean(
    f.festivalAcquisition ||
      f.distributionOnly ||
      f.acquisitionCost != null ||
      festivalRights ||
      (Array.isArray(f.history) && f.history.some((h) => /acquisition/i.test(String(h)))),
  );
}

export function clearFestivalAcquisitionFilmmakerCredit(f) {
  if (!isFestivalAcquisition(f)) return false;
  f.festivalAcquisition = true;
  delete f.attributedTo;
  delete f.filmmaker;
  delete f.indieEntry;
  delete f.indieFilmmaker;
  return true;
}
