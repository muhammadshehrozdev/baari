// Dates are plain 'YYYY-MM-DD' text and "today" is the date in Pakistan, so a payment made at
// 1 a.m. in Lahore counts for the right day wherever the server runs.
const pakistanDate = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Karachi', year: 'numeric', month: '2-digit', day: '2-digit',
});

export const dateInPakistan = (moment = new Date()) => pakistanDate.format(moment);

export function isDate(text) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  const parsed = new Date(`${text}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(text);
}

// The same day of each month, or the last day of a month that is too short. Always counted from
// the start date: 31 Jan, 28 Feb, 31 Mar.
export function addMonths(date, months) {
  const [year, month, day] = date.split('-').map(Number);
  const lastDay = new Date(Date.UTC(year, month - 1 + months + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, month - 1 + months, Math.min(day, lastDay))).toISOString().slice(0, 10);
}

export const dueDateOf = (startDate, round) => addMonths(startDate, round - 1);
