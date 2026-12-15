import { ToolRegistry } from "../registry"
import { registerBase64Tools } from "./base64"
import { registerCaseTools } from "./case"
import { registerColorTools } from "./color"
import { registerCounterTools } from "./counter"
import { registerHashTools } from "./hash"
import { registerHtmlTools } from "./html"
import { registerImageTools } from "./image"
import { registerJsonTools } from "./json"
import { registerJwtTools } from "./jwt"
import { registerPasswordTools } from "./password"
import { registerQrcodeTools } from "./qrcode"
import { registerTimestampTools } from "./timestamp"
import { registerUrlTools } from "./url"
import { registerUuidTools } from "./uuid"

export const TOOL_OPERATION_COUNT = 17

export function registerAllTools(registry: ToolRegistry): void {
  registerUuidTools(registry)
  registerBase64Tools(registry)
  registerQrcodeTools(registry)
  registerHashTools(registry)
  registerTimestampTools(registry)
  registerJsonTools(registry)
  registerUrlTools(registry)
  registerPasswordTools(registry)
  registerCounterTools(registry)
  registerColorTools(registry)
  registerJwtTools(registry)
  registerCaseTools(registry)
  registerImageTools(registry)
  registerHtmlTools(registry)
}

export function createToolRegistry(): ToolRegistry {
  const registry = new ToolRegistry()
  registerAllTools(registry)
  return registry
}
