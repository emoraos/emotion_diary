export type MediaKind = "photo" | "audio" | "video";
export const MEDIA_HEADER_BYTES: number;
export const MEDIA_LIMITS: Record<MediaKind, number>;
export class MediaValidationError extends Error {
  constructor(message?: string, status?: number);
  status: number;
}
export function isSupportedMime(mimeType: string): boolean;
export function validateMedia(input: {
  header: Uint8Array;
  size: number;
  type: string;
  name?: string;
  mimeType?: string;
}): { mimeType: string; extension: string; size: number };
