import { describe, expect, it } from "vitest"
import { PROMETHEUS_CONTENT_TYPE, PrometheusMetrics } from "../../src/mcp/metrics"

describe("PrometheusMetrics", () => {
  it("records calls, durations, errors, and rate-limit rejections", () => {
    const metrics = new PrometheusMetrics()
    metrics.recordToolCall("tool_b", 10, true)
    metrics.recordToolCall("tool_a", 150, false)
    metrics.recordToolCall("tool_a", Number.NaN, false)
    metrics.recordError(-32602, "tools/call")
    metrics.recordRateLimited()

    expect(
      metrics.counterValue("mcp_tools_calls_total", { tool: "tool_b", status: "success" }),
    ).toBe(1)
    expect(metrics.counterValue("mcp_tools_calls_total", { tool: "tool_a", status: "error" })).toBe(
      2,
    )
    expect(metrics.counterValue("mcp_errors_total", { method: "tools/call", code: -32602 })).toBe(1)
    expect(metrics.counterValue("mcp_rate_limited_total")).toBe(1)
    expect(metrics.counterValue("missing")).toBe(0)
    expect(metrics.durationSnapshot("tool_a").count).toBe(2)
    expect(metrics.durationSnapshot("tool_a").buckets.get(200)).toBe(1)
    expect(metrics.durationSnapshot("unknown").count).toBe(0)

    const rendered = metrics.render()
    expect(rendered).toContain("# TYPE mcp_tools_duration_ms histogram")
    expect(rendered).toContain('mcp_tools_duration_ms_bucket{le="+Inf",tool="tool_a"} 2')
    expect(rendered).toContain('mcp_errors_total{code="-32602",method="tools/call"} 1')
    expect(rendered).toContain('mcp_tools_duration_ms_sum{tool="tool_a"} 150')
    expect(PROMETHEUS_CONTENT_TYPE).toContain("version=0.0.4")
  })

  it("escapes label values, rejects invalid increments, and resets all series", () => {
    const metrics = new PrometheusMetrics()
    metrics.increment("custom_total", { value: 'a"b\\c\nd' })
    expect(metrics.render()).toContain('value="a\\"b\\\\c\\nd"')
    metrics.increment("custom_total", { value: 'a"b\\c\nd' }, 2)
    expect(metrics.counterValue("custom_total", { value: 'a"b\\c\nd' })).toBe(3)
    expect(() => metrics.increment("bad", {}, -1)).toThrow("nonnegative")
    expect(() => metrics.increment("bad", {}, Infinity)).toThrow("nonnegative")
    metrics.reset()
    expect(metrics.counterValue("custom_total", { value: 'a"b\\c\nd' })).toBe(0)
    expect(metrics.durationSnapshot("tool_a").count).toBe(0)
    expect(metrics.render()).not.toContain("custom_total{")
  })
})
