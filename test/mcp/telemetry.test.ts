import { describe, expect, it, vi } from "vitest"
import { OpenTelemetryTelemetry, TelemetrySpanStatus } from "../../src/mcp/telemetry"
import type {
  OpenTelemetryTracer,
  TelemetryAttributes,
  TelemetrySpan,
} from "../../src/mcp/telemetry"

function tracerWithSpan() {
  const span: TelemetrySpan = {
    setStatus: vi.fn<TelemetrySpan["setStatus"]>(),
    recordException: vi.fn<TelemetrySpan["recordException"]>(),
    end: vi.fn<TelemetrySpan["end"]>(),
  }
  const tracer = {
    startActiveSpan: vi.fn(
      (
        name: string,
        options: { attributes: TelemetryAttributes },
        callback: (span: TelemetrySpan) => Promise<unknown>,
      ) => callback(span),
    ),
  }
  return {
    span,
    tracer: tracer as unknown as OpenTelemetryTracer,
    startActiveSpan: tracer.startActiveSpan,
  }
}

describe("OpenTelemetryTelemetry", () => {
  it("is a no-op when the host does not inject a tracer", async () => {
    const operation = vi.fn<() => Promise<string>>().mockResolvedValue("pong")
    await expect(new OpenTelemetryTelemetry().trace("mcp.ping", {}, operation)).resolves.toBe(
      "pong",
    )
    expect(operation).toHaveBeenCalledOnce()
  })

  it("traces successful operations with method attributes and closes spans", async () => {
    const { span, tracer, startActiveSpan } = tracerWithSpan()
    const telemetry = new OpenTelemetryTelemetry(tracer)
    await expect(
      telemetry.trace("mcp.ping", { "mcp.method": "ping" }, async () => "pong"),
    ).resolves.toBe("pong")
    expect(startActiveSpan).toHaveBeenCalledWith(
      "mcp.ping",
      { attributes: { "mcp.method": "ping" } },
      expect.any(Function),
    )
    expect(span.setStatus).toHaveBeenCalledWith({ code: TelemetrySpanStatus.OK })
    expect(span.end).toHaveBeenCalledOnce()
  })

  it("records exceptions, sets error status, and closes failed spans", async () => {
    const { span, tracer } = tracerWithSpan()
    const telemetry = new OpenTelemetryTelemetry(tracer)
    const failure = new Error("boom")
    await expect(
      telemetry.trace("mcp.fail", {}, async () => {
        throw failure
      }),
    ).rejects.toBe(failure)
    expect(span.recordException).toHaveBeenCalledWith(failure)
    expect(span.setStatus).toHaveBeenCalledWith({
      code: TelemetrySpanStatus.ERROR,
      message: "MCP request failed",
    })
    expect(span.end).toHaveBeenCalledOnce()
  })

  it("sets error status without recording non-Error throws", async () => {
    const { span, tracer } = tracerWithSpan()
    await expect(
      new OpenTelemetryTelemetry(tracer).trace("mcp.fail", {}, async () => {
        throw "bad"
      }),
    ).rejects.toBe("bad")
    expect(span.recordException).not.toHaveBeenCalled()
    expect(span.end).toHaveBeenCalledOnce()
  })
})
