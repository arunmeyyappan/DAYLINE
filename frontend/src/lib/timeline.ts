import type { CalendarEvent } from '../types';
import { timeToMinutesValue } from './dates';

export const HOUR_HEIGHT = 56;
export const SNAP_MINUTES = 15;

export interface LaidOutEvent {
  event: CalendarEvent;
  lane: number;
  lanes: number;
}

/**
 * Assigns overlap lanes within each cluster of overlapping events so blocks
 * sit side by side in the timeline instead of covering one another.
 */
export function layoutDayEvents(events: CalendarEvent[]): LaidOutEvent[] {
  const sorted = events
    .map((event) => {
      const start = timeToMinutesValue(event.startTime);
      const end = Math.max(start + 15, timeToMinutesValue(event.endTime));
      return { event, start, end };
    })
    .sort((a, b) => a.start - b.start || b.end - a.end);

  const result: LaidOutEvent[] = [];
  let cluster: typeof sorted = [];
  let clusterEnd = -1;

  const flush = () => {
    if (cluster.length === 0) return;
    const laneEnds: number[] = [];
    const placed: Array<{ event: CalendarEvent; lane: number }> = [];
    for (const item of cluster) {
      let lane = laneEnds.findIndex((end) => end <= item.start);
      if (lane === -1) {
        lane = laneEnds.length;
        laneEnds.push(item.end);
      } else {
        laneEnds[lane] = item.end;
      }
      placed.push({ event: item.event, lane });
    }
    const lanes = Math.max(1, laneEnds.length);
    for (const entry of placed) result.push({ ...entry, lanes });
    cluster = [];
    clusterEnd = -1;
  };

  for (const item of sorted) {
    if (cluster.length > 0 && item.start >= clusterEnd) flush();
    cluster.push(item);
    clusterEnd = Math.max(clusterEnd, item.end);
  }
  flush();
  return result;
}
