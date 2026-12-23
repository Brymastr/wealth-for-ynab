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

### Deployment to Dev Environment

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
