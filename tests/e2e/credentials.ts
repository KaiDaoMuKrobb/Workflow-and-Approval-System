/**
 * The password the demo accounts were seeded with.
 *
 * Read, never guessed. A spec that falls back to a literal when the variable is
 * absent still runs, fails at the login assertion, and reports a broken product
 * rather than a missing setting. That cost an afternoon once.
 */
export function demoPassword(): string {
  const value = process.env.DEMO_USER_PASSWORD;

  if (!value) {
    throw new Error(
      'DEMO_USER_PASSWORD is not set. The journeys sign in as the seeded demo ' +
        'accounts, so the value has to match the one prisma/seed.ts hashed. ' +
        'Locally it comes from .env; in CI the workflow sets it.'
    );
  }

  return value;
}
