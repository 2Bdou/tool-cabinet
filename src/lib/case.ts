export function toTitle(text: string) {
  return text.replace(/\w\S*/g, (word) => {
    return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()
  })
}

export function words(text: string) {
  return text
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_\-.]+/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((item) => item.toLowerCase())
}

export function toCamel(text: string) {
  const list = words(text)
  return list
    .map((item, index) =>
      index === 0 ? item : item.charAt(0).toUpperCase() + item.slice(1)
    )
    .join("")
}

export function toPascal(text: string) {
  return words(text)
    .map((item) => item.charAt(0).toUpperCase() + item.slice(1))
    .join("")
}

export function convertCase(
  input: string,
  to: "upper" | "lower" | "title" | "camel" | "snake" | "kebab" | "pascal"
): string {
  switch (to) {
    case "upper":
      return input.toUpperCase()
    case "lower":
      return input.toLowerCase()
    case "title":
      return toTitle(input)
    case "camel":
      return toCamel(input)
    case "snake":
      return words(input).join("_")
    case "kebab":
      return words(input).join("-")
    case "pascal":
      return toPascal(input)
  }
}
