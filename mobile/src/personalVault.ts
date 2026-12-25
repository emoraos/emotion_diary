import {
  AESKeySize,
  AESEncryptionKey,
  AESSealedData,
  aesDecryptAsync,
  aesEncryptAsync,
} from "expo-crypto";
import * as SecureStore from "expo-secure-store";
import { Directory, File, Paths } from "expo-file-system";

const keyName = "diary.personal.v1";
const contents = new File(Paths.document, "diary.v1");
const previous = new File(Paths.document, "diary.previous");
const media = new Directory(Paths.document, "attachments");
let key: AESEncryptionKey | undefined;

export function attachmentFile(filename: string) {
  if (!/^[a-f0-9-]{36}\.[a-z0-9]{1,8}$/.test(filename))
    throw new Error("附件路径无效。");
  return new File(media, filename);
}
export async function openVault<T>(): Promise<T | undefined> {
  if (!contents.exists && previous.exists)
    await new File(previous.uri).move(contents);
  const saved = await SecureStore.getItemAsync(keyName);
  if (saved) key = await AESEncryptionKey.import(saved, "base64");
  else {
    // Never replace a missing key when a diary already exists.
    if (contents.exists) throw new Error("无法读取本机密钥。");
    key = await AESEncryptionKey.generate(AESKeySize.AES256);
    await SecureStore.setItemAsync(keyName, await key.encoded("base64"), {
      keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    });
  }
  if (!media.exists) media.create();
  if (!contents.exists) return;
  const sealed = AESSealedData.fromCombined(await contents.bytes());
  const bytes = await aesDecryptAsync(sealed, key);
  return JSON.parse(new TextDecoder().decode(bytes));
}
export async function persist(value: unknown) {
  if (!key) throw new Error("请先打开日记。");
  const bytes = new TextEncoder().encode(JSON.stringify(value));
  const encrypted = await aesEncryptAsync(bytes, key);
  const pending = new File(Paths.document, "diary.pending");
  await pending.write(await encrypted.combined());
  // Expo may unlink an existing target before moving. Keep the previous
  // encrypted snapshot until the new file has been renamed successfully.
  if (contents.exists)
    await new File(contents.uri).move(previous, { overwrite: true });
  try {
    await pending.move(contents);
  } catch (error) {
    if (!contents.exists && previous.exists)
      await new File(previous.uri).move(contents);
    throw error;
  }
  try {
    if (previous.exists) previous.delete();
  } catch {
    // The committed diary remains valid if cleanup is deferred.
  }
}
export function removeOrphans(names: Set<string | undefined | null>) {
  for (const entry of media.list()) {
    if (entry instanceof File && !names.has(entry.name)) entry.delete();
  }
}
