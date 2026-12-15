const PNG_SIGNATURE = Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10])
const MAX_DEFLATE_BLOCK = 65_535

function uint32(value: number): Uint8Array {
  return Uint8Array.from([
    (value >>> 24) & 0xff,
    (value >>> 16) & 0xff,
    (value >>> 8) & 0xff,
    value & 0xff,
  ])
}

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff
  for (const byte of bytes) {
    crc ^= byte
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0)
    }
  }
  return (crc ^ 0xffffffff) >>> 0
}

function adler32(bytes: Uint8Array): number {
  let a = 1
  let b = 0
  for (let offset = 0; offset < bytes.length; offset += 5552) {
    const end = Math.min(offset + 5552, bytes.length)
    for (let index = offset; index < end; index += 1) {
      a += bytes[index] ?? 0
      b += a
    }
    a %= 65_521
    b %= 65_521
  }
  return ((b << 16) | a) >>> 0
}

function concat(parts: readonly Uint8Array[]): Uint8Array {
  const result = new Uint8Array(parts.reduce((size, part) => size + part.length, 0))
  let offset = 0
  for (const part of parts) {
    result.set(part, offset)
    offset += part.length
  }
  return result
}

function zlibStore(bytes: Uint8Array): Uint8Array {
  const parts: Uint8Array[] = [Uint8Array.from([0x78, 0x01])]
  for (let offset = 0; offset < bytes.length; offset += MAX_DEFLATE_BLOCK) {
    const length = Math.min(MAX_DEFLATE_BLOCK, bytes.length - offset)
    const final = offset + length === bytes.length
    parts.push(
      Uint8Array.from([
        final ? 1 : 0,
        length & 0xff,
        (length >>> 8) & 0xff,
        ~length & 0xff,
        (~length >>> 8) & 0xff,
      ]),
      bytes.subarray(offset, offset + length),
    )
  }
  parts.push(uint32(adler32(bytes)))
  return concat(parts)
}

function pngChunk(type: string, data: Uint8Array): Uint8Array {
  const typeBytes = new TextEncoder().encode(type)
  return concat([
    uint32(data.length),
    typeBytes,
    data,
    uint32(crc32(concat([typeBytes, data]))),
  ])
}

function base64(bytes: Uint8Array): string {
  let binary = ""
  for (let offset = 0; offset < bytes.length; offset += 32_768) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 32_768))
  }
  return btoa(binary)
}

/** Encode a square QR matrix as an RGB PNG without DOM or Node-specific APIs. */
export function encodeQrPng(
  matrix: readonly (readonly boolean[])[],
  size: number,
): string {
  if (
    !Number.isSafeInteger(size) ||
    size < 1 ||
    matrix.length === 0 ||
    matrix.some((row) => row.length !== matrix.length)
  ) {
    throw new Error("Invalid QR matrix")
  }

  const rowBytes = 1 + size * 3
  const raw = new Uint8Array(rowBytes * size)
  for (let y = 0; y < size; y += 1) {
    const rowStart = y * rowBytes
    const moduleY = Math.min(matrix.length - 1, Math.floor((y * matrix.length) / size))
    const row = matrix[moduleY]
    if (!row) throw new Error("Invalid QR matrix")
    for (let x = 0; x < size; x += 1) {
      const moduleX = Math.min(row.length - 1, Math.floor((x * row.length) / size))
      const offset = rowStart + 1 + x * 3
      const dark = row[moduleX] === true
      raw[offset] = dark ? 11 : 255
      raw[offset + 1] = dark ? 16 : 255
      raw[offset + 2] = dark ? 32 : 255
    }
  }

  const header = concat([
    uint32(size),
    uint32(size),
    Uint8Array.from([8, 2, 0, 0, 0]),
  ])
  const png = concat([
    PNG_SIGNATURE,
    pngChunk("IHDR", header),
    pngChunk("IDAT", zlibStore(raw)),
    pngChunk("IEND", new Uint8Array()),
  ])
  return base64(png)
}
