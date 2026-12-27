import * as dgram from 'dgram';
import { InMemorySpanExporter, ReadableSpan } from '@opentelemetry/sdk-trace-base';
import { SpanStatusCode, trace } from '@opentelemetry/api';
import { clientSpanName, headerValue, redactPath, redactUrl } from './redact';
import { daemonEndpoint, encodeSpans, XrayUdpSpanExporter } from './xrayUdpExporter';
import { annotate, hashUserId, markUser, recordError, USER_HASH_ATTRIBUTE } from './span';
import { resetTelemetryForTests, setupTelemetry, withTelemetry } from '.';
import type { Context } from 'aws-lambda';

describe('redact', () => {
  it('drops query strings and replaces ids in paths', () => {
    expect(redactPath('/v1/budgets/0b1c2d3e-aaaa-bbbb-cccc-123456789abc/accounts?last_knowledge=12')).toBe(
      '/v1/budgets/{id}/accounts',
    );
    expect(redactPath('/v1/accounts/51234567/activities?startTime=2026-01-01')).toBe('/v1/accounts/{id}/activities');
    expect(redactPath('/oauth/token?code=abc&client_secret=xyz')).toBe('/oauth/token');
    expect(redactPath('/v1/budgets/last-used/months/2026-12-01')).toBe('/v1/budgets/last-used/months/{id}');
    expect(redactPath(undefined)).toBe('/');
    expect(redactUrl('https:', 'api.ynab.com', '/v1/user?x=1')).toBe('https://api.ynab.com/v1/user');
  });

  it('names AWS SDK calls by service and operation', () => {
    expect(clientSpanName('POST', 'dynamodb.us-east-1.amazonaws.com', '/', 'DynamoDB_20120810.Query')).toBe('DynamoDB.Query');
    expect(clientSpanName('POST', '111122223333.ddb.us-east-1.amazonaws.com', '/', 'DynamoDB_20120810.Query')).toBe(
      'DynamoDB.Query',
    );
    expect(clientSpanName('POST', 'ssm.us-east-1.amazonaws.com', '/', 'AmazonSSM.GetParameter')).toBe('SSM.GetParameter');
    expect(clientSpanName('POST', 'sts.us-east-1.amazonaws.com', '/')).toBe('STS');
    expect(clientSpanName('get', 'api.ynab.com', '/v1/budgets/123456/accounts?x=1')).toBe('GET api.ynab.com/v1/budgets/{id}/accounts');
  });

  it('reads headers in every shape the http clients use', () => {
    expect(headerValue({ 'X-Amz-Target': 'A.B' }, 'x-amz-target')).toBe('A.B');
    expect(headerValue(['content-type', 'x', 'x-amz-target', 'A.C'], 'x-amz-target')).toBe('A.C');
    expect(headerValue('host: a\r\nx-amz-target: A.D\r\n', 'x-amz-target')).toBe('A.D');
    expect(headerValue(undefined, 'x-amz-target')).toBeUndefined();
  });
});

describe('X-Ray UDP exporter', () => {
  it('reads the daemon address Lambda sets', () => {
    expect(daemonEndpoint('169.254.79.129:2000')).toEqual({ host: '169.254.79.129', port: 2000 });
    expect(daemonEndpoint('tcp:127.0.0.1:2000 udp:127.0.0.2:2001')).toEqual({ host: '127.0.0.2', port: 2001 });
    expect(daemonEndpoint(undefined)).toEqual({ host: '127.0.0.1', port: 2000 });
  });

  it('sends OTLP spans in the daemon format', async () => {
    const server = dgram.createSocket('udp4');
    await new Promise<void>(resolve => server.bind(0, '127.0.0.1', () => resolve()));
    const received = new Promise<string>(resolve => server.once('message', message => resolve(message.toString())));

    process.env.AWS_XRAY_DAEMON_ADDRESS = `127.0.0.1:${server.address().port}`;
    const exporter = new XrayUdpSpanExporter();
    delete process.env.AWS_XRAY_DAEMON_ADDRESS;

    const memory = new InMemorySpanExporter();
    const provider = setupTelemetry({ force: true, exporter: memory, instrumentHttp: false });
    trace.getTracer('test').startSpan('a span').end();
    const spans = memory.getFinishedSpans();

    const result = await new Promise<number>(resolve => exporter.export(spans, r => resolve(r.code)));
    expect(result).toBe(0);
    const [header, body] = (await received).split('\n');
    expect(JSON.parse(header)).toEqual({ format: 'json', version: 1 });
    expect(body.startsWith('T1S')).toBe(true);
    expect(Buffer.from(body.slice(3), 'base64').toString('latin1')).toContain('a span');
    expect(encodeSpans(spans)).toBeDefined();

    await exporter.shutdown();
    server.close();
    await provider?.shutdown();
    resetTelemetryForTests();
  });
});

