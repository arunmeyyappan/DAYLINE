import { v2 as cloudinary } from 'cloudinary';
import multer from 'multer';
import { Readable } from 'stream';
import type { StorageEngine } from 'multer';
import { env } from '../config/env';

const { cloudName, apiKey, apiSecret } = env.cloudinary;

if (cloudName && apiKey && apiSecret) {
  cloudinary.config({
    cloud_name: cloudName,
    api_key: apiKey,
    api_secret: apiSecret,
  });
}

const ALLOWED_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
]);

interface CloudinaryUploadOptions {
  folder?: string;
  allowed_formats?: string[];
  transformation?: Array<Record<string, unknown>>;
  public_id?: (req: Express.Request, file: Express.Multer.File) => string | Promise<string>;
  [key: string]: unknown;
}

interface MulterFileWithStream extends Express.Multer.File {
  stream: Readable;
  cloudinaryResult?: { public_id?: string; secure_url?: string };
}

function createCloudinaryStorage(options: CloudinaryUploadOptions = {}): StorageEngine {
  const {
    folder = 'dayline/avatars',
    allowed_formats = ['jpg', 'jpeg', 'png', 'webp', 'gif'],
    transformation,
    public_id,
    ...otherOptions
  } = options;

  return {
    _handleFile(
      req: Express.Request,
      file: MulterFileWithStream,
      callback: (error: Error | null, info?: Partial<Express.Multer.File>) => void,
    ): void {
      (async () => {
        try {
          // Validate file type
          if (!ALLOWED_IMAGE_TYPES.has(file.mimetype)) {
            callback(new multer.MulterError('LIMIT_UNEXPECTED_FILE', 'image'));
            return;
          }

          // Build upload options
          const uploadOptions: Record<string, unknown> = {
            folder,
            allowed_formats,
            resource_type: 'image',
            ...otherOptions,
          };

          if (transformation) {
            uploadOptions.transformation = transformation;
          }

          // Handle public_id generator
          if (typeof public_id === 'function') {
            uploadOptions.public_id = await public_id(req, file);
          }

          // Upload to Cloudinary using upload_stream
          const uploadStream = cloudinary.uploader.upload_stream(
            uploadOptions,
            (error, result) => {
              if (error) {
                callback(error);
                return;
              }
              if (!result) {
                callback(new Error('Cloudinary upload returned no result'));
                return;
              }

              // Attach Cloudinary result info to the file object
              file.cloudinaryResult = {
                public_id: result.public_id,
                secure_url: result.secure_url,
              };

              callback(null, {
                path: result.secure_url,
                size: result.bytes,
                filename: result.public_id,
              });
            },
          );

          file.stream.pipe(uploadStream);
        } catch (error) {
          callback(error instanceof Error ? error : new Error(String(error)));
        }
      })();
    },

    _removeFile(
      _req: Express.Request,
      file: MulterFileWithStream,
      callback: (error: Error | null) => void,
    ): void {
      const publicId = file.cloudinaryResult?.public_id ?? file.filename;
      if (publicId && env.cloudinary.configured) {
        cloudinary.uploader.destroy(publicId, { invalidate: true }, (error) => {
          if (error) {
            console.warn('[cloudinary] Failed to destroy asset:', error);
          }
          callback(null);
        });
      } else {
        callback(null);
      }
    },
  };
}

/** Multer wrapper for avatar uploads: images only, max 5 MB. */
export const upload = multer({
  storage: createCloudinaryStorage({
    folder: 'dayline/avatars',
    allowed_formats: ['jpg', 'jpeg', 'png', 'webp', 'gif'],
    transformation: [
      { width: 512, height: 512, crop: 'fill', gravity: 'face' },
      { quality: 'auto', fetch_format: 'auto' },
    ],
    public_id: (req) =>
      `user-${String((req as { user?: { id?: string } }).user?.id ?? 'unknown')}-${Date.now()}`,
  }),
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