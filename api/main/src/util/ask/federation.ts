import { GetWebIdentityTokenCommand, STSClient } from '@aws-sdk/client-sts';

/**
 * Signs the ask Lambda in to the Claude API as itself, with no stored key: AWS STS issues a short-lived web
 * identity token for the Lambda's role, and Anthropic's Workload Identity Federation exchanges it for a
 * short-lived Claude access token. The Claude Console holds the matching federation rule, which names this
 * role's ARN. The SDK caches the access token in memory and exchanges a new one before it expires.
 */

export const ANTHROPIC_AUDIENCE = 'https://api.anthropic.com';

/** The four Console IDs that name the federation rule, stored as plain Parameter Store strings. */
export const FEDERATION_PARAMETERS = [
  'AnthropicFederationRuleId',
  'AnthropicOrganizationId',
  'AnthropicServiceAccountId',
  'AnthropicWorkspaceId',
] as const;

export interface FederationConfig {
  federationRuleId: string;
  organizationId: string;
  serviceAccountId?: string;
  workspaceId?: string;
}

const looksLike = (value: string | undefined, prefix: string) =>
  typeof value === 'string' && value.trim().startsWith(prefix) ? value.trim() : undefined;

/** The federation settings from Parameter Store values, or null until the rule and organization are set. */
export function federationConfig(values: Array<string | undefined>): FederationConfig | null {
  const [rule, organization, serviceAccount, workspace] = values;
  const federationRuleId = looksLike(rule, 'fdrl_');
  const organizationId = organization?.trim();
  if (!federationRuleId || !organizationId) return null;
  return {
    federationRuleId,
    organizationId,
    serviceAccountId: looksLike(serviceAccount, 'svac_'),
    workspaceId: looksLike(workspace, 'wrkspc_') ?? (workspace?.trim() === 'default' ? 'default' : undefined),
  };
}

const sts = new STSClient({ region: process.env.AWS_REGION || 'us-east-1' });

/** STS wouldn't issue the identity token. `reason` is the AWS error's name, which says why. */
export class AwsIdentityTokenError extends Error {
  name = 'AwsIdentityTokenError';
  constructor(public reason: string) {
    super(`STS didn't issue a web identity token (${reason})`);
  }
}

/** A fresh STS web identity token for this Lambda's role, for Anthropic's audience. */
export async function awsIdentityToken(): Promise<string> {
  let token: string | undefined;
  try {
    const response = await sts.send(
      new GetWebIdentityTokenCommand({
        Audience: [ANTHROPIC_AUDIENCE],
        SigningAlgorithm: 'RS256',
        DurationSeconds: 900,
      }),
    );
    token = response.WebIdentityToken;
  } catch (error) {
    // e.g. OutboundWebIdentityFederationDisabledException, or AccessDenied without sts:GetWebIdentityToken
    throw new AwsIdentityTokenError((error as Error)?.name ?? 'Unknown');
  }
  if (!token) throw new AwsIdentityTokenError('EmptyToken');
  return token;
}

/** The sign-in failure behind `error`, if it is one: an STS refusal or a failed token exchange. */
export function signInFailure(error: unknown): { reason: string; statusCode?: number | null } | null {
  let current: unknown = error;
  for (let depth = 0; current && depth < 5; depth++) {
    if (current instanceof AwsIdentityTokenError) return { reason: current.reason };
    const named = current as { name?: string; statusCode?: number | null; cause?: unknown };
    if (named.name === 'WorkloadIdentityError')
      return { reason: 'TokenExchange', statusCode: named.statusCode };
    current = named.cause;
  }
  return null;
}
