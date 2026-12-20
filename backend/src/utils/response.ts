import type { Response } from 'express';

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  pages: number;
}

export function sendSuccess<T>(res: Response, data: T, status = 200): void {
  res.status(status).json({ success: true, data });
}

export function sendPaginated<T>(
  res: Response,
  items: T[],
  pagination: Pagination,
  extra: Record<string, unknown> = {},
): void {
  res.status(200).json({
    success: true,
    data: { items, pagination, ...extra },
  });
}

export function buildPagination(
  page: number,
  limit: number,
  total: number,
): Pagination {
  return {
    page,
    limit,
    total,
    pages: Math.max(1, Math.ceil(total / limit)),
  };
}
