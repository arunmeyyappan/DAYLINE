import { Router, type Request, type Response, type NextFunction } from 'express';
import { MulterError } from 'multer';
import { env } from '../config/env';
import { User } from '../models';
import { getUser, requireAuth } from '../middleware/auth';
import { AppError } from '../utils/AppError';
import { sendSuccess } from '../utils/response';
import { asyncHandler } from '../utils/asyncHandler';
import { destroyCloudinaryAsset, upload } from '../utils/cloudinaryStorage';

const router = Router();

interface UploadedAvatar {
  /** multer-storage-cloudinary@4 exposes secure_url as `path`. */
  path?: string;
  /** multer-storage-cloudinary@4 exposes public_id as `filename`. */
  filename?: string;
  /** Older/newer storage versions may attach these directly. */
  secure_url?: string;
  public_id?: string;
}

/**
 * Multer middleware wrapper: keeps MulterError codes (file too large, wrong
 * field) for the global handler, but converts Cloudinary/network failures
 * (e.g. a 403 from restricted API-key permissions) into a clear 502 message
 * instead of an opaque 500.
 */
function uploadAvatarField(req: Request, res: Response, next: NextFunction): void {
  if (!env.cloudinary.configured) {
    next(
      new AppError(
        503,
        'AVATAR_UPLOAD_UNAVAILABLE',
        'Avatar uploads are not configured on this server. Add CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET, then restart the API.',
      ),
    );
    return;
  }

  upload.single('image')(req, res, (error?: unknown) => {
    if (error) {
      if (error instanceof MulterError || error instanceof AppError) {
        next(error);
        return;
      }
      if (!env.isTest) {
        // Log the upstream Cloudinary error so deployment logs show whether the
        // API key is restricted, invalid, or the network/storage failed.
        // eslint-disable-next-line no-console
        console.error('[avatar] Cloudinary upload failed:', error);
      }
      next(
        new AppError(
          502,
          'AVATAR_UPLOAD_FAILED',
          'We could not save your photo to Cloudinary. Check that the Cloudinary API key has upload (create) permissions, then try again.',
        ),
      );
      return;
    }
    next();
  });
}

/**
 * POST /api/avatar/upload
 *
 * Multipart/form-data upload with a single file field named 'image'.
 * Images only (jpeg/png/webp/gif), max 5 MB. Replaces any existing avatar;
 * the previous Cloudinary asset is removed on a best-effort basis.
 */
router.post(
  '/upload',
  requireAuth,
  uploadAvatarField,
  asyncHandler(async (req, res) => {
    const file = req.file as UploadedAvatar | undefined;
    const avatarUrl = file?.path ?? file?.secure_url;
    const avatarPublicId = file?.filename ?? file?.public_id;
    if (!avatarUrl || !avatarPublicId) {
      throw AppError.badRequest('No image file provided.');
    }

    const userId = getUser(req).id;
    const user = await User.findById(userId);
    if (!user) {
      throw AppError.unauthorized('This account no longer exists.');
    }

    const previousPublicId = user.avatarPublicId;
    user.avatarUrl = avatarUrl;
    user.avatarPublicId = avatarPublicId;
    await user.save();

    // Clean up the replaced asset without blocking the response.
    if (previousPublicId && previousPublicId !== avatarPublicId) {
      void destroyCloudinaryAsset(previousPublicId);
    }

    sendSuccess(res, { avatarUrl: user.avatarUrl });
  }),
);

/**
 * DELETE /api/avatar
 *
 * Removes the user's avatar: deletes the Cloudinary asset (best effort) and
 * clears the stored URL/public id.
 */
router.delete(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const userId = getUser(req).id;
    const user = await User.findById(userId);
    if (!user) {
      throw AppError.unauthorized('This account no longer exists.');
    }

    const publicId = user.avatarPublicId;
    user.avatarUrl = undefined;
    user.avatarPublicId = undefined;
    await user.save();

    if (publicId) {
      void destroyCloudinaryAsset(publicId);
    }

    sendSuccess(res, { avatarUrl: null });
  }),
);

export default router;