import { context, propagation, ROOT_CONTEXT, SpanKind, SpanStatusCode, trace, Span } from '@opentelemetry/api';
import { registerInstrumentations } from '@opentelemetry/instrumentation';
import { HttpInstrumentation } from '@opentelemetry/instrumentation-http';
import { UndiciInstrumentation } from '@opentelemetry/instrumentation-undici';
import { AWSXRayIdGenerator } from '@opentelemetry/id-generator-aws-xray';
import { AWSXRayPropagator, AWSXRAY_TRACE_ID_HEADER } from '@opentelemetry/propagator-aws-xray';
import { resourceFromAttributes } from '@opentelemetry/resources';
import {
  AlwaysOnSampler,
  NodeTracerProvider,
  ParentBasedSampler,
  SimpleSpanProcessor,
  SpanExporter,
} from '@opentelemetry/sdk-trace-node';
import type { ClientRequest, RequestOptions } from 'http';
import type { APIGatewayProxyEvent, Context } from 'aws-lambda';
import { XrayUdpSpanExporter } from './xrayUdpExporter';
import { clientSpanName, describeAwsCall, awsServiceName, headerValue, redactPath, redactUrl } from './redact';

// OpenTelemetry tracing for every Lambda in the app. esbuild wraps each function's handler with
// withTelemetry (see esbuild.js), so functions don't import this themselves.
//
// - Lambda's own active tracing starts the trace; each invocation becomes a span under it.
// - Outgoing HTTP calls (YNAB, Questrade, Bank of Canada, and the AWS SDK's DynamoDB, KMS
//   and SSM calls) become child spans through the http and undici instrumentations.
// - Spans go to the local X-Ray daemon over UDP when each one ends.
// - Nothing from request or response bodies is recorded, URLs lose their query strings and ids,
//   and no trace headers are sent to YNAB, Questrade or the Bank of Canada.

const TRACER_NAME = 'wealth-for-ynab';
const xrayPropagator = new AWSXRayPropagator();

let provider: NodeTracerProvider | undefined;
let coldStart = true;

export interface TelemetryOptions {
  exporter?: SpanExporter;
  // set up even outside Lambda (tests)
  force?: boolean;
  instrumentHttp?: boolean;
}

function enabledByEnvironment() {
  return Boolean(process.env.AWS_LAMBDA_FUNCTION_NAME) && process.env.OTEL_SDK_DISABLED !== 'true';
}

function isLambdaInternal(host: string | undefined) {
  const runtimeApi = process.env.AWS_LAMBDA_RUNTIME_API;
  return !host || host.startsWith('169.254.') || (runtimeApi !== undefined && runtimeApi.startsWith(host));
}

function httpInstrumentation() {
  return new HttpInstrumentation({
    // only calls made while handling a request; never the runtime's own polling
    requireParentforOutgoingSpans: true,
    ignoreIncomingRequestHook: () => true,
    ignoreOutgoingRequestHook: (options: RequestOptions) => isLambdaInternal(options.hostname ?? options.host ?? undefined),
    startOutgoingSpanHook: (options: RequestOptions) => {
      const host = options.hostname ?? options.host ?? '';
      const attributes: Record<string, string> = {
        'url.full': redactUrl(options.protocol ?? 'https:', host, options.path ?? '/'),
      };
      const aws = describeAwsCall(host, headerValue(options.headers, 'x-amz-target'));
      if (aws) {
        attributes['rpc.system'] = 'aws-api';
        attributes['rpc.service'] = awsServiceName(aws.service);
        if (aws.operation) attributes['rpc.method'] = aws.operation;
      }
      return attributes;
    },
    requestHook: (span: Span, request) => {
      const outgoing = request as ClientRequest;
      if (typeof outgoing.getHeader !== 'function') return;
      span.updateName(
        clientSpanName(outgoing.method, outgoing.host, outgoing.path, headerValue(outgoing.getHeaders(), 'x-amz-target')),
      );
    },
  });
}

function undiciInstrumentation() {
  return new UndiciInstrumentation({
    requireParentforSpans: true,
    startSpanHook: request => {
      const url = new URL(request.origin);
      return {
        'url.full': redactUrl(url.protocol, url.host, request.path),
        'url.path': redactPath(request.path),
        'url.query': '',
      };
    },
    requestHook: (span, request) => {
      const url = new URL(request.origin);
      span.updateName(clientSpanName(request.method, url.host, request.path));
    },
  });
}

