// Every error the API can answer with. The website has a sentence for each code in both languages.
export const ERRORS = {
  INVALID_INPUT: 400,
  NOT_A_PHOTO: 400,
  START_DATE_PASSED: 400,
  WRONG_LOGIN: 401,
  WRONG_PASSWORD: 400,
  LOGIN_REQUIRED: 401,
  BLOCKED_ORIGIN: 403,
  ORGANIZER_ONLY: 403,
  NOT_FOUND: 404,
  EMAIL_TAKEN: 409,
  DEMO_ACCOUNT: 403,
  ALREADY_JOINED: 409,
  COMMITTEE_FULL: 409,
  COMMITTEE_NOT_OPEN: 409,
  TOO_MANY_REQUESTS_TO_JOIN: 409,
  TOO_MANY_COMMITTEES: 409,
  SEATS_TOO_FEW: 409,
  SEATS_NOT_FULL: 409,
  NOT_SEALED: 409,
  NUMBERS_MISSING: 409,
  DRAW_NOT_DONE: 409,
  ALREADY_DRAWN: 409,
  NOT_ACTIVE: 409,
  ALREADY_PAID: 409,
  PAYMENT_ALREADY_DECIDED: 409,
  POT_HANDED_OVER: 409,
  NOT_THIS_TURN: 409,
  PAYMENTS_MISSING: 409,
  NOT_YOUR_TURN: 403,
  CANNOT_UNDO: 409,
  CHANGED_MEANWHILE: 409,
  PHOTO_TOO_BIG: 413,
  TOO_MANY_TRIES: 429,
  SERVER_ERROR: 500,
  DATABASE_DOWN: 503,
};

export class AppError extends Error {
  constructor(code, details) {
    super(code);
    this.code = code;
    this.status = ERRORS[code];
    this.details = details;
  }
}

export const check = (condition, code, details) => {
  if (!condition) throw new AppError(code, details);
};
