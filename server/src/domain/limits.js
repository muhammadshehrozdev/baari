export const SEATS = { min: 2, max: 24 };
export const AMOUNT = { min: 100, max: 1_000_000 };
export const MAX_OPEN_REQUESTS = 50;
export const MAX_COMMITTEES_PER_ORGANIZER = 30;
export const METHODS = ['cash', 'bank', 'easypaisa', 'jazzcash', 'other'];

const HOUR = 60 * 60 * 1000;
// If someone never adds a number, the organizer can open the draw this long after sealing.
export const NUMBER_WAIT_MS = 24 * HOUR;
export const SESSION_MS = 14 * 24 * HOUR;
export const DEMO_MS = 24 * HOUR;
