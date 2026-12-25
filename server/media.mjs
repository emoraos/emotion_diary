import fs from "node:fs";
import { MEDIA_HEADER_BYTES, validateMedia } from "../shared/media.mjs";

export function validateMediaFile({ path, mimetype, originalname, type }) {
  const fd = fs.openSync(path, "r");
  try {
    const header = Buffer.alloc(MEDIA_HEADER_BYTES);
    const length = fs.readSync(fd, header);
    return validateMedia({
      header: header.subarray(0, length), size: fs.fstatSync(fd).size,
      type, name: originalname, mimeType: mimetype,
    });
  } finally {
    fs.closeSync(fd);
  }
}
