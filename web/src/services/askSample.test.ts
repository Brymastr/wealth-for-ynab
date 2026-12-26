import { describe, expect, it } from 'vitest';
import { answerSampleQuestion, SAMPLE_OTHER_QUESTION, sampleQuestions } from './askSample';

const today = new Date('2026-12-15T12:00:00Z');

describe('answerSampleQuestion', () => {
  it('answers each suggested question on both sample plans', () => {
    for (const plan of ['sample-household', 'sample-starter']) {
      for (const question of sampleQuestions) {
        const { answer, steps } = answerSampleQuestion(question, plan, today);
        expect(answer).not.toBe(SAMPLE_OTHER_QUESTION);
        expect(steps.length).toBeGreaterThan(0);
      }
    }
  });

  it('matches a suggested question without caring about case or punctuation', () => {
    const { answer } = answerSampleQuestion(
      'what did i spend on TAKEOUT this fall',
      'sample-household',
      today,
    );
    expect(answer).toContain('September 1 to November 30, 2026');
  });

  it("uses last year's fall before September", () => {
    const { steps } = answerSampleQuestion(
      sampleQuestions[0],
      'sample-household',
      new Date('2026-05-01T00:00:00Z'),
    );
    expect(steps[0]).toContain('2025-09-01 to 2025-11-30');
  });

  it('names last month and the last three months from today', () => {
    expect(answerSampleQuestion(sampleQuestions[3], 'sample-starter', today).answer).toContain(
      'November 2026',
    );
    expect(answerSampleQuestion(sampleQuestions[2], 'sample-starter', today).steps[0]).toBe(
      'Totals of income, 2026-09-01 to 2026-11-30 by payee',
    );
  });

  it('explains that other questions need a real plan', () => {
    expect(answerSampleQuestion('Can I afford a boat?', 'sample-household', today)).toEqual({
      answer: SAMPLE_OTHER_QUESTION,
      steps: [],
    });
  });
});