describe('withTelemetry', () => {
  let memory: InMemorySpanExporter;
  const lambdaContext = {
    awsRequestId: 'request-1',
    xRayTraceId: 'Root=1-6768f1aa-0123456789abcdef01234567;Parent=53995c3f42cd8ad8;Sampled=1',
  } as unknown as Context;

  beforeEach(() => {
    memory = new InMemorySpanExporter();
    setupTelemetry({ force: true, exporter: memory, instrumentHttp: false });
  });
  afterEach(() => resetTelemetryForTests());

  const event = { httpMethod: 'POST', resource: '/auth/verify/{sessionToken}', path: '/auth/verify/secret-token' };

  it('records each invocation under Lambda\'s trace, with the route template and not the real path', async () => {
    const handler = withTelemetry('verifyToken', async () => ({ statusCode: 200, body: '{}' }));
    await handler(event, lambdaContext);
    await handler(event, lambdaContext);

    const [first, second] = memory.getFinishedSpans() as ReadableSpan[];
    expect(first.name).toBe('POST /auth/verify/{sessionToken}');
    expect(first.spanContext().traceId).toBe('6768f1aa0123456789abcdef01234567');
    expect(first.parentSpanContext?.spanId).toBe('53995c3f42cd8ad8');
    expect(first.attributes['faas.coldstart']).toBe(true);
    expect(second.attributes['faas.coldstart']).toBe(false);
    expect(first.attributes['http.response.status_code']).toBe(200);
    expect(JSON.stringify(first.attributes)).not.toContain('secret-token');
  });

  it('marks server errors and thrown errors', async () => {
    await withTelemetry('a', async () => ({ statusCode: 502, body: '' }))(event, lambdaContext);
    await expect(
      withTelemetry('b', async () => {
        throw new TypeError('boom');
      })(event, lambdaContext),
    ).rejects.toThrow('boom');

    const [serverError, thrown] = memory.getFinishedSpans();
    expect(serverError.status.code).toBe(SpanStatusCode.ERROR);
    expect(thrown.status.code).toBe(SpanStatusCode.ERROR);
    expect(thrown.attributes['error.type']).toBe('TypeError');
  });

  it('puts safe details and a hashed user on the span, never the id itself', async () => {
    const userId = '12345678-aaaa-bbbb-cccc-1234567890ab';
    await withTelemetry('ask', async () => {
      markUser(userId);
      annotate({ steps: 2, inputTokens: 1800, model: 'claude-sonnet-5-6', budgetId: 'plan-1', sessionToken: 'secret', amount: 12 });
      return { statusCode: 200, body: '' };
    })(event, lambdaContext);

    const [span] = memory.getFinishedSpans();
    expect(span.attributes[USER_HASH_ATTRIBUTE]).toBe(hashUserId(userId));
    expect(span.attributes[USER_HASH_ATTRIBUTE]).toMatch(/^[0-9a-f]{16}$/);
    expect(span.attributes['app.steps']).toBe(2);
    expect(span.attributes['app.inputTokens']).toBe(1800);
    expect(span.attributes['app.model']).toBe('claude-sonnet-5-6');
    const all = JSON.stringify(span.attributes);
    expect(all).not.toContain(userId);
    expect(all).not.toContain('plan-1');
    expect(all).not.toContain('secret');
    expect(span.attributes['app.amount']).toBeUndefined();
  });

  it('records errors on the span and as one short log line', async () => {
    const log = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    await withTelemetry('a', async () => {
      recordError('upstream-error', { status: 502, path: '/v1/budgets/9f8c1a2e-1111-2222-3333-444455556666' });
      return { statusCode: 502, body: '' };
    })(event, lambdaContext);
    const [span] = memory.getFinishedSpans();
    expect(span.attributes['app.error']).toBe('upstream-error');
    expect(span.attributes['app.path']).toBe('/v1/budgets/{id}');
    expect(log).toHaveBeenCalledWith('{"event":"upstream-error","status":502,"path":"/v1/budgets/{id}"}');
    log.mockRestore();
  });

  it('hashes user ids one way, the same way every time', () => {
    const hash = hashUserId('12345678-aaaa-bbbb-cccc-1234567890ab');
    expect(hash).toBe(hashUserId('12345678-aaaa-bbbb-cccc-1234567890ab'));
    expect(hash).not.toContain('12345678');
  });

  it("does nothing outside a traced request", () => {
    expect(() => {
      annotate({ steps: 1 });
      markUser('someone');
    }).not.toThrow();
  });

  it('records nothing when Lambda didn\'t sample the request', async () => {
    const unsampled = { ...lambdaContext, xRayTraceId: 'Root=1-6768f1aa-0123456789abcdef01234567;Parent=53995c3f42cd8ad8;Sampled=0' };
    await withTelemetry('a', async () => ({ statusCode: 200, body: '' }))(event, unsampled as unknown as Context);
    expect(memory.getFinishedSpans()).toHaveLength(0);
  });
});
