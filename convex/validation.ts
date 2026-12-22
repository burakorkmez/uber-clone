// Shared by the app (messages while typing) and the server (the check that counts).
// Each check returns a sentence to show the person, or null when the answer is fine.

export const digitsOnly = (value: string) => value.replace(/\D/g, '');

/** "4155550123" or "+1 415 555 0123" becomes "+14155550123". Null if it isn't a US number. */
export function normalizePhone(value: string) {
  const digits = digitsOnly(value).replace(/^1(?=\d{10}$)/, '');
  return /^[2-9]\d{2}[2-9]\d{6}$/.test(digits) ? `+1${digits}` : null;
}

export function checkName(value: string) {
  const name = value.trim();
  if (!name) return 'Enter your name.';
  return name.length > 40 ? 'Use 40 characters or fewer.' : null;
}

export function checkPhone(value: string) {
  return normalizePhone(value) ? null : 'That isn’t a US phone number. Check the digits.';
}

export function checkCarText(value: string) {
  const text = value.trim();
  if (!text) return 'Fill this in.';
  return text.length > 30 ? 'Use 30 characters or fewer.' : null;
}

export const MAX_CAR_AGE = 15;

export function checkYear(value: number, thisYear = new Date().getFullYear()) {
  const oldest = thisYear - MAX_CAR_AGE;
  if (!Number.isInteger(value) || value > thisYear + 1) return 'Enter the 4-digit year.';
  return value < oldest ? `Your car needs to be from ${oldest} or newer.` : null;
}

export const cleanCode = (value: string) => value.toUpperCase().replace(/[^A-Z0-9]/g, '');

export function checkPlate(value: string) {
  return /^[A-Z0-9]{2,8}$/.test(cleanCode(value)) ? null : 'Enter the plate as it appears on your car.';
}

export function checkLicense(value: string) {
  return /^[A-Z0-9]{4,20}$/.test(cleanCode(value)) ? null : 'Enter the number on your driver’s license.';
}
