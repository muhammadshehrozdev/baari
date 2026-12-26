// Demo data deletes itself: MongoDB removes a document once its expiresAt has passed.
// Documents without the field stay.
export const expiresAt = { type: Date, index: { expires: 0 } };
