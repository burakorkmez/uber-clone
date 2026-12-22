/** Adds punctuation only once there's a digit after it, so backspace never gets stuck. */
export function formatPhone(value: string) {
  const digits = value.replace(/^\+1/, '');
  if (digits.length < 4) return digits;
  const area = `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}`;
  return digits.length < 7 ? area : `${area}-${digits.slice(6)}`;
}

export const formatFare = (cents: number) => `$${(cents / 100).toFixed(2)}`;

export const formatTrip = ({ miles, minutes }: { miles: number; minutes: number }) =>
  `${minutes} min, ${miles.toFixed(1)} mi`;
