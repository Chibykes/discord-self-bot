/** Runtime Clerk flags. Call from request-time Server Components, never module scope. */

export function getClerkPublishableKey() {
  return process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY?.trim() || "";
}

export function isClerkEnabled() {
  return Boolean(getClerkPublishableKey() && process.env.CLERK_SECRET_KEY?.trim());
}
