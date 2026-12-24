import { DailyStatistics } from '../models';
import { getUser } from '../middleware/auth';
import {
  buildAnalytics,
  buildAnalyticsCsv,
  buildAnalyticsPdfLines,
  buildGoalTrends,
  buildHeatmap,
  buildProjectStats,
  compareAnalytics,
  getWeeklySeries,
} from '../services/analyticsService';
import { recomputeDay } from '../services/statsService';
import { asyncHandler } from '../utils/asyncHandler';
import { localDateString } from '../utils/date';
import { renderTextPdf } from '../utils/pdf';
import { sendSuccess } from '../utils/response';

function rangeFromQuery(req: Parameters<typeof getUser>[0]) {
  return req.query as unknown as { from: string; to: string };
}

export const overview = asyncHandler(async (req, res) => {
  const user = getUser(req);
  const { from, to } = rangeFromQuery(req);
  const today = localDateString(new Date(), user.timezone);
  const analytics = await buildAnalytics({
    userId: user.id,
    from,
    to,
    today,
    timezone: user.timezone,
  });
  sendSuccess(res, analytics);
});

export const summary = asyncHandler(async (req, res) => {
  const user = getUser(req);
  const { from, to } = rangeFromQuery(req);
  const today = localDateString(new Date(), user.timezone);
  const analytics = await buildAnalytics({
    userId: user.id,
    from,
    to,
    today,
    timezone: user.timezone,
  });
  sendSuccess(res, {
    range: analytics.range,
    summary: analytics.summary,
    hasData: analytics.hasData,
  });
});

export const series = asyncHandler(async (req, res) => {
  const user = getUser(req);
  const query = req.query as unknown as {
    from: string;
    to: string;
    granularity: 'day' | 'week';
  };
  const today = localDateString(new Date(), user.timezone);

  if (query.granularity === 'week') {
    const weekly = await getWeeklySeries({
      userId: user.id,
      from: query.from,
      to: query.to,
      today,
      timezone: user.timezone,
    });
    sendSuccess(res, weekly);
    return;
  }

  const analytics = await buildAnalytics({
    userId: user.id,
    from: query.from,
    to: query.to,
    today,
    timezone: user.timezone,
  });
  sendSuccess(res, {
    range: analytics.range,
    series: analytics.series,
  });
});

export const categories = asyncHandler(async (req, res) => {
  const user = getUser(req);
  const { from, to } = rangeFromQuery(req);
  const today = localDateString(new Date(), user.timezone);
  const analytics = await buildAnalytics({
    userId: user.id,
    from,
    to,
    today,
    timezone: user.timezone,
  });
  sendSuccess(res, {
    range: analytics.range,
    categories: analytics.categories,
  });
});

export const insights = asyncHandler(async (req, res) => {
  const user = getUser(req);
  const { from, to } = rangeFromQuery(req);
  const today = localDateString(new Date(), user.timezone);
  const analytics = await buildAnalytics({
    userId: user.id,
    from,
    to,
    today,
    timezone: user.timezone,
  });
  sendSuccess(res, {
    range: analytics.range,
    insights: analytics.insights,
    hasData: analytics.hasData,
  });
});

export const daily = asyncHandler(async (req, res) => {
  const user = getUser(req);
  const { date } = req.query as unknown as { date: string };
  const snapshot = await recomputeDay(user.id, date, user.timezone);
  const stored = await DailyStatistics.findOne({ userId: user.id, date });
  sendSuccess(res, { statistics: stored ?? snapshot });
});

export const heatmap = asyncHandler(async (req, res) => {
  const user = getUser(req);
  const { from, to } = rangeFromQuery(req);
  const today = localDateString(new Date(), user.timezone);
  const result = await buildHeatmap({
    userId: user.id,
    from,
    to,
    today,
    timezone: user.timezone,
  });
  sendSuccess(res, result);
});

export const goals = asyncHandler(async (req, res) => {
  const user = getUser(req);
  const { from, to } = rangeFromQuery(req);
  const today = localDateString(new Date(), user.timezone);
  const result = await buildGoalTrends({
    userId: user.id,
    from,
    to,
    today,
    timezone: user.timezone,
  });
  sendSuccess(res, result);
});

export const projects = asyncHandler(async (req, res) => {
  const user = getUser(req);
  const { from, to } = rangeFromQuery(req);
  const today = localDateString(new Date(), user.timezone);
  const result = await buildProjectStats({ userId: user.id, from, to, today });
  sendSuccess(res, { range: { from, to }, projects: result });
});

export const compare = asyncHandler(async (req, res) => {
  const user = getUser(req);
  const query = req.query as unknown as {
    from: string;
    to: string;
    compareFrom: string;
    compareTo: string;
  };
  const today = localDateString(new Date(), user.timezone);
  const result = await compareAnalytics({
    userId: user.id,
    from: query.from,
    to: query.to,
    compareFrom: query.compareFrom,
    compareTo: query.compareTo,
    today,
    timezone: user.timezone,
  });
  sendSuccess(res, result);
});

export const exportAnalytics = asyncHandler(async (req, res) => {
  const user = getUser(req);
  const query = req.query as unknown as {
    from: string;
    to: string;
    format: 'csv' | 'pdf';
  };
  const today = localDateString(new Date(), user.timezone);
  const analytics = await buildAnalytics({
    userId: user.id,
    from: query.from,
    to: query.to,
    today,
    timezone: user.timezone,
  });
  const baseName = `dayline-analytics-${query.from}-to-${query.to}`;
  if (query.format === 'pdf') {
    const pdf = renderTextPdf('DAYLINE Analytics Report', buildAnalyticsPdfLines(analytics));
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${baseName}.pdf"`);
    res.setHeader('Content-Length', String(pdf.length));
    res.send(pdf);
    return;
  }
  const csv = buildAnalyticsCsv(analytics);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${baseName}.csv"`);
  res.send(csv);
});
