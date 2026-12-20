import { Router, Request, Response } from 'express';
import { upload } from '../utils/cloudinaryConfig';
import { User } from '../models';
import { requireAuth } from '../middleware/auth';
import { AppError } from '../utils/AppError';

const router = Router();

/**
 * POST /api/avatar/upload
 * 
 * Expects a multipart/form-data upload with a single file field named 'image'.
 * Returns the secure URL of the uploaded avatar.
 */
router.post('/upload', requireAuth, upload.single('image'), async (req: Request, res: Response) => {
  try {
    if (!req.file) {
      throw AppError.badRequest('No image file provided.');
    }

    const file = req.file as any; // CloudinaryStorage adds secure_url/public_id
    const user = await User.findById(req.user?.id).select('+avatarUrl +avatarPublicId');
    if (!user) {
      throw AppError.unauthorized('User not found.');
    }

    // Update user's avatar URL and public ID.
    user.avatarUrl = file.secure_url;
    user.avatarPublicId = file.public_id;
    await user.save();

    res.json({
      success: true,
      data: { avatarUrl: user.avatarUrl },
    });
  } catch (error: any) {
    const status = error.status ?? 500;
    const code = error.code ?? 'INTERNAL_ERROR';
    const message = error.message ?? 'Avatar upload failed. Please try again.';
    res.status(status).json({ success: false, error: { code, message } });
  }
});

/**
 * POST /api/avatar/remove
 * 
 * Removes the user's Cloudinary avatar URL and public ID from the DB.
 * The Cloudinary asset is not deleted server-side to avoid unnecessary charges.
 */
router.post('/remove', requireAuth, async (req: Request, res: Response) => {
  try {
    const user = await User.findById(req.user?.id).select('+avatarPublicId');
    if (!user || !user.avatarPublicId) {
      throw AppError.notFound('No avatar found for this account.');
    }

    user.avatarUrl = undefined;
    user.avatarPublicId = undefined;
    await user.save();

    res.json({
      success: true,
      data: { avatarUrl: null },
    });
  } catch (error: any) {
    const status = error.status ?? 500;
    const code = error.code ?? 'INTERNAL_ERROR';
    const message = error.message ?? 'Avatar removal failed. Please try again.';
    res.status(status).json({ success: false, error: { code, message } });
  }
});

export default router;