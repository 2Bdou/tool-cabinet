export function makeUuid() {
  return crypto.randomUUID()
}

export function formatUuid(value: string, uppercase: boolean, hyphens: boolean) {
  const next = hyphens ? value : value.replaceAll("-", "")
  return uppercase ? next.toUpperCase() : next
}
