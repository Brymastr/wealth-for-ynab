/**
 * Features that each stack can switch off. The stack passes each one to every function as an environment
 * variable named Feature<Name> (template.yml parameter FeatureQuestrade). prod's samconfig turns it off; dev and
 * local runs leave it on.
 */
export type Feature = 'Questrade';

/** On unless the stack sets Feature<Name> to "off", so a missing variable (local runs, tests) leaves it on. */
export function featureOn(name: Feature, env: Record<string, string | undefined> = process.env): boolean {
  return (env[`Feature${name}`] ?? 'on').trim().toLowerCase() !== 'off';
}
