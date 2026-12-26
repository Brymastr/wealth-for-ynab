// Turns an outgoing request into a span name and attributes that are safe to keep in traces.
// Query strings are dropped (YNAB's OAuth exchange and others can carry codes and secrets there),
// and path segments that look like ids (budget and account ids, Questrade account numbers, dates)
// become {id}, so a trace shows which endpoint was called but not whose data.

const ID_LIKE = /\d/;

export function redactPath(path: string | undefined): string {
  if (!path) return '/';
  const withoutQuery = path.split(/[?#]/, 1)[0] || '/';
  return withoutQuery
    .split('/')
    .map(segment => (segment.length > 3 && ID_LIKE.test(segment)) || segment.length > 40 ? '{id}' : segment)
    .join('/');
}

export function redactUrl(protocol: string, host: string, path: string | undefined): string {
  return `${protocol}//${host}${redactPath(path)}`;
}

export interface AwsCall {
  service: string;
  operation?: string;
}

// AWS SDK v3 calls show up as plain HTTPS requests; name them after the service and operation instead.
// JSON-protocol services (DynamoDB, KMS, SSM, Secrets Manager) say the operation in X-Amz-Target.
export function describeAwsCall(host: string, target: string | undefined): AwsCall | undefined {
  if (!host.endsWith('.amazonaws.com')) return undefined;
  const labels = host.split('.');
  // DynamoDB uses account-based endpoints: <account id>.ddb.<region>.amazonaws.com
  const first = /^\d+$/.test(labels[0]) ? labels[1] : labels[0];
  const service = first === 'ddb' ? 'dynamodb' : first;
  const operation = target?.split('.').pop();
  return { service, operation };
}

const AWS_SERVICE_NAMES: Record<string, string> = {
  dynamodb: 'DynamoDB',
  kms: 'KMS',
  ssm: 'SSM',
  sts: 'STS',
  secretsmanager: 'SecretsManager',
};

export function awsServiceName(service: string): string {
  return AWS_SERVICE_NAMES[service] ?? service;
}

export function clientSpanName(method: string, host: string, path: string | undefined, target?: string): string {
  const aws = describeAwsCall(host, target);
  if (aws) return aws.operation ? `${awsServiceName(aws.service)}.${aws.operation}` : awsServiceName(aws.service);
  return `${method.toUpperCase()} ${host}${redactPath(path)}`;
}

export function headerValue(headers: unknown, name: string): string | undefined {
  if (!headers) return undefined;
  const wanted = name.toLowerCase();
  if (Array.isArray(headers)) {
    // undici v6 style: [key1, value1, key2, value2]
    for (let i = 0; i < headers.length - 1; i += 2) {
      if (String(headers[i]).toLowerCase() === wanted) return String(headers[i + 1]);
    }
    return undefined;
  }
  if (typeof headers === 'string') {
    const line = headers.split('\r\n').find(l => l.toLowerCase().startsWith(`${wanted}:`));
    return line?.slice(wanted.length + 1).trim();
  }
  for (const [key, value] of Object.entries(headers as Record<string, unknown>)) {
    if (key.toLowerCase() === wanted) return Array.isArray(value) ? String(value[0]) : String(value);
  }
  return undefined;
}
