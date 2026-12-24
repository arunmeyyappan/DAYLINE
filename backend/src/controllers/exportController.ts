import { User } from '../models';
import { getUser } from '../middleware/auth';
import { exportUserData } from '../services/exportService';
import { asyncHandler } from '../utils/asyncHandler';

export const fullExport = asyncHandler(async (req, res) => {
  const authUser = getUser(req);
  const profile = await User.findById(authUser.id)
    .select('name email timezone emailVerified avatarUrl createdAt')
    .lean();
  const data = await exportUserData(authUser.id, {
    name: profile?.name ?? authUser.name,
    email: profile?.email ?? authUser.email,
    timezone: profile?.timezone ?? authUser.timezone,
    emailVerified: Boolean(profile?.emailVerified),
    avatarUrl: profile?.avatarUrl ?? null,
    createdAt: profile?.createdAt ?? null,
  });
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader(
    'Content-Disposition',
    'attachment; filename="dayline-data-export.json"',
  );
  res.send(JSON.stringify(data, null, 2));
});
