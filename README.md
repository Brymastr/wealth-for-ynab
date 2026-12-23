# wealth-for-ynab

### Initial deploy (per environment)

```sh
$ ./misc/create-registries <ENV NAME>
$ sam build
$ sam deploy --guided
```

### Development

#### Web

Run `npm run serve` in the `/web` directory.

#### Api

Run `sam build` in the root directory and then `sam local start-api`.

### Deploying with GitHub Actions

`.github/workflows/deploy.yml` deploys on every push:

| Branch        | Site | Stack                  |
| ------------- | ---- | ---------------------- |
| `development` | dev  | `wealth-for-ynab-dev`  |
| `main`        | prod | `wealth-for-ynab-prod` |

- GitHub signs in to AWS with the `wealth-for-ynab-github-deploy` IAM role over OIDC, so no AWS keys are stored in GitHub. The role trusts only this repo's `development` and `main` branches.
- When `api/` changes, the API tests run, then `.github/scripts/deploy-api.py` builds each function's container image, pushes it to the ECR repository the function already uses, and updates the function's code.
- When `web/` changes, the web app is built and synced to the stack's S3 bucket, then the CloudFront cache is cleared. The bucket, distribution and API address are read from the stack.
- Run the workflow by hand from the Actions tab, on `development` or `main`, to deploy both.

The role can only update existing function code and website files. Anything new in `template.yml` (a function, an API route, a setting) needs a one-time `sam deploy --config-env dev` (or `prod`) by someone with admin rights. Until then the workflow skips new functions with a warning.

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
