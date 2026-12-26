import { DecryptCommand, EncryptCommand, KMSClient } from '@aws-sdk/client-kms';

/**
 * Encrypts a provider's tokens with the Users table's KMS key before they're stored, so reading the table
 * alone doesn't reveal them. Each ciphertext is bound to its user and provider through the encryption
 * context, so one copied into another user's record fails to decrypt, and every use is in CloudTrail.
 */
const kms = new KMSClient({});

const context = (userId: string, provider: string) => ({ user_id: userId, provider });

export async function encryptFor(userId: string, provider: string, plaintext: string) {
  const keyId = process.env.USERS_TABLE_KEY;
  if (!keyId) throw new Error('USERS_TABLE_KEY is not set');
  const result = await kms.send(
    new EncryptCommand({
      KeyId: keyId,
      Plaintext: new TextEncoder().encode(plaintext),
      EncryptionContext: context(userId, provider),
    }),
  );
  return `kms1:${Buffer.from(result.CiphertextBlob as Uint8Array).toString('base64')}`;
}

export async function decryptFor(userId: string, provider: string, stored: string) {
  if (!stored.startsWith('kms1:')) throw new Error('Unknown ciphertext');
  const result = await kms.send(
    new DecryptCommand({
      CiphertextBlob: Buffer.from(stored.slice(5), 'base64'),
      EncryptionContext: context(userId, provider),
    }),
  );
  return new TextDecoder().decode(result.Plaintext as Uint8Array);
}
