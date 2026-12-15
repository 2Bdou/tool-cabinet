import { describe, expect, it } from "vitest"
import { createToolRegistry } from "../../../src/mcp/tools"
import { createContext } from "./test-context"

const registry = createToolRegistry()
const context = createContext()

describe("tool_color_convert", () => {
  it("converts between HEX, RGB, and HSL with exact values", async () => {
    await expect(
      registry.call("tool_color_convert", { input: "#ff0000", from: "hex", to: "rgb" }, context),
    ).resolves.toEqual({ output: "rgb(255, 0, 0)" })
    await expect(
      registry.call(
        "tool_color_convert",
        { input: "rgb(255, 0, 0)", from: "rgb", to: "hsl" },
        context,
      ),
    ).resolves.toEqual({ output: "hsl(0 100% 50%)" })
    await expect(
      registry.call(
        "tool_color_convert",
        { input: "hsl(120 100% 25%)", from: "hsl", to: "hex" },
        context,
      ),
    ).resolves.toEqual({ output: "#008000" })
  })

  it("accepts shorthand HEX, comma HSL, negative hue, and clamped RGB", async () => {
    await expect(
      registry.call("tool_color_convert", { input: "#abc", from: "hex", to: "hex" }, context),
    ).resolves.toEqual({ output: "#aabbcc" })
    await expect(
      registry.call(
        "tool_color_convert",
        { input: "hsl(-240, 100%, 25%)", from: "hsl", to: "hex" },
        context,
      ),
    ).resolves.toEqual({ output: "#008000" })
    await expect(
      registry.call(
        "tool_color_convert",
        { input: "rgb(300, -1, 0)", from: "rgb", to: "rgb" },
        context,
      ),
    ).resolves.toEqual({ output: "rgb(255, 0, 0)" })
  })

  it("rejects malformed colors, invalid saturation, and wrong source types", async () => {
    await expect(
      registry.call("tool_color_convert", { input: "#xyzxyz", from: "hex", to: "rgb" }, context),
    ).rejects.toMatchObject({ code: -32602, message: "Invalid color" })
    await expect(
      registry.call(
        "tool_color_convert",
        { input: "hsl(0 101% 50%)", from: "hsl", to: "hex" },
        context,
      ),
    ).rejects.toMatchObject({ code: -32602, message: "Invalid color" })
    await expect(
      registry.call("tool_color_convert", { input: "#fff", from: "cmyk", to: "hex" }, context),
    ).rejects.toMatchObject({ code: -32602, message: "Invalid tool arguments" })
  })
})
