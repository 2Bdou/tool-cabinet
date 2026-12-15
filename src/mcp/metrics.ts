export type MetricLabels = Record<string, string | number>

export interface McpMetrics {
  recordToolCall(tool: string, durationMs: number, success: boolean): void
  recordError(code: number, method: string): void
  recordRateLimited(): void
}

export type DurationSnapshot = {
  count: number
  sum: number
  buckets: ReadonlyMap<number, number>
}

const DURATION_BUCKETS = [5, 10, 25, 50, 100, 200, 500, 1_000, 2_500, 5_000] as const

function labelKey(labels: MetricLabels): string {
  return JSON.stringify(Object.entries(labels).sort(([left], [right]) => left.localeCompare(right)))
}

function escapeLabel(value: string | number): string {
  return String(value).replaceAll("\\", "\\\\").replaceAll("\n", "\\n").replaceAll('"', '\\"')
}

function formatLabels(labels: MetricLabels): string {
  const entries = Object.entries(labels).sort(([left], [right]) => left.localeCompare(right))
  if (entries.length === 0) return ""
  return `{${entries.map(([name, value]) => `${name}="${escapeLabel(value)}"`).join(",")}}`
}

function counterLine(name: string, labels: MetricLabels, value: number): string {
  return `${name}${formatLabels(labels)} ${value}`
}

/** In-memory Prometheus registry. Workers should scrape the same isolate for best-effort metrics. */
export class PrometheusMetrics implements McpMetrics {
  private readonly counters = new Map<
    string,
    Map<string, { labels: MetricLabels; value: number }>
  >()
  private readonly durations = new Map<string, { sum: number; count: number; buckets: number[] }>()

  recordToolCall(tool: string, durationMs: number, success: boolean): void {
    this.increment("mcp_tools_calls_total", { tool, status: success ? "success" : "error" })
    this.observeDuration(tool, durationMs)
  }

  recordError(code: number, method: string): void {
    this.increment("mcp_errors_total", { code, method })
  }

  recordRateLimited(): void {
    this.increment("mcp_rate_limited_total", {})
  }

  increment(name: string, labels: MetricLabels, amount = 1): void {
    if (!Number.isFinite(amount) || amount < 0)
      throw new Error("Metric increment must be nonnegative")
    const series =
      this.counters.get(name) ?? new Map<string, { labels: MetricLabels; value: number }>()
    const key = labelKey(labels)
    const current = series.get(key)
    if (current) current.value += amount
    else series.set(key, { labels: { ...labels }, value: amount })
    this.counters.set(name, series)
  }

  private observeDuration(tool: string, durationMs: number): void {
    const value = Number.isFinite(durationMs) && durationMs >= 0 ? durationMs : 0
    const current = this.durations.get(tool) ?? {
      sum: 0,
      count: 0,
      buckets: DURATION_BUCKETS.map(() => 0),
    }
    current.sum += value
    current.count += 1
    DURATION_BUCKETS.forEach((bucket, index) => {
      if (value <= bucket && current.buckets[index] !== undefined) current.buckets[index] += 1
    })
    this.durations.set(tool, current)
  }

  counterValue(name: string, labels: MetricLabels = {}): number {
    return this.counters.get(name)?.get(labelKey(labels))?.value ?? 0
  }

  durationSnapshot(tool: string): DurationSnapshot {
    const current = this.durations.get(tool)
    if (!current) return { count: 0, sum: 0, buckets: new Map() }
    return {
      count: current.count,
      sum: current.sum,
      buckets: new Map(
        DURATION_BUCKETS.map((bucket, index) => [bucket, current.buckets[index] ?? 0]),
      ),
    }
  }

  reset(): void {
    this.counters.clear()
    this.durations.clear()
  }

  render(): string {
    const lines = [
      "# HELP mcp_tools_calls_total Total MCP tool calls.",
      "# TYPE mcp_tools_calls_total counter",
      ...this.renderCounter("mcp_tools_calls_total"),
      "# HELP mcp_errors_total Total JSON-RPC errors returned by the MCP server.",
      "# TYPE mcp_errors_total counter",
      ...this.renderCounter("mcp_errors_total"),
      "# HELP mcp_rate_limited_total Total requests rejected by rate limiting.",
      "# TYPE mcp_rate_limited_total counter",
      ...this.renderCounter("mcp_rate_limited_total"),
      "# HELP mcp_tools_duration_ms MCP tool execution duration in milliseconds.",
      "# TYPE mcp_tools_duration_ms histogram",
    ]

    for (const [tool, snapshot] of [...this.durations.entries()].sort(([left], [right]) =>
      left.localeCompare(right),
    )) {
      DURATION_BUCKETS.forEach((bucket, index) => {
        lines.push(
          counterLine(
            "mcp_tools_duration_ms_bucket",
            { le: String(bucket), tool },
            snapshot.buckets[index] ?? 0,
          ),
        )
      })
      lines.push(counterLine("mcp_tools_duration_ms_bucket", { le: "+Inf", tool }, snapshot.count))
      lines.push(counterLine("mcp_tools_duration_ms_sum", { tool }, snapshot.sum))
      lines.push(counterLine("mcp_tools_duration_ms_count", { tool }, snapshot.count))
    }

    return `${lines.join("\n")}\n`
  }

  private renderCounter(name: string): string[] {
    const series = this.counters.get(name)
    if (!series) return []
    return [...series.values()]
      .sort((left, right) => labelKey(left.labels).localeCompare(labelKey(right.labels)))
      .map(({ labels, value }) => counterLine(name, labels, value))
  }
}

export const PROMETHEUS_CONTENT_TYPE = "text/plain; version=0.0.4; charset=utf-8"
