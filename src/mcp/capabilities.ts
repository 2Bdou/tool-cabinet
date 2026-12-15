import type { ToolRegistry } from "./registry"
import type { McpPromptsGetResult, McpResourcesReadResult } from "./types"

export const TOOLS_LIST_URI = "tool-cabinet://tools/list"

function jsonContents(uri: string, value: unknown): McpResourcesReadResult {
  return {
    contents: [{ uri, mimeType: "application/json", text: `${JSON.stringify(value, null, 2)}\n` }],
  }
}

function prompt(description: string, text: string): McpPromptsGetResult {
  return { description, messages: [{ role: "user", content: { type: "text", text } }] }
}

export function toolSchemaUri(toolName: string): string {
  return `tool-cabinet://tools/${toolName.replace(/^tool_/, "")}/schema`
}

export function registerCapabilities(registry: ToolRegistry): void {
  registry.registerResource({
    uri: TOOLS_LIST_URI,
    name: "Tool Cabinet tool metadata",
    description: "Complete MCP metadata for every registered tool operation.",
    mimeType: "application/json",
    handler: () => jsonContents(TOOLS_LIST_URI, { tools: registry.list() }),
  })

  for (const tool of registry.list()) {
    const uri = toolSchemaUri(tool.name)
    registry.registerResource({
      uri,
      name: `${tool.name} JSON Schema`,
      description: tool.description,
      mimeType: "application/json",
      handler: () =>
        jsonContents(uri, {
          name: tool.name,
          description: tool.description,
          inputSchema: tool.inputSchema,
          outputSchema: tool.outputSchema,
        }),
    })
  }

  registry.registerPrompt({
    name: "tool-cabinet:generate-password",
    title: "Generate a secure password",
    description: "Guide an agent through secure password generation and handling.",
    arguments: [
      {
        name: "length",
        description: "Desired length, from 16 to 64; defaults to 24.",
        required: false,
      },
      {
        name: "purpose",
        description: "Non-secret description of where the password will be used.",
        required: false,
      },
    ],
    handler: (args) => {
      const length = args.length ?? "24"
      const purpose = args.purpose ?? "the requested account"
      return prompt(
        "Secure password generation workflow",
        `Generate a password for ${purpose} with tool_password_generate. Use length ${length}, charset all, and excludeSimilar true unless the target site forbids symbols. Never request or expose an existing password. Return the generated secret only to the authorized user, do not log it, and recommend storing it in a password manager. Mention that local policy and length limits still apply.`,
      )
    },
  })

  registry.registerPrompt({
    name: "tool-cabinet:verify-hash",
    title: "Verify content integrity",
    description:
      "Guide an agent through hash verification without claiming authenticity from a hash alone.",
    arguments: [
      {
        name: "content",
        description: "Text to hash; never use this prompt for secrets.",
        required: true,
      },
      {
        name: "expected",
        description: "Expected hexadecimal digest obtained from a trusted channel.",
        required: true,
      },
      {
        name: "algorithm",
        description: "sha256 by default; sha1 and md5 are legacy-only.",
        required: false,
      },
    ],
    handler: (args) =>
      prompt(
        "Hash verification workflow",
        `Call tool_hash_compute for the supplied content using ${args.algorithm ?? "sha256"}. Compare the lowercase hexadecimal result with expected digest ${args.expected} using exact equality after trimming whitespace. Report mismatch without modifying either value. A matching digest detects corruption only when the expected digest came from an independently trusted channel; it does not prove publisher identity. Content to verify:\n${args.content ?? ""}`,
      ),
  })

  registry.registerPrompt({
    name: "tool-cabinet:debug-jwt",
    title: "Debug a JWT",
    description:
      "Guide an agent through JWT expiry and authorization analysis without trusting an unverified token.",
    arguments: [
      {
        name: "token",
        description: "JWT to inspect; confirm the user is authorized to share it.",
        required: true,
      },
    ],
    handler: (args) =>
      prompt(
        "JWT debugging workflow",
        `Call tool_jwt_decode on this token: ${args.token ?? ""}. Inspect alg, kid, iss, aud, sub, scope/scp, roles, iat, nbf, and exp. Report expiration using the valid field, distinguishing expired, not-yet-valid, missing exp, and malformed claims. Explain that tool_jwt_decode does not verify signatures: authorization decisions require issuer keys, algorithm allowlisting, audience, issuer, nbf, and signature validation. Redact the token and sensitive claims from logs.`,
      ),
  })
}
