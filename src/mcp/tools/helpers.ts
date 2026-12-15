import { McpError } from "../errors"
import type { McpToolAnnotations } from "../types"

export const pureAnnotations = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
} satisfies McpToolAnnotations

export const randomAnnotations = {
  ...pureAnnotations,
  idempotentHint: false,
} satisfies McpToolAnnotations

export function invalidInput(error: unknown, message: string): never {
  if (error instanceof McpError) throw error
  throw McpError.invalidParams(message)
}
