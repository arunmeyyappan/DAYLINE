import { getUser } from '../middleware/auth';
import {
  getSettings,
  serialiseSettings,
  updateSettings,
} from '../services/settingsService';
import { asyncHandler } from '../utils/asyncHandler';
import { sendSuccess } from '../utils/response';
import type { UpdateSettingsInput } from '../validators/settingsValidators';

export const getMySettings = asyncHandler(async (req, res) => {
  const user = getUser(req);
  const settings = await getSettings(user.id);
  sendSuccess(res, { settings: serialiseSettings(settings) });
});

export const updateMySettings = asyncHandler(async (req, res) => {
  const user = getUser(req);
  const settings = await updateSettings(
    user.id,
    req.body as UpdateSettingsInput,
  );
  sendSuccess(res, { settings: serialiseSettings(settings) });
});
