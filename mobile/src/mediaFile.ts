import { File, FileMode } from "expo-file-system";
import {
  MEDIA_HEADER_BYTES,
  MediaValidationError,
  validateMedia,
} from "../../shared/media.mjs";

export async function validateMediaFile(
  file: File,
  type: string,
  mimeType: string,
  name = file.name,
): Promise<{ mimeType: string; extension: string; size: number }> {
  if (!file.exists) throw new MediaValidationError("找不到这份附件，请重新选择。");
  try {
    const handle = file.open(FileMode.ReadOnly);
    try {
      const header = await handle.readBytes(MEDIA_HEADER_BYTES);
      return validateMedia({ header, size: file.size, type, name, mimeType });
    } finally {
      handle.close();
    }
  } catch (error) {
    if (error instanceof MediaValidationError) throw error;
    throw new MediaValidationError("无法读取附件，请重新选择。");
  }
}
