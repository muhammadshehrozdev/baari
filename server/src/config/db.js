import mongoose from 'mongoose';

// Values from a request can never act as query operators such as { $ne: null }.
mongoose.set('sanitizeFilter', true);

let connecting = null;

// Serverless functions start often and handle many requests at once, so they share one attempt.
export function connectDb(uri) {
  if (mongoose.connection.readyState === 1) return Promise.resolve();
  connecting ??= mongoose
    .connect(uri, { serverSelectionTimeoutMS: 5000, maxPoolSize: 10 })
    .finally(() => { connecting = null; });
  return connecting;
}
