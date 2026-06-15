import { CryptoKeyError } from "../errors.js"
import { base64UrlToBytes, bytesToBase64Url, concatBytes } from "./base64.js"

const AES_GCM_TAG_BYTES = 16
const AES_GCM_IV_BYTES = 12
const AES_256_KEY_BYTES = 32

export type WebAesGcmCipher = {
  readonly open: (payload: string) => Promise<Uint8Array>
  readonly seal: (plaintext: Uint8Array) => Promise<string>
}

export async function createWebAesGcmCipher(base64UrlKey: string): Promise<WebAesGcmCipher> {
  const keyBytes = base64UrlToBytes(base64UrlKey)
  if (keyBytes.byteLength !== AES_256_KEY_BYTES) {
    throw new CryptoKeyError("GITDB_KEY must be a base64url encoded 32-byte key")
  }
  const crypto = browserCrypto()
  const key = await crypto.subtle.importKey(
    "raw",
    arrayBufferFromBytes(keyBytes),
    "AES-GCM",
    false,
    ["decrypt", "encrypt"],
  )
  return {
    open: (payload) => openPayload(crypto, key, payload),
    seal: (plaintext) => sealPayload(crypto, key, plaintext),
  }
}

async function sealPayload(crypto: Crypto, key: CryptoKey, plaintext: Uint8Array): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(AES_GCM_IV_BYTES))
  const encryptedWithTag = new Uint8Array(
    await crypto.subtle.encrypt(
      { iv: arrayBufferFromBytes(iv), name: "AES-GCM" },
      key,
      arrayBufferFromBytes(plaintext),
    ),
  )
  const tag = encryptedWithTag.subarray(encryptedWithTag.byteLength - AES_GCM_TAG_BYTES)
  const encrypted = encryptedWithTag.subarray(0, encryptedWithTag.byteLength - AES_GCM_TAG_BYTES)
  return bytesToBase64Url(concatBytes([iv, tag, encrypted]))
}

async function openPayload(crypto: Crypto, key: CryptoKey, payload: string): Promise<Uint8Array> {
  const packed = base64UrlToBytes(payload)
  if (packed.byteLength <= AES_GCM_IV_BYTES + AES_GCM_TAG_BYTES) {
    throw new CryptoKeyError("encrypted payload is too short")
  }
  const iv = packed.subarray(0, AES_GCM_IV_BYTES)
  const tag = packed.subarray(AES_GCM_IV_BYTES, AES_GCM_IV_BYTES + AES_GCM_TAG_BYTES)
  const encrypted = packed.subarray(AES_GCM_IV_BYTES + AES_GCM_TAG_BYTES)
  return new Uint8Array(
    await crypto.subtle.decrypt(
      { iv: arrayBufferFromBytes(iv), name: "AES-GCM" },
      key,
      arrayBufferFromBytes(concatBytes([encrypted, tag])),
    ),
  )
}

function arrayBufferFromBytes(value: Uint8Array): ArrayBuffer {
  const buffer = new ArrayBuffer(value.byteLength)
  new Uint8Array(buffer).set(value)
  return buffer
}

function browserCrypto(): Crypto {
  const crypto = globalThis.crypto
  if (crypto === undefined || crypto.subtle === undefined) {
    throw new CryptoKeyError("Web Crypto is required for @3xhaust/gitdb/browser encryption")
  }
  return crypto
}
