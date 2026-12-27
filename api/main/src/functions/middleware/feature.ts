import { Feature, featureOn } from 'util/features';
import { Result } from './apiGateway';

/**
 * Answers 404 when a feature is switched off in this environment (see util/features), before the request reads
 * a session or calls anything else.
 */
export default function requireFeature(name: Feature) {
  return async function feature(input: Result): Promise<Result> {
    if (!featureOn(name)) throw { code: 404, message: "This feature isn't available." };
    return input;
  };
}
