import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

const options = {
  N: 32768,
  r: 8,
  p: 3,
  maxmem: 64 * 1024 * 1024,
};

function deriveKey(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, 64, options, (error, key) => {
      if (error) {
        reject(error);
        return;
      }

      resolve(key);
    });
  });
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await deriveKey(password, salt);

  return `scrypt$${salt.toString('hex')}$${key.toString('hex')}`;
}

export async function verifyPassword(
  password: string,
  hash: string,
): Promise<boolean> {
  const [algorithm, salt, key, extra] = hash.split('$');

  if (
    algorithm !== 'scrypt' ||
    !salt ||
    !key ||
    extra !== undefined ||
    !/^[a-f0-9]{32}$/i.test(salt) ||
    !/^[a-f0-9]{128}$/i.test(key)
  ) {
    return false;
  }

  const expectedKey = Buffer.from(key, 'hex');
  const actualKey = await deriveKey(password, Buffer.from(salt, 'hex'));

  return timingSafeEqual(expectedKey, actualKey);
}