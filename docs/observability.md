# Observability

Everything stays in AWS: traces in X-Ray (through CloudWatch Transaction Search) and one CloudWatch dashboard per environment.

## Traces

- Every function has Lambda active tracing (`Tracing: Active` in `template.yml` Globals), so each request starts an X-Ray trace, and a cold start shows its init time.
- `api/main/src/util/telemetry` sets up the OpenTelemetry SDK. `esbuild.js` wraps every function's handler with `withTelemetry`, so no function has to import it.
  - Each invocation is a span named after its route template, such as `GET /ynab/budgets/{budget_id}/stats`, with `faas.coldstart`.
  - The http and undici instrumentations add a span for each outgoing call: YNAB, Questrade, Bank of Canada, and the AWS SDK's DynamoDB, KMS and SSM calls, named like `DynamoDB.Query`.
  - Spans go over UDP to the X-Ray daemon that Lambda runs next to the function, in the OTLP format the daemon accepts, so no HTTPS call is made per request.
- What's never recorded: request or response bodies, query strings, ids in URL paths (they become `{id}`), and the real request path, which can hold the session token. API Gateway tracing stays off for that reason. No trace headers are sent to YNAB, Questrade or the Bank of Canada.
- Where to look: CloudWatch > Application Signals > Transaction Search, or Trace Map, for the `wealth-for-ynab-<env>` service.

## Dashboard

`wealth-for-ynab-<env>` in CloudWatch, defined as `Dashboard` in `template.yml` (the stack output `DashboardUrl` links to it):

- Lambda invocations, errors, and average and p95 duration per function, from the metrics Lambda publishes anyway.
- Cold starts per hour, and cold starts with average and max init time per function, from Lambda's own report lines in the logs.
- Users table consumed RCU (table, SessionIndex, AuthIndex) and WCU.
- Unique users per day, and unique users with signed-in requests in the chosen time range, from trace spans in `aws/spans` (Transaction Search). The session middleware puts `app.user_hash` on each signed-in request's span: a one-way SHA-256 of the internal user id, never the id. Only requests Lambda traces are counted (it samples), so busy days can read low.

## Logging rule

Log as little as possible, and nothing that ties a line to a user: no user ids, no session or OAuth tokens, no YNAB plan, account or payee ids, no emails, names or amounts. Then the Users table is the only place user data lives, and deleting a user's records there deletes everything. Details about a request go on its trace span instead.

- Spans: `annotate()` in `api/main/src/util/telemetry/span.ts` adds counts, statuses and short scrubbed strings as `app.*` attributes (sign-in and first-time, upstream error status and endpoint, and for transaction reads `app.ynabDelta` (whether YNAB was asked only for changes), `app.ynabReceived` and `app.ynabLive`, transaction counts). `markUser()` adds `app.user_hash`, a one-way hash of the internal user id; that hash is the only thing about the user on a span.
- Logs: only errors, through `recordError()` (which also puts them on the span), since a request Lambda didn't sample has no span. Each is one JSON line: an event name and safe fields, filtered by `util/log.ts`.
- `util/log.test.ts` fails the build if any file other than `util/log.ts` calls `console`, or if the telemetry code names a user id, session or plan.
- Traces keep route templates (`/ynab/budgets/{budgetId}/income`) and redacted outgoing URLs, never real paths or query strings.
- Tokens never travel in URLs: the session check reads a header, and sign-in hands the session to the web app in the URL fragment, which browsers don't send to servers.
- Spans in `aws/spans` and logs in `/wealth-for-ynab/<env>/functions` are both kept 30 days.

## Logs

All functions log to `/wealth-for-ynab/<env>/functions` in JSON, kept 30 days. Each log stream is named after the function that wrote it. `api/logs` tails it. The older `/aws/lambda/...` log groups from before this change never expire and can be deleted.

## Costs at today's traffic

- Lambda and DynamoDB metrics: free. No custom metrics are created.
- Dashboard: free for the first 3 dashboards of up to 50 metrics, then US$3 a month each. The per-function graphs can count as more than 50 metrics.
- Traces: spans are stored as CloudWatch Logs in `aws/spans`, about a kilobyte each. Pennies a month.
- Logs Insights widgets: US$0.005 per GB scanned each time the dashboard loads. With 30-day retention that stays tiny.
- Not used on purpose: Lambda Insights, per-user custom metrics, Application Signals.

## One-time account setup

1. Transaction Search, an account-wide X-Ray setting: CloudWatch > Settings > X-Ray traces > Transaction Search > Enable. It puts X-Ray segments and OpenTelemetry spans in the `aws/spans` log group together.
2. The deploy role `wealth-for-ynab-cloudformation` needs to be able to attach `AWSXrayWriteOnlyAccess` to function roles (SAM adds it with `Tracing: Active`), manage the `wealth-for-ynab-*` dashboards, and create the `/wealth-for-ynab/*` log groups.
