// A tiny, kind filter for three-letter initials. It only blocks the obvious
// ones; the admin delete endpoint handles anything that slips through.
const BLOCKED = new Set([
  'ASS', 'AZZ', 'CUM', 'CNT', 'COK', 'DIK', 'DIC', 'DIX', 'FAG', 'FCK', 'FUC', 'FUK', 'FUQ', 'FKU',
  'JIZ', 'KKK', 'KYS', 'NAZ', 'NIG', 'NGR', 'PNS', 'PUS', 'SEX', 'SHT', 'SUK', 'TIT', 'TWT',
  'VAG', 'WTF', 'XXX', 'HOE', 'FAP'
]);

export const INITIALS_MESSAGE = "Let's keep the Nice List nice. Try different initials!";

/** Returns an error message, or null when the initials are fine. */
export function checkInitials(s) {
  if (typeof s !== 'string' || !/^[A-Z]{3}$/.test(s)) return 'Initials must be three letters A to Z.';
  if (BLOCKED.has(s)) return INITIALS_MESSAGE;
  return null;
}
