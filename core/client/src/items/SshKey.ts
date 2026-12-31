import { base64ToBytes, bytesToBase64 } from '../utilities/Base64';

/**
 * An SSH key pair as stored in an item: the text of the private key file and the authorized_keys line of the public key.
 */
export type SshKeyPair = {
  privateKey: string;
  publicKey: string;
};

const OPENSSH_HEADER = '-----BEGIN OPENSSH PRIVATE KEY-----';
const OPENSSH_FOOTER = '-----END OPENSSH PRIVATE KEY-----';
const OPENSSH_MAGIC = 'openssh-key-v1\0';
const PRIVATE_KEY_PATTERN = /-----BEGIN ([A-Z0-9]+ )*PRIVATE KEY-----[\s\S]+-----END ([A-Z0-9]+ )*PRIVATE KEY-----/;
const ED25519 = 'ssh-ed25519';
const ED25519_SEED_BYTES = 32;

/** The name of each public key algorithm as shown in lists; another algorithm shows as it is. */
const ALGORITHM_NAMES: Record<string, string> = {
  'ssh-ed25519': 'ED25519',
  'ssh-rsa': 'RSA',
  'ssh-dss': 'DSA',
  'ecdsa-sha2-nistp256': 'ECDSA',
  'ecdsa-sha2-nistp384': 'ECDSA',
  'ecdsa-sha2-nistp521': 'ECDSA',
  'sk-ssh-ed25519@openssh.com': 'ED25519-SK',
  'sk-ecdsa-sha2-nistp256@openssh.com': 'ECDSA-SK',
};

/**
 * Join byte arrays.
 */
function concat(...parts: Uint8Array[]): Uint8Array<ArrayBuffer> {
  const result = new Uint8Array(parts.reduce((length, part) => length + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    result.set(part, offset);
    offset += part.length;
  }
  return result;
}

/**
 * A number as an SSH uint32 (RFC 4251 section 5).
 */
function uint32(value: number): Uint8Array {
  const bytes = new Uint8Array(4);
  new DataView(bytes.buffer).setUint32(0, value);
  return bytes;
}

/**
 * Bytes or text as an SSH string: the length, then the bytes.
 */
function sshString(value: Uint8Array | string): Uint8Array {
  const bytes = typeof value === 'string' ? new TextEncoder().encode(value) : value;
  return concat(uint32(bytes.length), bytes);
}

/**
 * Reads consecutive SSH values; throws a RangeError when the data ends too early.
 */
class SshReader {
  private offset = 0;

  /**
   * Start at the first byte.
   * @param bytes - The data to read
   */
  public constructor(private readonly bytes: Uint8Array) {}

  /**
   * Read a number.
   */
  public uint32(): number {
    const value = new DataView(this.bytes.buffer, this.bytes.byteOffset, this.bytes.length).getUint32(this.offset);
    this.offset += 4;
    return value;
  }

  /**
   * Read an SSH string.
   */
  public string(): Uint8Array {
    return this.raw(this.uint32());
  }

  /**
   * Read a number of bytes.
   */
  public raw(length: number): Uint8Array {
    if (this.offset + length > this.bytes.length) {
      throw new RangeError('SSH data ends too early');
    }
    this.offset += length;
    return this.bytes.subarray(this.offset - length, this.offset);
  }
}

/**
 * Whether text holds a private key file.
 */
export function isSshPrivateKey(text: string): boolean {
  return PRIVATE_KEY_PATTERN.test(text);
}

/**
 * A private key as a key file has it: Unix line endings and one at the end, without which ssh refuses the file.
 */
export function normalizeSshPrivateKey(text: string): string {
  const trimmed = text.replace(/\r\n?/g, '\n').trim();
  return trimmed === '' ? '' : `${trimmed}\n`;
}

/**
 * The public key in an OpenSSH private key. It is not encrypted, so this also works for a key with a passphrase.
 * @param privateKey - The text of the private key file
 * @returns The authorized_keys line without a comment, or null for another format or a damaged key
 */
export function readSshPublicKey(privateKey: string): string | null {
  const start = privateKey.indexOf(OPENSSH_HEADER);
  const end = privateKey.indexOf(OPENSSH_FOOTER);
  if (start < 0 || end < start) {
    return null;
  }
  try {
    const reader = new SshReader(base64ToBytes(privateKey.slice(start + OPENSSH_HEADER.length, end).replace(/\s/g, '')));
    if (new TextDecoder().decode(reader.raw(OPENSSH_MAGIC.length)) !== OPENSSH_MAGIC) {
      return null;
    }
    // The cipher, the key derivation function and its options.
    reader.string();
    reader.string();
    reader.string();
    if (reader.uint32() !== 1) {
      return null;
    }
    const blob = reader.string();
    return `${new TextDecoder().decode(new SshReader(blob).string())} ${bytesToBase64(blob)}`;
  } catch {
    return null;
  }
}

/**
 * The SHA256 fingerprint of a public key, as `ssh-keygen -l` prints it.
 * @param publicKey - The authorized_keys line
 * @returns The fingerprint, or null when the line holds no valid key
 */
export async function getSshFingerprint(publicKey: string): Promise<string | null> {
  const [algorithm, base64] = publicKey.trim().split(/\s+/);
  try {
    const blob = base64ToBytes(base64 ?? '');
    if (new TextDecoder().decode(new SshReader(blob).string()) !== algorithm) {
      return null;
    }
    const digest = await crypto.subtle.digest('SHA-256', blob);
    return `SHA256:${bytesToBase64(new Uint8Array(digest)).replace(/=+$/, '')}`;
  } catch {
    return null;
  }
}

/**
 * The algorithm and comment of a public key, as the second line of an item in lists.
 */
export function describeSshPublicKey(publicKey: string): string {
  const [algorithm, , ...comment] = publicKey.trim().split(/\s+/);
  return [ALGORITHM_NAMES[algorithm] ?? algorithm, comment.join(' ')].filter(Boolean).join(' · ');
}

/**
 * Generate an Ed25519 key pair with the platform's crypto. The private key has no passphrase, as the vault encrypts it.
 * @returns The key pair in OpenSSH format
 */
export async function generateSshKeyPair(): Promise<SshKeyPair> {
  const pair = await crypto.subtle.generateKey('Ed25519', true, ['sign', 'verify']) as CryptoKeyPair;
  const publicBytes = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey));
  // The PKCS#8 form of an Ed25519 key (RFC 8410) ends with the seed.
  const seed = new Uint8Array(await crypto.subtle.exportKey('pkcs8', pair.privateKey)).slice(-ED25519_SEED_BYTES);

  const publicBlob = concat(sshString(ED25519), sshString(publicBytes));
  const check = crypto.getRandomValues(new Uint8Array(4));
  const secret = concat(check, check, sshString(ED25519), sshString(publicBytes), sshString(concat(seed, publicBytes)), sshString(''));
  // The secret part is padded with 1, 2, 3... to the block size of the cipher, which is 8 without one.
  const padding = Uint8Array.from({ length: (8 - (secret.length % 8)) % 8 }, (_, index) => index + 1);
  const file = concat(new TextEncoder().encode(OPENSSH_MAGIC), sshString('none'), sshString('none'), sshString(''), uint32(1), sshString(publicBlob), sshString(concat(secret, padding)));

  const lines = bytesToBase64(file).match(/.{1,70}/g) ?? [];
  return {
    privateKey: `${[OPENSSH_HEADER, ...lines, OPENSSH_FOOTER].join('\n')}\n`,
    publicKey: `${ED25519} ${bytesToBase64(publicBlob)}`,
  };
}
