import { md5 } from "@/lib/md5"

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

export async function hashAll(message: string): Promise<HashResult> {
  const [sha1, sha256, sha384, sha512] = await Promise.all([
    digest("SHA-1", message),
    digest("SHA-256", message),
    digest("SHA-384", message),
    digest("SHA-512", message),
  ])

  return {
    md5: md5(message),
    sha1,
    sha256,
    sha384,
    sha512,
  }
}
