import { DummyDataApi } from '@/api/DummyDataApi';
import { seededRandom } from '@/api/random';
import { samplePlans } from '@/composables/DummyBackend';

const api = new DummyDataApi();

describe('seededRandom', () => {
  it('gives the same numbers for the same seed', () => {
    const a = seededRandom(42);
    const b = seededRandom(42);
    const first = [a(), a(), a()];
    expect([b(), b(), b()]).toEqual(first);
    first.forEach(n => expect(n >= 0 && n < 1).toBe(true));
  });
});

describe('mock net worth', () => {
  it('is the same every time for a seed', () => {
    const options = { seed: 7, months: 60 };
    expect(api.generateNetWorth(options)).toEqual(api.generateNetWorth(options));
    expect(api.generateNetWorth(options)).not.toEqual(api.generateNetWorth({ ...options, seed: 8 }));
  });

  it('has one entry per month, ending this month', () => {
    const data = api.generateNetWorth({ seed: 1, months: 24 });
    expect(data).toHaveLength(24);
    const now = new Date();
    const thisMonth = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
    expect(data[23].date.startsWith(thisMonth)).toBe(true);
    data.forEach(({ worth }) => expect(Number.isFinite(worth)).toBe(true));
    expect(data[0].previous).toBeUndefined();
    expect(data[5].previous).toEqual({ date: data[4].date, worth: data[4].worth });
  });

  it('starts the starter plan below zero and grows the household plan', () => {
    for (const plan of samplePlans) {
      const data = api.generateNetWorth(plan);
      expect(data).toHaveLength(plan.months);
      if (plan.profile === 'starter') expect(data[0].worth).toBeLessThan(0);
      expect(data[data.length - 1].worth).toBeGreaterThan(data[0].worth);
    }
  });
});

describe('mock income', () => {
  it('is the same every time for a seed', () => {
    expect(api.generateIncome(3)).toEqual(api.generateIncome(3));
    expect(api.generateIncome(3)).not.toEqual(api.generateIncome(4));
  });
});
