import { isClerkAPIResponseError } from '@clerk/expo';
import { ConvexError } from 'convex/values';

/** The sentence to show someone when a request fails. */
export function errorMessage(error: unknown) {
  if (error instanceof ConvexError && typeof error.data === 'string') return error.data;
  if (isClerkAPIResponseError(error)) {
    const first = error.errors[0];
    if (first) return first.longMessage ?? first.message;
  }
  return 'Something went wrong. Check your connection and try again.';
}
