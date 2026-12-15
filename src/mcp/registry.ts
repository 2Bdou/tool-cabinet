import { z } from "zod"
import { McpError } from "./errors"
import { isRecord } from "./types"
import type {
  McpJsonSchema,
  McpPrompt,
  McpPromptArgument,
  McpPromptsGetResult,
  McpResource,
  McpResourcesReadResult,
  McpTool,
  McpToolAnnotations,
  RequestContext,
} from "./types"

export type ToolDefinition<
  TInput = unknown,
  TOutput extends object = Record<string, unknown>,
> = {
  name: string
  title?: string
  description?: string
  inputSchema: z.ZodType<TInput>
  outputSchema: z.ZodType<TOutput>
  annotations?: McpToolAnnotations
  handler: (
    input: TInput,
    context: RequestContext,
  ) => TOutput | Promise<TOutput>
}

export type ResourceDefinition = {
  uri: string
  name: string
  title?: string
  description?: string
  mimeType?: string
  size?: number
  handler: (
    context: RequestContext,
  ) => McpResourcesReadResult | Promise<McpResourcesReadResult>
}

export type PromptDefinition = {
  name: string
  title?: string
  description?: string
  arguments?: McpPromptArgument[]
  handler: (
    args: Record<string, string>,
    context: RequestContext,
  ) => McpPromptsGetResult | Promise<McpPromptsGetResult>
}

type RegisteredTool = {
  metadata: McpTool
  invoke: (
    input: unknown,
    context: RequestContext,
  ) => Promise<Record<string, unknown>>
}

function jsonSchema(schema: z.ZodType, io: "input" | "output"): McpJsonSchema {
  const generated: unknown = z.toJSONSchema(schema, { io })
  if (!isRecord(generated)) throw new Error("Zod did not generate an object schema")
  return generated
}

export class ToolRegistry {
  private readonly tools = new Map<string, RegisteredTool>()
  private readonly resources = new Map<string, ResourceDefinition>()
  private readonly prompts = new Map<string, PromptDefinition>()

  register<TInput, TOutput extends object>(
    definition: ToolDefinition<TInput, TOutput>,
  ): void {
    if (this.tools.has(definition.name)) {
      throw new Error(`Tool already registered: ${definition.name}`)
    }

    const metadata: McpTool = {
      name: definition.name,
      ...(definition.title === undefined ? {} : { title: definition.title }),
      ...(definition.description === undefined
        ? {}
        : { description: definition.description }),
      inputSchema: jsonSchema(definition.inputSchema, "input"),
      outputSchema: jsonSchema(definition.outputSchema, "output"),
      ...(definition.annotations === undefined
        ? {}
        : { annotations: definition.annotations }),
    }

    this.tools.set(definition.name, {
      metadata,
      invoke: async (input, context) => {
        const parsedInput = await definition.inputSchema.safeParseAsync(input)
        if (!parsedInput.success) {
          throw McpError.invalidParams("Invalid tool arguments")
        }

        const output = await definition.handler(parsedInput.data, context)
        const parsedOutput = await definition.outputSchema.safeParseAsync(output)
        if (!parsedOutput.success || !isRecord(parsedOutput.data)) {
          throw McpError.internal("Tool output validation failed")
        }

        return parsedOutput.data
      },
    })
  }

  registerTool<TInput, TOutput extends object>(
    definition: ToolDefinition<TInput, TOutput>,
  ): void {
    this.register(definition)
  }

  list(): McpTool[] {
    return Array.from(this.tools.values(), (tool) => ({ ...tool.metadata }))
  }

  get(name: string): McpTool | undefined {
    const tool = this.tools.get(name)
    return tool ? { ...tool.metadata } : undefined
  }

  async call(
    name: string,
    input: unknown,
    context: RequestContext,
  ): Promise<Record<string, unknown>> {
    const tool = this.tools.get(name)
    if (!tool) throw McpError.invalidParams(`Unknown tool: ${name}`)
    return tool.invoke(input, context)
  }

  registerResource(definition: ResourceDefinition): void {
    if (this.resources.has(definition.uri)) {
      throw new Error(`Resource already registered: ${definition.uri}`)
    }
    this.resources.set(definition.uri, definition)
  }

  listResources(): McpResource[] {
    return Array.from(this.resources.values(), (resource) => ({
      uri: resource.uri,
      name: resource.name,
      ...(resource.title === undefined ? {} : { title: resource.title }),
      ...(resource.description === undefined
        ? {}
        : { description: resource.description }),
      ...(resource.mimeType === undefined ? {} : { mimeType: resource.mimeType }),
      ...(resource.size === undefined ? {} : { size: resource.size }),
    }))
  }

  getResource(uri: string): ResourceDefinition | undefined {
    return this.resources.get(uri)
  }

  async readResource(
    uri: string,
    context: RequestContext,
  ): Promise<McpResourcesReadResult> {
    const resource = this.resources.get(uri)
    if (!resource) throw McpError.invalidParams(`Unknown resource: ${uri}`)
    return resource.handler(context)
  }

  registerPrompt(definition: PromptDefinition): void {
    if (this.prompts.has(definition.name)) {
      throw new Error(`Prompt already registered: ${definition.name}`)
    }
    this.prompts.set(definition.name, definition)
  }

  listPrompts(): McpPrompt[] {
    return Array.from(this.prompts.values(), (prompt) => ({
      name: prompt.name,
      ...(prompt.title === undefined ? {} : { title: prompt.title }),
      ...(prompt.description === undefined
        ? {}
        : { description: prompt.description }),
      ...(prompt.arguments === undefined
        ? {}
        : { arguments: prompt.arguments.map((argument) => ({ ...argument })) }),
    }))
  }

  getPrompt(name: string): PromptDefinition | undefined {
    return this.prompts.get(name)
  }

  async getPromptResult(
    name: string,
    args: Record<string, string>,
    context: RequestContext,
  ): Promise<McpPromptsGetResult> {
    const prompt = this.prompts.get(name)
    if (!prompt) throw McpError.invalidParams(`Unknown prompt: ${name}`)

    for (const argument of prompt.arguments ?? []) {
      if (argument.required && args[argument.name] === undefined) {
        throw McpError.invalidParams(`Missing prompt argument: ${argument.name}`)
      }
    }

    return prompt.handler(args, context)
  }
}