export function setupTelemetry(options: TelemetryOptions = {}): NodeTracerProvider | undefined {
  if (provider) return provider;
  if (!options.force && !enabledByEnvironment()) return undefined;

  provider = new NodeTracerProvider({
    resource: resourceFromAttributes({
      'service.name': `wealth-for-ynab-${process.env.Environment ?? 'dev'}`,
      'cloud.provider': 'aws',
      'cloud.platform': 'aws_lambda',
      'cloud.region': process.env.AWS_REGION,
      'faas.name': process.env.AWS_LAMBDA_FUNCTION_NAME,
      'faas.version': process.env.AWS_LAMBDA_FUNCTION_VERSION,
      'faas.max_memory': Number(process.env.AWS_LAMBDA_FUNCTION_MEMORY_SIZE ?? 0) * 1024 * 1024 || undefined,
    }),
    idGenerator: new AWSXRayIdGenerator(),
    // Lambda decides which requests are sampled; follow its decision
    sampler: new ParentBasedSampler({ root: new AlwaysOnSampler() }),
    spanProcessors: [new SimpleSpanProcessor(options.exporter ?? new XrayUdpSpanExporter())],
  });
  // no global propagator: trace headers stay inside AWS and are never added to calls to other companies
  provider.register({ propagator: null });

  if (options.instrumentHttp !== false) {
    registerInstrumentations({ tracerProvider: provider, instrumentations: [httpInstrumentation(), undiciInstrumentation()] });
  }
  return provider;
}

export function resetTelemetryForTests() {
  provider = undefined;
  coldStart = true;
  trace.disable();
  context.disable();
  propagation.disable();
}

function parentContext(lambdaContext: Context | undefined) {
  // Lambda's active tracing hands each invocation its trace header
  const header = (lambdaContext as Context & { xRayTraceId?: string })?.xRayTraceId ?? process.env._X_AMZN_TRACE_ID;
  if (!header) return ROOT_CONTEXT;
  return xrayPropagator.extract(ROOT_CONTEXT, { [AWSXRAY_TRACE_ID_HEADER]: header }, {
    get: (carrier, key) => carrier[key],
    keys: carrier => Object.keys(carrier),
  });
}

type Handler<E, R> = (event: E, context: Context, callback?: unknown) => Promise<R> | R | void;

export function withTelemetry<E, R>(functionName: string, handler: Handler<E, R>) {
  return async (event: E, lambdaContext: Context): Promise<R> => {
    const isColdStart = coldStart;
    coldStart = false;
    if (!provider) return (await handler(event, lambdaContext)) as R;

    const apiEvent = event as unknown as Partial<APIGatewayProxyEvent>;
    const isApi = typeof apiEvent?.httpMethod === 'string' && typeof apiEvent?.resource === 'string';
    // the route template (/ynab/budgets/{budgetId}/income), never the real path, which holds the plan's id
    const name = isApi ? `${apiEvent.httpMethod} ${apiEvent.resource}` : functionName;

    const tracer = provider.getTracer(TRACER_NAME);
    return tracer.startActiveSpan(
      name,
      {
        kind: SpanKind.SERVER,
        attributes: {
          'faas.coldstart': isColdStart,
          'faas.trigger': isApi ? 'http' : 'other',
          'faas.invocation_id': lambdaContext?.awsRequestId,
          'app.function': functionName,
          ...(isApi ? { 'http.request.method': apiEvent.httpMethod, 'http.route': apiEvent.resource } : {}),
        },
      },
      parentContext(lambdaContext),
      async span => {
        try {
          const result = (await handler(event, lambdaContext)) as R;
          const statusCode = (result as unknown as { statusCode?: number })?.statusCode;
          if (typeof statusCode === 'number') {
            span.setAttribute('http.response.status_code', statusCode);
            if (statusCode >= 500) span.setStatus({ code: SpanStatusCode.ERROR });
          }
          return result;
        } catch (error) {
          span.setStatus({ code: SpanStatusCode.ERROR });
          span.setAttribute('error.type', (error as Error)?.name ?? 'Error');
          throw error;
        } finally {
          span.end();
          // the export is a local UDP send; wait for it so Lambda doesn't freeze with it in flight
          await provider?.forceFlush();
        }
      },
    );
  };
}

setupTelemetry();
