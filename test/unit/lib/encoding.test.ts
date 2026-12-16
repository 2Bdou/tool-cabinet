import { describe, expect, it } from "vitest"
import { fromBase64, toBase64 } from "../../../src/lib/base64"
import { convertCase, toCamel, toPascal, toTitle, words } from "../../../src/lib/case"
import { countText, countWords } from "../../../src/lib/counter"
import { decodeHtml, encodeHtml } from "../../../src/lib/html"
import { buildPasswordCharset, randomChars } from "../../../src/lib/password"
import { decodeUrl, encodeUrl, parseQuery } from "../../../src/lib/url"
import { formatUuid, makeUuid } from "../../../src/lib/uuid"

describe("encoding libraries", () => {
  it("round-trips Base64 whitespace and URL-safe values", () => {
    expect(toBase64("", false)).toBe("")
    expect(fromBase64("")).toBe("")
    expect(fromBase64(" aGVs bG8= ")).toBe("hello")
    expect(toBase64("hello?", true)).toBe("aGVsbG8_")
  })

  it("parses full and relative URL query strings and handles invalid input", () => {
    expect(parseQuery("https://example.com?a=1&b=hello+world")).toBe("a = 1\nb = hello world")
    expect(parseQuery("/path?x=a%20b")).toBe("x = a b")
    expect(parseQuery("https://example.com")).toBe("")
    expect(parseQuery("http://[bad")).toBe("")
    expect(encodeUrl("a/b", false)).toBe("a/b")
    expect(decodeUrl("a%2Fb", false)).toBe("a%2Fb")
    expect(encodeUrl("a/b", true)).toBe("a%2Fb")
    expect(decodeUrl("a+b", true)).toBe("a b")
  })

  it("encodes and decodes HTML without recursive entity expansion", () => {
    expect(encodeHtml("<&>\"'")).toBe("&lt;&amp;&gt;&quot;&#39;")
    expect(decodeHtml("&amp;lt;&apos;")).toBe("&lt;'")
  })
})

describe("text libraries", () => {
  it("converts naming styles and handles acronym/separator boundaries", () => {
    expect(words(" helloWorld.foo-bar ")).toEqual(["hello", "world", "foo", "bar"])
    expect(toTitle("hello WORLD")).toBe("Hello World")
    expect(toCamel("hello world")).toBe("helloWorld")
    expect(toPascal("hello world")).toBe("HelloWorld")
    expect(convertCase("hello world", "upper")).toBe("HELLO WORLD")
    expect(convertCase("HELLO", "lower")).toBe("hello")
    expect(convertCase("hello world", "title")).toBe("Hello World")
    expect(convertCase("hello world", "camel")).toBe("helloWorld")
    expect(convertCase("hello world", "snake")).toBe("hello_world")
    expect(convertCase("hello world", "kebab")).toBe("hello-world")
    expect(convertCase("hello world", "pascal")).toBe("HelloWorld")
  })

  it("counts apostrophes, hyphens, CJK, Unicode code points, and reading time", () => {
    expect(countWords("don't re-enter 你好")).toBe(4)
    expect(countText("")).toMatchObject({ charsNoSpace: 0, readMin: 1, readTimeSec: 0 })
    expect(countText("a b\n")).toMatchObject({
      chars: 4,
      charsNoSpace: 2,
      lines: 2,
      words: 2,
      readMin: 1,
    })
  })

  it("builds each password charset and handles an empty random charset", () => {
    expect(buildPasswordCharset("alphanum", false)).toMatch(/^[A-Za-z0-9]+$/)
    expect(buildPasswordCharset("symbols", false)).toContain("!")
    expect(buildPasswordCharset("all", true)).not.toMatch(/[O0oIl1]/)
    expect(randomChars("", 10)).toBe("")
    expect(randomChars("a", 4)).toBe("aaaa")
  })

  it("generates and formats UUIDs", () => {
    expect(makeUuid()).toMatch(/^[0-9a-f-]{36}$/)
    expect(formatUuid("aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", true, true)).toBe(
      "AAAAAAAA-AAAA-4AAA-8AAA-AAAAAAAAAAAA",
    )
    const input = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
    expect(formatUuid(input, false, false)).toBe("aaaaaaaaaaaa4aaa8aaaaaaaaaaaaaaa")
    expect(formatUuid(input, false, false)).toBe(input.replaceAll("-", ""))
  })
})
