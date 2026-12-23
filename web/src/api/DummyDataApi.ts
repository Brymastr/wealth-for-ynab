import { subMonths, addMonths } from 'date-fns';
import { formatEndOfMonth } from '@/services/helper';
import type { IncomeTransaction, WorthDate } from '@/types';

export class DummyDataApi {
  private randomNumber(minLength = 8, maxLength = 50) {
    return ~~(Math.random() * (maxLength - minLength + 1) + minLength);
  }

  private generateRandomDataset(seriesLength: number) {
    const dataset: number[] = [];
    const modifier = this.randomNumber(1, 10);

    const probability = [-1933, -554, 190, 534, 674, 722, 930, 1687, 2329, 3542].map(x => x * modifier);
    let currentValue = this.randomNumber(-50000, 100000);

    for (let i = 0; i < seriesLength; i++) {
      const random = this.randomNumber(1, 10);

      currentValue += probability[random - 1];

      dataset.push(currentValue);
    }

    return dataset;
  }

  private getDateRange(seriesLength: number) {
    const date = subMonths(new Date(), seriesLength);

    const dates: string[] = [];

    for (let i = 0; i <= seriesLength; i++) {
      const d = formatEndOfMonth(addMonths(date, i).toISOString());
      dates.push(d);
    }

    return dates;
  }

  public generateNetWorth() {
    const seriesLength = this.randomNumber();

    const dates = this.getDateRange(seriesLength);
    const values: number[] = this.generateRandomDataset(seriesLength);

    const result: WorthDate[] = [];

    for (let i = 0; i < seriesLength; i++) {
      const x: WorthDate = {
        date: dates[i],
        worth: values[i],
      };

      if (i !== 0) {
        const { date, worth } = result[i - 1];
        x.previous = { date, worth };
      }

      result.push(x);
    }

    return result;
  }

  /**
   * Made-up income: a biweekly paycheque that grows each year, with lower ESPP cheques in May and November,
   * a yearly bonus in March, the odd off-schedule deposit, and a small monthly interest payment.
   */
  public generateIncome(): IncomeTransaction[] {
    const DAY = 24 * 60 * 60 * 1000;
    const today = Date.now();
    const start = Date.UTC(new Date().getUTCFullYear() - 3, 0, 7);
    const income: IncomeTransaction[] = [];
    let id = 0;

    const add = (
      time: number,
      amount: number,
      payeeId: string,
      payeeName: string,
      memo: string | null = null,
    ) => {
      income.push({
        id: `dummy-income-${id++}`,
        date: new Date(time).toISOString().substring(0, 10),
        amount: Math.round(amount * 100) / 100,
        payeeId,
        payeeName,
        accountId: 'dummy-chequing',
        accountName: 'Chequing',
        memo,
      });
    };

    const base = this.randomNumber(2400, 3600);
    let lastBonusYear = -1;
    for (let time = start; time <= today; time += 14 * DAY) {
      const date = new Date(time);
      const yearsIn = date.getUTCFullYear() - new Date(start).getUTCFullYear();
      const paycheque = base * Math.pow(1.04, yearsIn);
      const month = date.getUTCMonth();
      const isEsppCheque = (month === 4 || month === 10) && date.getUTCDate() > 14 && Math.random() < 0.6;

      if (isEsppCheque) add(time, paycheque * 0.7, 'dummy-employer', 'Employer Inc.', 'ESPP');
      else add(time, paycheque, 'dummy-employer', 'Employer Inc.');

      if (month === 2 && lastBonusYear !== date.getUTCFullYear()) {
        lastBonusYear = date.getUTCFullYear();
        add(time, paycheque * 2.5, 'dummy-employer', 'Employer Inc.', 'Bonus');
      }

      if (Math.random() < 0.04)
        add(time + 4 * DAY, this.randomNumber(200, 1500), 'dummy-employer', 'Employer Inc.');
    }

    const startDate = new Date(start);
    for (let month = 0; ; month++) {
      const lastDay = Date.UTC(startDate.getUTCFullYear(), startDate.getUTCMonth() + month + 1, 0);
      if (lastDay > today) break;
      add(lastDay, this.randomNumber(3, 30), 'dummy-bank', 'Savings interest');
    }

    return income.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  }
}

export const useDummyDataApi = () => new DummyDataApi();
