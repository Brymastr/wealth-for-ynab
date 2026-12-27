# What wealth for ynab stores about a user, and how it's deleted

YNAB's OAuth app rules ask apps to delete a user's data when they request it. A signed-in user does that
themselves from Settings > Delete my data (`/app/delete-data`), in both looks.

## Stored on the server

Everything is in one DynamoDB table, `Users-<env>`, under the user's own `HashKey` (a random id made at first
sign-in, not their YNAB id):

| RangeKey | What it holds | Written by |
| --- | --- | --- |
| `Session` | Session token, start and expiry | sign-in |
| `YNAB` | YNAB user id, access and refresh tokens, expiry | sign-in, token refresh |
| `Info` | First and last sign-in dates | sign-in |
| `RoomSettings#<plan>` | Contribution room account types and starting figures, the optimizer's inputs, and the tax estimate's province and typed-in amounts by year | Contribution room and Tax pages |
| `StatsSettings#<plan>` | Stats account groups and debt terms | Stats page |
| `PlannerSettings#<plan>` | Retirement planner birth year, ages, assumptions, any figures typed over YNAB's, what-if scenarios | Retirement page (off in prod) |
| `Acb` | Capital gains trades | Capital gains page |
| `Questrade` | Questrade tokens (KMS-encrypted per user) and account list | Questrade sync (off in prod) |
| `AskUsage#<day or month>` | Question counts only, expire by themselves | Ask your money (removed Dec 2026; old counters may remain on dev until they expire) |

`DELETE /ynab/user-data` (`api/main/src/functions/ynab/deleteUserData.ts`) deletes every item under the user's
`HashKey`, whatever its RangeKey, so record types added later are covered too. The session goes with it, which
signs the user out, and the YNAB tokens go, so the app can't read their YNAB data any more. YNAB documents no
endpoint to revoke an OAuth token, so the token is forgotten rather than revoked; it can no longer be used by
the app because nothing holds it.

Not stored: YNAB transactions. The routes that read them (net worth, income, stats, cash flow, contribution room)
share one copy per plan in the API Lambda's own memory (`api/main/src/util/transactionCache.ts`), so a later
request asks YNAB only for what changed since. It is never written to disk, a database or a log, it is dropped
after 15 minutes unused or when the Lambda instance stops, and it's keyed by a one-way hash of the user and plan.
Every request still asks YNAB with the user's own token first, so a revoked token or removed plan gets an error,
not the cached copy. Deleting a user's data drops it on that instance; elsewhere it can't be read again, since the
session is gone, and it expires within 15 minutes.

## Stored in the browser

`localStorage`: `wealthforynab` (session, cached plans and settings) and `wealth-acb:<backend>` (capital gains
trades). Deleting clears both. `wealthforynab-look` (current look or Horizon) stays, since it says nothing about the
user.

## Logs and backups

- Function logs go to `/wealth-for-ynab/<env>/functions`, kept 30 days. They hold a one-way hash of the user id per
  request and error summaries, no tokens or account details. They expire rather than being deleted per user.
- Log groups from the 2021 stack (`/aws/lambda/wealth-for-ynab-<env>-*`) never expire, and the dev ones hold old
  session records. They're outside this stack; give them a retention period or delete them.
- DynamoDB backups (like `Users-prod-before-v2-2026-12-27`) keep the rows they were taken with. Delete one once it's
  no longer needed.
