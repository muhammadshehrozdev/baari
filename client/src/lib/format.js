const rupees = new Intl.NumberFormat('en-US');
export const money = (amount) => `Rs ${rupees.format(amount)}`;

const formatter = (options) => new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', ...options });
const fullDate = formatter({ day: 'numeric', month: 'short', year: 'numeric' });
const monthOnly = formatter({ month: 'short', year: 'numeric' });
const moment = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true,
});

// Dates arrive as 'YYYY-MM-DD' and mean that day, whatever the time zone of the phone.
const asUtc = (date) => new Date(`${date}T00:00:00Z`);
export const formatDate = (date) => fullDate.format(asUtc(date));
export const formatMonth = (date) => monthOnly.format(asUtc(date));
export const formatMoment = (value) => moment.format(new Date(value));

export function initials(name) {
  const words = name.trim().split(/\s+/);
  const letters = words.length > 1 ? [words[0], words.at(-1)] : [words[0]];
  return letters.map((word) => [...word][0]?.toUpperCase() ?? '').join('');
}

export const firstName = (name) => name.trim().split(/\s+/)[0];

// A 64-letter code in groups of eight, which people can compare by eye.
export const codeGroups = (code) => code.match(/.{1,8}/g) ?? [];

// Adds months the way the server does; used only for the preview of a new committee.
export function monthsLater(date, months) {
  const [year, month] = date.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1 + months, 1)).toISOString().slice(0, 10);
}
