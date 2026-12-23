export const ALLOWED_IMAGE_MIME_TYPES: ReadonlySet<string> = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
]);

export const MAX_RAW_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB raw file guard
export const MAX_JSON_BACKUP_BYTES = 1 * 1024 * 1024; // 1 MB JSON backup guard

export interface UploadCheckResult {
  ok: boolean;
  error?: string;
}

/**
 * Validates raw uploaded creative image files before decoding/re-encoding.
 * Explicitly rejects SVG/HTML/script files to prevent stored XSS vectors.
 */
export function validateImageUploadFile(file: {
  type: string;
  size: number;
  name?: string;
}): UploadCheckResult {
  if (!ALLOWED_IMAGE_MIME_TYPES.has(file.type)) {
    return {
      ok: false,
      error: `Unsupported image type "${file.type || 'unknown'}". Allowed: PNG, JPEG, WebP.`,
    };
  }
  if (file.size <= 0) {
    return { ok: false, error: 'Uploaded file is empty.' };
  }
  if (file.size > MAX_RAW_UPLOAD_BYTES) {
    return {
      ok: false,
      error: 'Image exceeds 5 MB upload limit. Choose a smaller image.',
    };
  }
  return { ok: true };
}

/**
 * Guards JSON snapshot imports against oversized files and prototype-pollution keys.
 */
export function validateJsonBackupPayload(rawText: string): UploadCheckResult {
  if (!rawText || rawText.trim().length === 0) {
    return { ok: false, error: 'Backup JSON file is empty.' };
  }
  if (rawText.length > MAX_JSON_BACKUP_BYTES) {
    return {
      ok: false,
      error: 'Backup JSON exceeds 1 MB safety limit.',
    };
  }
  if (/"(__proto__|constructor|prototype)"\s*:/.test(rawText)) {
    return {
      ok: false,
      error: 'Backup JSON rejected due to forbidden prototype key.',
    };
  }
  return { ok: true };
}
