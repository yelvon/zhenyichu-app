/**
 * 首饰保险箱 PIN 锁：防随手翻看，不是文件加密。
 * PIN 用 SHA-256 加盐哈希后存 meta 表，明文不落盘；
 * 哈希和盐不进备份导出，换手机恢复备份后重新设置 PIN。
 * 凭证照片本身不加密，和单品照片同等存储在本机沙盒。
 */
import * as Crypto from 'expo-crypto';

import { getMetaValue, setMeta } from '../db/database';

const SALT_KEY = 'vault_pin_salt';
const HASH_KEY = 'vault_pin_hash';

export function isValidPin(pin: string): boolean {
  return /^\d{4,6}$/.test(pin);
}

async function hashPin(pin: string, salt: string): Promise<string> {
  return Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    `${salt}:${pin}`,
  );
}

export async function hasVaultPin(): Promise<boolean> {
  const hash = await getMetaValue(HASH_KEY);
  return Boolean(hash);
}

export async function setVaultPin(pin: string): Promise<void> {
  const salt = Crypto.randomUUID();
  const hash = await hashPin(pin, salt);
  await setMeta(SALT_KEY, salt);
  await setMeta(HASH_KEY, hash);
}

export async function verifyVaultPin(pin: string): Promise<boolean> {
  const [salt, hash] = await Promise.all([
    getMetaValue(SALT_KEY),
    getMetaValue(HASH_KEY),
  ]);
  if (!salt || !hash) return false;
  return (await hashPin(pin, salt)) === hash;
}

/** 改 PIN：先验当前 PIN，验过才换 */
export async function changeVaultPin(
  currentPin: string,
  nextPin: string,
): Promise<boolean> {
  if (!(await verifyVaultPin(currentPin))) return false;
  await setVaultPin(nextPin);
  return true;
}

/**
 * 忘记 PIN 时重置：只清 PIN，凭证保留。
 * 这把锁防随手翻看、照片本身未加密，所以重置不设数据门槛，
 * 文案在页面上如实说明。
 */
export async function resetVaultPin(): Promise<void> {
  await setMeta(SALT_KEY, '');
  await setMeta(HASH_KEY, '');
}
