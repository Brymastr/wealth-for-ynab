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

| Branch        | Site | Stack                   |
| ------------- | ---- | ----------------------- |
| `development` | dev  | `wealth-for-ynab-dev`   |
| `main`        | prod | `wealth-for-ynab-prod`  |

- The API is built and deployed with SAM when `api/`, `template.yml` or `samconfig.toml` change. Any ECR repository listed in `samconfig.toml` that doesn't exist yet is created first.
- The web app is built and synced to the stack's S3 bucket when `web/` changes, then the CloudFront cache is cleared. The bucket, distribution and API address are read from the stack's outputs.
- Run the workflow by hand from the Actions tab to deploy everything. Run by hand on any other branch, it deploys to dev.

Repository secrets (Settings > Secrets and variables > Actions):

| Secret                  | Needed | Value                                                   |
| ----------------------- | ------ | ------------------------------------------------------- |
| `AWS_ACCESS_KEY_ID`     | yes    | Access key for an IAM user that can deploy the stacks   |
| `AWS_SECRET_ACCESS_KEY` | yes    | Its secret                                              |
| `AWS_REGION`            | no     | Defaults to `us-east-1`                                 |
| `SLACK_WEBHOOK`         | no     | Posts the result to Slack when set                      |

The IAM user needs to manage CloudFormation, Lambda, API Gateway, IAM roles, DynamoDB, ECR, S3, CloudFront and ACM for these stacks, and read the `/YNAB/*` SSM parameters.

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
