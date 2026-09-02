// Single source of truth for the preorder drop date and price.
// The same ISO string is duplicated as DROP_DATE_ISO in public/bootcamp-course.html's
// inline script (client can't import server modules) — if this ever changes, update both.
export const DROP_DATE_ISO = "2026-09-20T12:00:00-04:00";
export const DROP_DATE_MS = new Date(DROP_DATE_ISO).getTime();
export const PRICE_USD_CENTS = 49700; // $497.00
