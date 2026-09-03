// The Options pages let you pick an expiration two ways: a "days out" quick
// pick (the way traders actually think -- "give me the ~30-day", not "give
// me the October 16th") and the exact-date dropdown for when a specific
// expiration matters. This module backs the quick pick.
//
// The chain fetched in App.jsx spans many real expiration dates; a target
// here just snaps to whichever listed expiration lands closest to that many
// calendar days out, so a target never fails just because the underlying
// doesn't happen to list a contract exactly N days away.

// Common horizons, in days. Weekly-ish at the short end (7/14), the classic
// ~30-45 day theta sweet spot in the middle, then out to a quarter. Kept
// small and round so the row reads as intent ("about a month"), not as a
// pretense of precision the chain can't honor.
export const DTE_TARGETS = [7, 14, 30, 45, 60, 90];

// The listed expiration nearest `targetDte`, or null if none are available.
// Ties (a target equidistant between two expirations) resolve to the
// nearer-dated one, which is the more liquid, more actively traded side.
export function nearestExpiration(expirations, targetDte) {
  if (!Array.isArray(expirations) || expirations.length === 0 || targetDte == null) return null;
  let best = null;
  let bestGap = Infinity;
  for (const exp of expirations) {
    if (exp?.dte == null) continue;
    const gap = Math.abs(exp.dte - targetDte);
    if (gap < bestGap || (gap === bestGap && best && exp.dte < best.dte)) {
      best = exp;
      bestGap = gap;
    }
  }
  return best;
}

// Which target chip (if any) the currently-selected expiration corresponds
// to -- so the row can highlight the active chip. An expiration counts as
// "the 30-day" only if it's genuinely the closest listed one to 30 AND
// within a tolerance, so a chip doesn't light up for an expiration that's
// really nothing like that horizon (e.g. a lone 200-day LEAP shouldn't make
// the "90" chip look active).
export function activeTarget(expirations, selectedExpiration) {
  const selected = expirations?.find((e) => e.expiration === selectedExpiration);
  if (!selected || selected.dte == null) return null;
  for (const target of DTE_TARGETS) {
    const nearest = nearestExpiration(expirations, target);
    if (nearest && nearest.expiration === selectedExpiration) {
      // Tolerance scales with the horizon: being 4 days off a 7-day target
      // is a different thing from being 4 days off a 90-day one.
      const tolerance = Math.max(4, target * 0.4);
      if (Math.abs(selected.dte - target) <= tolerance) return target;
    }
  }
  return null;
}

// Short label for an expiration: its days-out, which is how the quick pick
// frames everything. "17d" reads faster than a date when you're scanning
// for a horizon.
export function dteLabel(dte) {
  return dte == null ? '' : `${dte}d`;
}
