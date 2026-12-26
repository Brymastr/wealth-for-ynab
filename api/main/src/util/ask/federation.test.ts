import { AwsIdentityTokenError, federationConfig, signInFailure } from './federation';

describe('federationConfig', () => {
  it('needs the rule and the organization', () => {
    expect(federationConfig([undefined, undefined, undefined, undefined])).toBeNull();
    expect(federationConfig(['fdrl_1', undefined, undefined, undefined])).toBeNull();
    expect(federationConfig(['not-a-rule', 'org', undefined, undefined])).toBeNull();
  });

  it('keeps well-formed IDs and drops the rest', () => {
    expect(federationConfig([' fdrl_1 ', 'org-uuid', 'svac_2', 'wrkspc_3'])).toEqual({
      federationRuleId: 'fdrl_1',
      organizationId: 'org-uuid',
      serviceAccountId: 'svac_2',
      workspaceId: 'wrkspc_3',
    });
    expect(federationConfig(['fdrl_1', 'org-uuid', 'oops', 'default'])).toEqual({
      federationRuleId: 'fdrl_1',
      organizationId: 'org-uuid',
      serviceAccountId: undefined,
      workspaceId: 'default',
    });
  });
});

describe('signInFailure', () => {
  it('spots an STS refusal and a failed token exchange, also when wrapped', () => {
    expect(
      signInFailure(new AwsIdentityTokenError('OutboundWebIdentityFederationDisabledException')),
    ).toEqual({
      reason: 'OutboundWebIdentityFederationDisabledException',
    });
    const exchange = Object.assign(new Error('Authentication failed'), {
      name: 'WorkloadIdentityError',
      statusCode: 401,
    });
    expect(signInFailure(new Error('wrapped', { cause: exchange }))).toEqual({
      reason: 'TokenExchange',
      statusCode: 401,
    });
  });

  it('leaves other errors alone', () => {
    expect(signInFailure(new Error('YNAB is down'))).toBeNull();
    expect(signInFailure({ code: 400, message: 'Unknown plan' })).toBeNull();
  });
});
