const BASE64URL_PAD = 4
const BYTE_CHUNK_SIZE = 8192

export function utf8ToBytes(value: string): Uint8Array {
  return new TextEncoder().encode(value)
}

export function bytesToUtf8(value: Uint8Array): string {
  return new TextDecoder().decode(value)
}

export function base64ToText(value: string): string {
  return bytesToUtf8(base64ToBytes(value))
}

export function base64UrlToBytes(value: string): Uint8Array {
  const base64 = value.replaceAll("-", "+").replaceAll("_", "/")
  return base64ToBytes(base64.padEnd(base64.length + paddingLength(base64), "="))
}

export function bytesToBase64Url(value: Uint8Array): string {
  return bytesToBase64(value).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "")
}

export function concatBytes(parts: readonly Uint8Array[]): Uint8Array {
  const length = parts.reduce((sum, part) => sum + part.byteLength, 0)
  const output = new Uint8Array(length)
  let offset = 0
  for (const part of parts) {
    output.set(part, offset)
    offset += part.byteLength
  }
  return output
}

function base64ToBytes(value: string): Uint8Array {
  const binary = globalThis.atob(value.replaceAll("\n", ""))
  const output = new Uint8Array(binary.length)
  for (let index = 0; index < binary.length; index += 1) {
    output[index] = binary.charCodeAt(index)
  }
  return output
}

function bytesToBase64(value: Uint8Array): string {
  let binary = ""
  for (let offset = 0; offset < value.byteLength; offset += BYTE_CHUNK_SIZE) {
    const chunk = value.subarray(offset, offset + BYTE_CHUNK_SIZE)
    binary += String.fromCharCode(...chunk)
  }
  return globalThis.btoa(binary)
}

function paddingLength(value: string): number {
  const remainder = value.length % BASE64URL_PAD
  return remainder === 0 ? 0 : BASE64URL_PAD - remainder
}
