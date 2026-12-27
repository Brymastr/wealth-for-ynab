import { featureOn } from './features';

describe('featureOn', () => {
  it('is on when the variable is missing', () => {
    expect(featureOn('Ask', {})).toBe(true);
  });

  it('is on when set to on', () => {
    expect(featureOn('Questrade', { FeatureQuestrade: 'on' })).toBe(true);
  });

  it('is off when set to off, in any case and with spaces', () => {
    expect(featureOn('Ask', { FeatureAsk: 'off' })).toBe(false);
    expect(featureOn('Ask', { FeatureAsk: ' OFF ' })).toBe(false);
  });

  it('reads only its own variable', () => {
    expect(featureOn('Ask', { FeatureQuestrade: 'off' })).toBe(true);
  });
});
