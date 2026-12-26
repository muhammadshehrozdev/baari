// Browser storage can be switched off or full. Nothing here is essential, so failures are ignored.
export function readStored(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}

export function store(key, value) {
  try { localStorage.setItem(key, value); } catch { /* not essential */ }
}

// The seal a member saw when they gave their number stays on their own phone. After the draw the
// app compares it with the seal in the record, so not even the server could swap it quietly.
const sealKey = (committeeId, userId) => `baari-seal-${committeeId}-${userId}`;
export const rememberSeal = (committeeId, userId, seal) => store(sealKey(committeeId, userId), seal);
export const rememberedSeal = (committeeId, userId) => readStored(sealKey(committeeId, userId));
