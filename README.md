# wealth-for-ynab

### Initial deploy (per environment)

```sh
$ sam build
$ sam deploy --guided
```

### Development

The web app, the API and the deploy workflow all use Node.js 26 (the current LTS), set in `.nvmrc`. Run `nvm use` to switch to it.

#### Web

Run `npm run serve` in the `/web` directory.

#### Api

Run `sam build` in the root directory and then `sam local start-api`.

### Checks on pull requests

`.github/workflows/pr-check.yml` runs on every pull request into `main`. It runs the API tests, runs the same `sam build` as a deploy, starts the API Lambda's zip in AWS's Lambda image for Node and sends it a few requests, and builds the web app. It never signs in to AWS.

### Deploying with GitHub Actions

The project is trunk-based: `main` is the only long-lived branch.

| What                                   | Workflow                | Deploys to                    |
| -------------------------------------- | ----------------------- | ----------------------------- |
| A push to `main`                       | `Build and deploy dev`  | dev (`wealth-for-ynab-dev`)   |
| Pressing **Run workflow** on `Release` | `Release`, then `Deploy prod` | prod (`wealth-for-ynab-prod`) |

- **Dev:** the API stack is deployed when `api/`, `template.yml` or `samconfig.toml` change, and the web app when `web/` changes. Run it by hand from the Actions tab to deploy both.
- **Releasing to prod:** in the Actions tab, open `Release`, press **Run workflow** on `main` and pick patch, minor or major. It tags the current commit with the next version (starting at `v1.0.0`), publishes a GitHub release with generated notes, and starts `Deploy prod` on that tag. Publishing a release by hand in GitHub also starts `Deploy prod`.
- **AWS access:** GitHub signs in over OIDC, so no AWS keys are stored in GitHub. Dev uses the `wealth-for-ynab-github-deploy` role, which only `main` can use. Prod uses `wealth-for-ynab-github-deploy-prod`, which only `v*` tags can use. `sam deploy` hands the stack changes to the `wealth-for-ynab-cloudformation` role (`role_arn` in `samconfig.toml`), so the GitHub roles can't create IAM roles or other resources themselves.
- **Encryption:** each environment's `Users` table (sessions with YNAB tokens, and saved room settings) is encrypted with its own customer managed KMS key, `alias/wealth-for-ynab-<env>-users`, with yearly rotation. Only the stack's Lambda roles that use the table, and the CloudFormation role, can use the key, and only through DynamoDB. Account admins can manage the key, and can read the table's items through DynamoDB (for example in the console) when their IAM policy allows `kms:Decrypt`, as `AdministratorAccess` does. The key is kept if the stack is deleted. The CloudFormation role needs the KMS permissions in `misc/cloudformation-role-kms-policy.json` to create and manage it.
- **API Lambda:** the whole API is one Lambda, `ApiFunction`, a zip on Node.js 26 and arm64 built by `api/main/Makefile` (esbuild bundles `api/main/src/router.ts`, which picks the handler for each API Gateway route). `sam deploy` uploads the zip to the SAM artifacts bucket, and the CloudFormation role reads it from there with the permission in `misc/cloudformation-role-lambda-code-policy.json`. Each route still has its own API Gateway method, listed under `ApiFunction`'s events; `src/router.test.ts` checks that the router and the template list the same routes.
- The web build reads the bucket, CloudFront distribution and API address from the stack, so nothing is hard-coded per site.

The only optional secret is `SLACK_WEBHOOK`, which posts the result to Slack.

### Deployment to Dev Environment from your own computer

#### Web

Run `make deploy-web` in the root directory

#### Api (and the rest of the SAM template)

Run `make deploy-api` in the root directory

#### Both

Run `make deploy-all` in the root directory

### AWS SSM

These parameters must be created in AWS SSM Parameter Store

| Parameter                 | Value     |
| ------------------------- | --------- |
| `/YNAB/ClientId`          | 1Password |
| `/YNAB/ClientSecret`      | 1Password |
| `/Questrade/ClientId`     | 1Password |
| `/Questrade/ClientSecret` | 1Password |

### Income page

`/app/income` shows recurring income, such as paycheques, from the selected YNAB plan.

- The API route `GET /ynab/budgets/{budget_id}/income` (`YnabGetIncome` in `template.yml`) returns every inflow into an on-budget account, without transfers. Deploy the API before the web app so the page has data.
- The web app finds payees that pay on a steady schedule (weekly, every two weeks, twice a month or monthly, with at least 3 deposits) and offers them as income sources. The biggest one is picked by default.
- Each deposit is labelled from its YNAB memo first. The words `ESPP`, `RSU` or `Bonus` anywhere in the memo, in any case, mark it:
  - `ESPP`: a regular paycheque that came in lower. Counts as regular pay, left out of the average paycheque.
  - `RSU`: a regular paycheque with RSU tax righting added. Same as ESPP.
  - `Bonus`: counted as a bonus, not regular pay.
- Untagged deposits within a few days of an expected payday are regular pay. The rest are extra.
- The detection and labelling live in `web/src/services/income.ts`, with tests in `income.test.ts` (run `npx vitest run --globals` in `/web`).
