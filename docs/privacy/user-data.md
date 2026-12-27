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
| `AskUsage#<day or month>` | Question counts only, expire by themselves | Ask (off in prod) |

`DELETE /ynab/user-data` (`api/main/src/functions/ynab/deleteUserData.ts`) deletes every item under the user's
`HashKey`, whatever its RangeKey, so record types added later are covered too. The session goes with it, which
signs the user out, and the YNAB tokens go, so the app can't read their YNAB data any more. YNAB documents no
endpoint to revoke an OAuth token, so the token is forgotten rather than revoked; it can no longer be used by
the app because nothing holds it.

Not stored: YNAB transactions (read live on each request), and Ask questions and answers. The Ask function keeps a
plan's transactions in its own memory for up to 15 minutes between questions, and that copy goes with the Lambda
instance.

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
