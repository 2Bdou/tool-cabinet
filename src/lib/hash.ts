import { md5 } from "./md5"

const algorithms = {
  sha1: "SHA-1",
  sha256: "SHA-256",
  sha384: "SHA-384",
  sha512: "SHA-512",
} as const

async function digest(algorithm: string, message: string) {
  const data = new TextEncoder().encode(message)
  const buffer = await crypto.subtle.digest(algorithm, data)
  return Array.from(new Uint8Array(buffer))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("")
}

export type HashResult = {
  md5: string
  sha1: string
  sha256: string
  sha384: string
  sha512: string
}

export async function hashText(
  message: string,
  algorithm: "md5" | "sha1" | "sha256" | "sha384" | "sha512"
): Promise<string> {
  if (algorithm === "md5") return md5(message)
  return digest(algorithms[algorithm], message)
}

export async function hashAll(message: string): Promise<HashResult> {
  const [md5Hash, sha1, sha256, sha384, sha512] = await Promise.all([
    hashText(message, "md5"),
    hashText(message, "sha1"),
    hashText(message, "sha256"),
    hashText(message, "sha384"),
    hashText(message, "sha512"),
  ])

  return {
    md5: md5Hash,
    sha1,
    sha256,
    sha384,
    sha512,
  }
}
