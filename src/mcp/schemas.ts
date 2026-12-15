import { z } from "zod"

export const MAX_TEXT_BYTES = 1024 * 1024
export const MAX_IMAGE_DATA_URL_LENGTH = 4 * 1024 * 1024

const text = z.string().max(MAX_TEXT_BYTES)
const outputText = z.object({ output: z.string() }).strict()
const base64Input = z
  .object({
    input: text,
    urlSafe: z.boolean().optional().default(false),
  })
  .strict()

export const uuidGenerateInputSchema = z
  .object({
    count: z.number().int().min(1).max(100).optional().default(1),
    uppercase: z.boolean().optional().default(false),
    noHyphens: z.boolean().optional().default(false),
  })
  .strict()
export const uuidGenerateOutputSchema = z
  .object({ uuids: z.array(z.string()).min(1).max(100) })
  .strict()

export const base64EncodeInputSchema = base64Input
export const base64DecodeInputSchema = base64Input
export const base64OutputSchema = outputText

export const qrcodeGenerateInputSchema = z
  .object({
    text: text.min(1).max(4096),
    size: z.number().int().min(64).max(1024).optional().default(320),
    margin: z.number().int().min(0).max(16).optional().default(2),
  })
  .strict()
export const qrcodeGenerateOutputSchema = z
  .object({ pngBase64: z.string().min(1), svg: z.string().min(1) })
  .strict()

export const hashAlgorithmSchema = z.enum(["md5", "sha1", "sha256", "sha384", "sha512"])
export const hashComputeInputSchema = z
  .object({ input: text, algorithm: hashAlgorithmSchema })
  .strict()
export const hashComputeOutputSchema = z.object({ hash: z.string() }).strict()

export const timestampConvertInputSchema = z
  .object({
    input: z.union([z.number().finite(), z.string().min(1).max(256)]),
    from: z.enum(["seconds", "millis", "iso"]).optional(),
    to: z.enum(["seconds", "millis", "iso", "local", "relative"]).optional().default("iso"),
  })
  .strict()
export const timestampConvertOutputSchema = z.object({ result: z.string() }).strict()

export const jsonFormatInputSchema = z
  .object({
    input: text,
    action: z.enum(["prettify", "minify", "validate"]),
  })
  .strict()
export const jsonFormatOutputSchema = z
  .object({
    output: z.string(),
    valid: z.boolean(),
    error: z.string().optional(),
  })
  .strict()

export const urlInputSchema = z
  .object({
    input: text,
    component: z.boolean().optional().default(true),
  })
  .strict()
export const urlOutputSchema = outputText

export const passwordGenerateInputSchema = z
  .object({
    length: z.number().int().min(4).max(64).optional().default(16),
    charset: z.enum(["alphanum", "symbols", "all"]).optional().default("all"),
    excludeSimilar: z.boolean().optional().default(false),
  })
  .strict()
export const passwordGenerateOutputSchema = z
  .object({ password: z.string().min(4).max(64) })
  .strict()

export const counterCountInputSchema = z.object({ text }).strict()
export const counterCountOutputSchema = z
  .object({
    chars: z.number().int().nonnegative(),
    words: z.number().int().nonnegative(),
    lines: z.number().int().nonnegative(),
    bytes: z.number().int().nonnegative(),
    readTimeSec: z.number().int().nonnegative(),
  })
  .strict()

export const colorConvertInputSchema = z
  .object({
    input: z.string().min(1).max(128),
    from: z.enum(["hex", "rgb", "hsl"]),
    to: z.enum(["hex", "rgb", "hsl"]),
  })
  .strict()
export const colorConvertOutputSchema = outputText

export const jwtDecodeInputSchema = z
  .object({ token: z.string().min(1).max(MAX_TEXT_BYTES) })
  .strict()
export const jwtDecodeOutputSchema = z
  .object({
    header: z.record(z.string(), z.unknown()),
    payload: z.record(z.string(), z.unknown()),
    exp: z.number().nonnegative().optional(),
    valid: z.boolean(),
  })
  .strict()

export const caseConvertInputSchema = z
  .object({
    input: text,
    to: z.enum(["upper", "lower", "title", "camel", "snake", "kebab", "pascal"]),
  })
  .strict()
export const caseConvertOutputSchema = outputText

export const imageBase64InputSchema = z
  .object({ dataUrl: z.string().min(1).max(MAX_IMAGE_DATA_URL_LENGTH) })
  .strict()
export const imageBase64OutputSchema = z
  .object({
    base64: z.string(),
    mimeType: z.string().regex(/^image\//),
    size: z.number().int().nonnegative(),
  })
  .strict()

export const htmlInputSchema = z.object({ input: text }).strict()
export const htmlOutputSchema = outputText
