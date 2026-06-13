import { argon2id } from "hash-wasm";

/** Encrypted React Flow graph (text + inline images); only in vault board record */
export type VaultCanvasState = {
  nodes: unknown[];
  edges: unknown[];
};

export type VaultRecordPlain = {
  title: string;
  body: string;
  tags: string[];
  /** When false, attach-to-chat warns and defaults to redacted title only */
  allowAi: boolean;
  /** Present on the vault canvas record — end-to-end encrypted */
  canvas?: VaultCanvasState;
};

/** Tag used to find the single vault canvas blob among records */
export const VAULT_CANVAS_TAG = "mark-vault-canvas";

export type KdfParams = {
  version: 1;
  parallelism: number;
  iterations: number;
  memorySize: number;
};

const encoder = new TextEncoder();

function toB64(u8: Uint8Array): string {
  let s = "";
  u8.forEach((b) => (s += String.fromCharCode(b)));
  return btoa(s);
}

function fromB64(s: string): Uint8Array {
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function deriveAesKey(
  masterPassword: string,
  salt: Uint8Array,
  kdf: KdfParams,
): Promise<CryptoKey> {
  const rawKey = await argon2id({
    password: masterPassword,
    salt,
    parallelism: kdf.parallelism,
    iterations: kdf.iterations,
    memorySize: kdf.memorySize,
    hashLength: 32,
    outputType: "binary",
  });
  const keyMaterial = new Uint8Array(rawKey);
  return crypto.subtle.importKey(
    "raw",
    keyMaterial,
    { name: "AES-GCM" },
    false,
    ["encrypt", "decrypt"],
  );
}

export async function encryptVaultRecord(
  masterPassword: string,
  plain: VaultRecordPlain,
): Promise<{
  ciphertext: string;
  iv: string;
  salt: string;
  kdfParamsJson: string;
}> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const kdf: KdfParams = {
    version: 1,
    parallelism: 1,
    iterations: 3,
    memorySize: 65536,
  };
  const key = await deriveAesKey(masterPassword, salt, kdf);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const plaintext = encoder.encode(JSON.stringify(plain));
  const ciphertext = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    plaintext,
  );
  return {
    ciphertext: toB64(new Uint8Array(ciphertext)),
    iv: toB64(iv),
    salt: toB64(salt),
    kdfParamsJson: JSON.stringify(kdf),
  };
}

export async function decryptVaultRecord(
  masterPassword: string,
  ciphertextB64: string,
  ivB64: string,
  saltB64: string,
  kdfParamsJson: string,
): Promise<VaultRecordPlain> {
  const kdf = JSON.parse(kdfParamsJson) as KdfParams;
  const salt = new Uint8Array(fromB64(saltB64));
  const iv = new Uint8Array(fromB64(ivB64));
  const ciphertext = new Uint8Array(fromB64(ciphertextB64));
  const key = await deriveAesKey(masterPassword, salt, kdf);
  const decrypted = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv },
    key,
    ciphertext,
  );
  const text = new TextDecoder().decode(decrypted);
  return JSON.parse(text) as VaultRecordPlain;
}

export function formatRecordForChat(
  plain: VaultRecordPlain,
  mode: "full" | "safe",
): string {
  if (mode === "safe" || !plain.allowAi) {
    return `Vault record (redacted): title="${plain.title}" tags=${plain.tags.join(",")} allowAi=${plain.allowAi}`;
  }
  return `Vault record:\nTitle: ${plain.title}\nTags: ${plain.tags.join(", ")}\nBody:\n${plain.body}`;
}
