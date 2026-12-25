const formats = [
  ["photo", "jpeg", ["jpg", "jpeg"], ["image/jpeg"]],
  ["photo", "png", ["png"], ["image/png"]],
  ["photo", "webp", ["webp"], ["image/webp"]],
  ["audio", "mp3", ["mp3"], ["audio/mpeg", "audio/mp3"]],
  ["audio", "wav", ["wav"], ["audio/wav", "audio/x-wav", "audio/wave"]],
  ["audio", "aac", ["aac"], ["audio/aac"]],
  ["audio", "flac", ["flac"], ["audio/flac", "audio/x-flac"]],
  ["audio", "ogg", ["ogg", "oga"], ["audio/ogg"]],
  ["audio", "mp4", ["m4a"], ["audio/mp4", "audio/x-m4a", "audio/m4a"]],
  ["audio", "webm", ["webm"], ["audio/webm"]],
  ["video", "mp4", ["mp4", "m4v"], ["video/mp4", "video/x-m4v"]],
  ["video", "mov", ["mov"], ["video/quicktime"]],
  ["video", "webm", ["webm"], ["video/webm"]],
  ["video", "mkv", ["mkv"], ["video/x-matroska"]],
  ["video", "avi", ["avi"], ["video/x-msvideo"]],
];
export const MEDIA_HEADER_BYTES = 4096;
export const MEDIA_LIMITS = { photo: 10e6, audio: 25e6, video: 100e6 };
export class MediaValidationError extends Error {
  constructor(message = "不支持的媒体文件格式，请重新选择。", status = 415) {
    super(message);
    this.status = status;
  }
}
export function isSupportedMime(mimeType) {
  return formats.some((format) => format[3].includes(mimeType));
}
function ascii(bytes, offset, length) {
  return String.fromCharCode(...bytes.subarray(offset, offset + length));
}
function ebmlType(bytes) {
  function vint(offset, keepMarker = false) {
    const first = bytes[offset];
    if (!first) return null;
    let length = 1, mask = 128;
    while (!(first & mask)) { length++; mask >>= 1; }
    if (length > 4 || offset + length > bytes.length) return null;
    let value = keepMarker ? first : first & (mask - 1);
    for (let i = 1; i < length; i++) value = value * 256 + bytes[offset + i];
    return { length, value };
  }
  const length = vint(4);
  if (!length) return null;
  let offset = 4 + length.length;
  const end = offset + length.value;
  if (end > bytes.length) return null;
  while (offset < end) {
    const id = vint(offset, true);
    if (!id) return null;
    offset += id.length;
    const size = vint(offset);
    if (!size) return null;
    offset += size.length;
    if (offset + size.value > end) return null;
    if (id.value === 0x4282) return ascii(bytes, offset, size.value);
    offset += size.value;
  }
  return null;
}
function container(bytes, size) {
  const starts = (text, offset = 0) => ascii(bytes, offset, text.length) === text;
  if (starts("\xff\xd8\xff")) return "jpeg";
  if (starts("\x89PNG\r\n\x1a\n")) return "png";
  if (starts("RIFF") && starts("WEBP", 8)) return "webp";
  if (starts("RIFF") && starts("WAVE", 8)) return "wav";
  if (starts("RIFF") && starts("AVI ", 8)) return "avi";
  if (starts("fLaC")) return "flac";
  if (starts("OggS")) return "ogg";
  if (bytes.length >= 4 && bytes[0] === 255) {
    if ((bytes[1] & 0xf6) === 0xf0) return "aac";
    if ((bytes[1] & 0xe0) === 0xe0 && (bytes[1] & 0x18) !== 0x08 &&
        (bytes[1] & 0x06) !== 0 && (bytes[2] & 0xf0) !== 0xf0 &&
        (bytes[2] & 0x0c) !== 0x0c) return "mp3";
  }
  if (starts("ID3") && bytes.length >= 10 && [2, 3, 4].includes(bytes[3])) return "mp3";
  if (bytes.length >= 16 && starts("ftyp", 4)) {
    const boxSize = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(0);
    if (boxSize < 16 || boxSize > size) return null;
    const brand = ascii(bytes, 8, 4);
    if (brand === "qt  ") return "mov";
    if (/^(isom|iso[2-9]|mp4[12]|avc1|M4[AV] |MSNV|dash)$/.test(brand)) return "mp4";
  }
  if (starts("\x1a\x45\xdf\xa3")) {
    const docType = ebmlType(bytes);
    if (docType === "webm") return "webm";
    if (docType === "matroska") return "mkv";
  }
  return null;
}
// Check the actual container and declared format before any upload. This is not
// a complete codec/decodability check; the analysis service validates the stream.
export function validateMedia({ header, size, type, name = "", mimeType = "" }) {
  const limit = Object.hasOwn(MEDIA_LIMITS, type) ? MEDIA_LIMITS[type] : 0;
  if (!limit) throw new MediaValidationError();
  if (!Number.isFinite(size) || size <= 0)
    throw new MediaValidationError("文件为空或无法读取，请重新选择。");
  if (size > limit)
    throw new MediaValidationError(`文件超过 ${limit / 1e6} MB，请重新选择。`, 413);
  const detected = container(header, size);
  const format = formats.find((item) => item[0] === type && item[1] === detected);
  if (!format) throw new MediaValidationError();
  const extension = /\.([^./\\]+)$/.exec(name)?.[1].toLowerCase();
  const mime = mimeType.toLowerCase().split(";")[0].trim();
  if ((extension && !format[2].includes(extension)) ||
      (mime && mime !== "application/octet-stream" && !format[3].includes(mime)))
    throw new MediaValidationError("文件内容与格式不一致，请重新选择。");
  return { mimeType: format[3][0], extension: format[2][0], size };
}
