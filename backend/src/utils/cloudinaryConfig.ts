import { v2 as cloudinary } from 'cloudinary';
import { CloudinaryStorage, type Options } from 'multer-storage-cloudinary';
import multer from 'multer';
import { env } from '../config/env';

const { cloudName, apiKey, apiSecret } = env.cloudinary;

if (cloudName && apiKey && apiSecret) {
  cloudinary.config({
    cloud_name: cloudName,
    api_key: apiKey,
    api_secret: apiSecret,
  });
} else {
  // eslint-disable-next-line no-console
  console.warn(
    'Cloudinary is not fully configured. CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET must all be set for avatar uploads to work.',
  );
}

const ALLOWED_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
]);

// Note: multer-storage-cloudinary@4 derives its `params` type from
// cloudinary's UploadApiOptions via a KnownKeys<> trick. Cloudinary 2.x added
// a `[futureKey: string]: any` index signature to UploadApiOptions, which
// collapses that mapped type so standard upload options (folder,
// transformation, …) are rejected by the type even though the library passes
// them straight through at runtime. The cast restores the intended typing.
const storage = new CloudinaryStorage({
  cloudinary,
  params: {
    folder: 'dayline/avatars',
    allowed_formats: ['jpg', 'jpeg', 'png', 'webp', 'gif'],
    transformation: [
      { width: 512, height: 512, crop: 'fill', gravity: 'face' },
      { quality: 'auto', fetch_format: 'auto' },
    ],
    public_id: (req) =>
      `user-${String((req as { user?: { id?: string } }).user?.id ?? 'unknown')}-${Date.now()}`,
  } as Options['params'],
});

/** Multer wrapper for avatar uploads: images only, max 5 MB. */
export const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_IMAGE_TYPES.has(file.mimetype)) {
      cb(new multer.MulterError('LIMIT_UNEXPECTED_FILE', 'image'));
      return;
    }
    cb(null, true);
  },
});

/** Best-effort removal of a Cloudinary asset (used when replacing/removing avatars). */
export async function destroyCloudinaryAsset(publicId: string | undefined): Promise<void> {
  if (!publicId || !env.cloudinary.configured) return;
  try {
    await cloudinary.uploader.destroy(publicId);
  } catch (error) {
    // eslint-disable-next-line no-console
    console.warn('[cloudinary] Failed to destroy asset:', error);
  }
}

export default cloudinary;
