import { describe, expect, it } from 'vitest';

import { base64ToBytes } from '../../utilities/Base64';
import { describeSshPublicKey, generateSshKeyPair, getSshFingerprint, isSshPrivateKey, normalizeSshPrivateKey, readSshPublicKey } from '../SshKey';

/* A key made for this test with `ssh-keygen -t ed25519 -N 'test passphrase'`; it gives access to nothing. */
const ENCRYPTED_KEY = `-----BEGIN OPENSSH PRIVATE KEY-----
b3BlbnNzaC1rZXktdjEAAAAACmFlczI1Ni1jdHIAAAAGYmNyeXB0AAAAGAAAABBW5mQoOa
dUwNnXylFFNBp9AAAAGAAAAAEAAAAzAAAAC3NzaC1lZDI1NTE5AAAAIAg6DQxigesAJHSS
+G8DbqXF44n1J/vVtxbvt0GGZYUPAAAAkE71EZokEvdA+ieL1xOc4RV6J82A3Tf8Vnwi/5
nURCj1tp8Qg5yk3U/sFd2x9JM9KWZtP0pmQ2EBFhN++077hOitPMe02AtzKGkeBykH3gJz
Jn3w80l4Y34f8XdQaC/CIDg5YWKZ/6COP9sRfJ6Ws6+2G4mxg1jEKgmra0ZRarujIk6GJD
bNnRnYlnpCstzJlQ==
-----END OPENSSH PRIVATE KEY-----
`;
const PUBLIC_KEY = 'ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIAg6DQxigesAJHSS+G8DbqXF44n1J/vVtxbvt0GGZYUP';

describe('readSshPublicKey', () => {
  it('reads the public key of a key with a passphrase', () => {
    expect(readSshPublicKey(ENCRYPTED_KEY)).toBe(PUBLIC_KEY);
  });

  it('returns null for another format or a damaged key', () => {
    expect(readSshPublicKey('')).toBeNull();
    expect(readSshPublicKey('-----BEGIN RSA PRIVATE KEY-----\nAAAA\n-----END RSA PRIVATE KEY-----')).toBeNull();
    expect(readSshPublicKey('-----BEGIN OPENSSH PRIVATE KEY-----\nb3BlbnNzaC1rZXktdjEA\n-----END OPENSSH PRIVATE KEY-----')).toBeNull();
    expect(readSshPublicKey('-----BEGIN OPENSSH PRIVATE KEY-----\n!!\n-----END OPENSSH PRIVATE KEY-----')).toBeNull();
  });
});

describe('isSshPrivateKey', () => {
  it('accepts OpenSSH and PEM keys and refuses other text', () => {
    expect(isSshPrivateKey(ENCRYPTED_KEY)).toBe(true);
    expect(isSshPrivateKey('-----BEGIN PRIVATE KEY-----\nAAAA\n-----END PRIVATE KEY-----')).toBe(true);
    expect(isSshPrivateKey(PUBLIC_KEY)).toBe(false);
  });
});

describe('normalizeSshPrivateKey', () => {
  it('uses Unix line endings and ends with one', () => {
    expect(normalizeSshPrivateKey('  a\r\nb')).toBe('a\nb\n');
    expect(normalizeSshPrivateKey(ENCRYPTED_KEY)).toBe(ENCRYPTED_KEY);
    expect(normalizeSshPrivateKey(' \n')).toBe('');
  });
});

describe('getSshFingerprint', () => {
  it('gives the fingerprint ssh-keygen shows', async () => {
    expect(await getSshFingerprint(`${PUBLIC_KEY} jane@laptop`)).toBe('SHA256:aJH7YyD5lu8M2QSILWk8bqG2BFb49Cf62Gu4TNBWw+8');
  });

  it('returns null for text that is no public key', async () => {
    expect(await getSshFingerprint('')).toBeNull();
    expect(await getSshFingerprint('ssh-rsa !!')).toBeNull();
    expect(await getSshFingerprint(PUBLIC_KEY.replace('ssh-ed25519', 'ssh-rsa'))).toBeNull();
  });
});

describe('describeSshPublicKey', () => {
  it('shows the algorithm and the comment', () => {
    expect(describeSshPublicKey(`${PUBLIC_KEY} Jane at work`)).toBe('ED25519 · Jane at work');
    expect(describeSshPublicKey('ssh-rsa AAAA')).toBe('RSA');
    expect(describeSshPublicKey('')).toBe('');
  });
});

describe('generateSshKeyPair', () => {
  it('makes an OpenSSH key whose private key belongs to the public key', async () => {
    const pair = await generateSshKeyPair();
    expect(readSshPublicKey(pair.privateKey)).toBe(pair.publicKey);
    expect(normalizeSshPrivateKey(pair.privateKey)).toBe(pair.privateKey);

    // The raw public key is the last 32 bytes of the public blob; the seed comes right before its second copy in the secret part.
    const publicBytes = base64ToBytes(pair.publicKey.split(' ')[1]).slice(-32);
    const file = base64ToBytes(pair.privateKey.split('\n').slice(1, -2).join(''));
    const secretStart = file.length - publicBytes.length - 32 - 4;
    /**
     * Whether the public key starts at an index.
     */
    const isSecondCopy = (index: number): boolean => publicBytes.every((byte, offset) => file[index + offset] === byte);
    const second = Array.from({ length: file.length - secretStart }, (_, index) => secretStart + index - 8).find(isSecondCopy);
    expect(second).toBeDefined();
    const seed = file.slice(second! - 32, second);
    const pkcs8 = Uint8Array.from([0x30, 0x2e, 0x02, 0x01, 0x00, 0x30, 0x05, 0x06, 0x03, 0x2b, 0x65, 0x70, 0x04, 0x22, 0x04, 0x20, ...seed]);
    const privateKey = await crypto.subtle.importKey('pkcs8', pkcs8, 'Ed25519', false, ['sign']);
    const publicKey = await crypto.subtle.importKey('raw', publicBytes, 'Ed25519', false, ['verify']);
    const message = new TextEncoder().encode('test');
    expect(await crypto.subtle.verify('Ed25519', publicKey, await crypto.subtle.sign('Ed25519', privateKey, message), message)).toBe(true);
  });
});
