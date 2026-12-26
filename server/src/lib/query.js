import mongoose from 'mongoose';

// Query operators are switched off for plain filters (see config/db.js), so our own use of $in
// has to be marked as trusted.
export const anyOf = (values) => mongoose.trusted({ $in: values });
