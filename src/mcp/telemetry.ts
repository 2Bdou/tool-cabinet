export type TelemetryAttributes = Record<string, string | number | boolean>

export const TelemetrySpanStatus = { OK: 1, ERROR: 2 } as const

export type TelemetrySpan = {
  setStatus(status: { code: number; message?: string }): void
  recordException(error: Error): void
  end(): void
}

/** Structural subset of @opentelemetry/api Tracer, supplied by the hosting application. */
export type OpenTelemetryTracer = {
  startActiveSpan<T>(
    name: string,
    options: { attributes: TelemetryAttributes },
    callback: (span: TelemetrySpan) => Promise<T>,
  ): Promise<T>
}

export interface McpTelemetry {
  trace<T>(name: string, attributes: TelemetryAttributes, operation: () => Promise<T>): Promise<T>
}

/** No-op unless an OpenTelemetry-compatible tracer is explicitly injected. */
export class OpenTelemetryTelemetry implements McpTelemetry {
  private readonly tracer?: OpenTelemetryTracer

  constructor(tracer?: OpenTelemetryTracer) {
    this.tracer = tracer
  }

  trace<T>(name: string, attributes: TelemetryAttributes, operation: () => Promise<T>): Promise<T> {
    if (!this.tracer) return operation()
    return this.tracer.startActiveSpan(name, { attributes }, async (span) => {
      try {
        const result = await operation()
        span.setStatus({ code: TelemetrySpanStatus.OK })
        return result
      } catch (error) {
        if (error instanceof Error) span.recordException(error)
        span.setStatus({ code: TelemetrySpanStatus.ERROR, message: "MCP request failed" })
        throw error
      } finally {
        span.end()
      }
    })
  }
}
