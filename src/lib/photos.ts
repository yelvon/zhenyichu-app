/**
 * 照片落本机：用户拍照/选图后复制进 App 沙盒 documentDirectory/photos/，
 * 数据库只存相对路径（如 photos/xxx.jpg）。全程本地文件操作，不联网。
 */
import * as FileSystem from 'expo-file-system/legacy';

const PHOTOS_DIR = 'photos/';

function documentDir(): string {
  const dir = FileSystem.documentDirectory;
  if (!dir) throw new Error('本机文档目录不可用');
  return dir;
}

export async function ensurePhotosDir(): Promise<string> {
  const dir = documentDir() + PHOTOS_DIR;
  const info = await FileSystem.getInfoAsync(dir);
  if (!info.exists) {
    await FileSystem.makeDirectoryAsync(dir, { intermediates: true });
  }
  return dir;
}

/** 相对路径 -> 本机绝对 URI（展示用） */
export function photoUri(photoPath: string): string {
  return documentDir() + photoPath;
}

function extensionOf(uri: string): string {
  const clean = uri.split('?')[0];
  const match = /\.([a-zA-Z0-9]{2,5})$/.exec(clean);
  const ext = match ? match[1].toLowerCase() : 'jpg';
  return ['jpg', 'jpeg', 'png', 'webp', 'heic', 'heif'].includes(ext) ? ext : 'jpg';
}

let counter = 0;
function uniqueName(ext: string): string {
  counter += 1;
  return `${Date.now()}-${counter}.${ext}`;
}

/**
 * 把用户刚拍/刚选的临时图片复制进沙盒，返回相对路径。
 * 临时 URI 随时会被系统清理，所以必须复制，不能直接存临时路径。
 */
export async function copyPhotoIntoSandbox(sourceUri: string): Promise<string> {
  const dir = await ensurePhotosDir();
  const name = uniqueName(extensionOf(sourceUri));
  await FileSystem.copyAsync({ from: sourceUri, to: dir + name });
  return PHOTOS_DIR + name;
}

/** 删除沙盒里的照片文件（单品删除/换图/覆盖导入时用），不存在也不报错 */
export async function deletePhotoFile(photoPath?: string): Promise<void> {
  if (!photoPath) return;
  try {
    await FileSystem.deleteAsync(documentDir() + photoPath, { idempotent: true });
  } catch {
    // 文件已不在了就算了，不阻断主流程
  }
}

/** 读照片为 base64（备份导出内嵌用），读不到返回 undefined */
export async function readPhotoBase64(
  photoPath?: string,
): Promise<string | undefined> {
  if (!photoPath) return undefined;
  try {
    return await FileSystem.readAsStringAsync(documentDir() + photoPath, {
      encoding: FileSystem.EncodingType.Base64,
    });
  } catch {
    return undefined;
  }
}

/** 把备份里的 base64 照片写回沙盒，返回新的相对路径 */
export async function writePhotoBase64(
  base64: string,
  ext: string,
): Promise<string> {
  const dir = await ensurePhotosDir();
  const safeExt = ['jpg', 'jpeg', 'png', 'webp', 'heic', 'heif'].includes(
    ext.toLowerCase(),
  )
    ? ext.toLowerCase()
    : 'jpg';
  const name = uniqueName(safeExt);
  await FileSystem.writeAsStringAsync(dir + name, base64, {
    encoding: FileSystem.EncodingType.Base64,
  });
  return PHOTOS_DIR + name;
}

export function photoExtension(photoPath?: string): string {
  if (!photoPath) return 'jpg';
  return extensionOf(photoPath);
}
