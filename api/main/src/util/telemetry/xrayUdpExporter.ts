import * as dgram from 'dgram';
import { ExportResult, ExportResultCode } from '@opentelemetry/core';
import { ReadableSpan, SpanExporter } from '@opentelemetry/sdk-trace-base';
import { ProtobufTraceSerializer } from '@opentelemetry/otlp-transformer';

// Sends OTLP spans to the X-Ray daemon that Lambda runs next to every function (active tracing),
// so exporting is a local UDP packet instead of an HTTPS call on every request.
// This is the same wire format as AWS's own @aws/aws-distro-opentelemetry-exporter-xray-udp,
// which is pinned to OpenTelemetry 1.x and so can't be used with the 2.x SDK here.
const PROTOCOL_HEADER = '{"format":"json","version":1}\n';
const OTLP_TRACES_PREFIX = 'T1S';

export function daemonEndpoint(value = process.env.AWS_XRAY_DAEMON_ADDRESS): { host: string; port: number } {
  // AWS_XRAY_DAEMON_ADDRESS is "host:port", or "udp:host:port tcp:host:port"
  const udp = value?.split(' ').find(part => part.startsWith('udp:'))?.slice(4) ?? value;
  const [host, port] = (udp || '127.0.0.1:2000').split(':');
  return { host: host || '127.0.0.1', port: Number(port) || 2000 };
}

export function encodeSpans(spans: ReadableSpan[]): Buffer | undefined {
  const data = ProtobufTraceSerializer.serializeRequest(spans);
  if (!data) return undefined;
  return Buffer.from(`${PROTOCOL_HEADER}${OTLP_TRACES_PREFIX}${Buffer.from(data).toString('base64')}`, 'utf-8');
}

export class XrayUdpSpanExporter implements SpanExporter {
  private readonly socket = dgram.createSocket('udp4');
  private readonly endpoint = daemonEndpoint();

  constructor() {
    // never keep a Lambda (or a test run) alive just for this socket
    this.socket.unref();
  }

  export(spans: ReadableSpan[], resultCallback: (result: ExportResult) => void): void {
    let message: Buffer | undefined;
    try {
      message = encodeSpans(spans);
    } catch (error) {
      return resultCallback({ code: ExportResultCode.FAILED, error: error as Error });
    }
    if (!message) return resultCallback({ code: ExportResultCode.SUCCESS });

    this.socket.send(message, this.endpoint.port, this.endpoint.host, error =>
      resultCallback(error ? { code: ExportResultCode.FAILED, error } : { code: ExportResultCode.SUCCESS }),
    );
  }

  forceFlush(): Promise<void> {
    return Promise.resolve();
  }

  shutdown(): Promise<void> {
    return new Promise(resolve => this.socket.close(() => resolve()));
  }
}
