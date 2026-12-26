import { createHash } from 'crypto';

// One log line per signed-in request, with a one-way hash of the user's id, so the dashboard can
// count distinct users with Logs Insights. Never the raw id, and nothing else about the user.
export const USER_LOG_PREFIX = 'wfy.user';

export function hashUserId(userId: string): string {
  return createHash('sha256').update(`wealth-for-ynab:${userId}`).digest('hex').slice(0, 16);
}

export function logUser(userId: string | undefined) {
  if (!userId) return;
  console.log(`${USER_LOG_PREFIX} ${hashUserId(userId)}`);
}
