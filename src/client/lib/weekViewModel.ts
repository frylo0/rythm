import type { Activity, ActivityTimelineItem, DayColumn, RythmSettings, RythmState, TimelineItem } from "./types";
import {
  blocksInColumn,
  colorWithAlpha,
  DAY_MIN,
  durationText,
  formatClock,
  safeColor,
  sleepAfterColumn,
  textColor,
  WEEK_MIN
} from "./state";
import {
  EMPTY_WEEK_LAYOUT,
  absMinuteFromAxis,
  createWeekLayout as createWeekLayoutModel,
  dayOffsetsEm,
  describeWeekLayout,
  projectAbsMinute,
  rangeHeightEm
} from "./weekLayout.mjs";

export const ROOT_FONT_PX = 16;
export const MIN_GAP_HEIGHT_EM = 20 / ROOT_FONT_PX;
export const MIN_VIEW_BLOCK_HEIGHT_EM = 30 / ROOT_FONT_PX;
export const MIN_EDIT_BLOCK_HEIGHT_EM = 44 / ROOT_FONT_PX;
export const CURRENT_TIME_FOCUS_AFTER_MS = 5 * 60_000;

export type WeekLayout = {
  step: number;
  baseSlotEm: number;
  fallbackTimeMin?: number;
  pointsMin: number[];
  segmentHeightsEm: number[];
  cumulativeEm: number[];
  smart: boolean;
  strategy: string;
};

export type TimeRule = {
  id: string;
  topEm: number;
};

export type ColumnRow =
  | { type: "gap"; id: string; from: number; to: number }
  | { type: "block"; id: string; item: ActivityTimelineItem };

type WeekMapPoint = {
  label: string;
  atAbsMin: number;
  durationMin?: number;
  yPx: number;
  yEm: number;
};

type WeekMapDay = {
  column: DayColumn;
  startOffsetPx: number;
  startOffsetEm: number;
  endOffsetPx: number;
  endOffsetEm: number;
  points: WeekMapPoint[];
};

type WeekMapSegment = {
  fromAxisMin: number;
  toAxisMin: number;
  durationMin: number;
  yPx: number;
  yEm: number;
  heightPx: number;
  heightEm: number;
};

export function emptyWeekLayout(): WeekLayout {
  return { ...EMPTY_WEEK_LAYOUT } as WeekLayout;
}

export function currentWeekdayIndex(date: Date): number {
  return (date.getDay() + 6) % 7;
}

export function formatClockAt(absMin: number, weekStartClockMin = 0): string {
  const clock = ((weekStartClockMin + absMin) % DAY_MIN + DAY_MIN) % DAY_MIN;
  const hours = Math.floor(clock / 60);
  const minutes = Math.floor(clock % 60);
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

export function currentScenarioMinute(date: Date, weekStartClockMin: number, todayIndex: number): number {
  const clock = date.getHours() * 60 + date.getMinutes() + date.getSeconds() / 60 + date.getMilliseconds() / 60_000;
  const weekStart = weekStartClockMin || 0;
  const dayMinute = ((clock - weekStart) % DAY_MIN + DAY_MIN) % DAY_MIN;
  return todayIndex * DAY_MIN + dayMinute;
}

export function hasCurrentTime(column: DayColumn, todayIndex: number, currentAbsMin: number): boolean {
  return !column.extra && column.index === todayIndex && currentAbsMin >= column.start && currentAbsMin <= column.end;
}

export function isCurrentRange(currentAbsMin: number, from: number, to: number): boolean {
  return currentAbsMin >= from && currentAbsMin < to;
}

export function isCurrentActivity(currentAbsMin: number, item: ActivityTimelineItem): boolean {
  return isCurrentRange(currentAbsMin, item.startAbsMin, item.endAbsMin);
}

export function weekUnit(value: number): string {
  return value === 0 ? "0px" : `calc(var(--week-unit) * ${value})`;
}

export function blockMinHeightEm(editing: boolean): number {
  return editing ? MIN_EDIT_BLOCK_HEIGHT_EM : MIN_VIEW_BLOCK_HEIGHT_EM;
}

export function createWeekLayout(dayColumns: DayColumn[], columnRowsList: ColumnRow[][], editing: boolean, settings: RythmSettings): WeekLayout {
  return createWeekLayoutModel({
    columns: dayColumns,
    rowsByColumn: columnRowsList,
    step: 5,
    baseSlotEm: Math.max(0.01, Number(settings.pxPer5Min || 2) / ROOT_FONT_PX),
    minSegmentHeightEm: blockMinHeightEm(editing),
    smart: settings.smartWeekGrid !== false,
    strategy: settings.weekLayoutStrategy
  }) as WeekLayout;
}

export function projectionEm(column: DayColumn, atAbsMin: number, layout: WeekLayout): number {
  return projectAbsMinute(column, atAbsMin, layout);
}

export function rowHeightEm(column: DayColumn, from: number, to: number, minHeightEm: number, layout: WeekLayout): number {
  return rangeHeightEm(column, from, to, layout, minHeightEm);
}

export function rowHeightStyle(column: DayColumn, from: number, to: number, layout: WeekLayout, minHeightEm = MIN_GAP_HEIGHT_EM): string {
  const height = rowHeightEm(column, from, to, minHeightEm, layout);
  const minHeight = layout.smart ? 0 : minHeightEm;
  return `height:${weekUnit(height)};min-height:${weekUnit(minHeight)}`;
}

export function dayStartOffsetStyle(column: DayColumn, layout: WeekLayout): string {
  return `height:${weekUnit(dayOffsetsEm(column, layout).startOffset)}`;
}

export function dayEndOffsetStyle(column: DayColumn, layout: WeekLayout): string {
  return `height:${weekUnit(dayOffsetsEm(column, layout).endOffset)}`;
}

export function hourRules(column: DayColumn, layout: WeekLayout, smartWeekGrid: boolean): TimeRule[] {
  if (smartWeekGrid === false) return [];
  const firstHour = Math.ceil(column.start / 60) * 60;
  const rules: TimeRule[] = [];
  for (let at = firstHour; at < column.end; at += 60) {
    if (at <= column.start) continue;
    rules.push({ id: `${column.index}-${at}`, topEm: 0.5 + projectionEm(column, at, layout) });
  }
  return rules;
}

export function blockStyle(column: DayColumn, activity: Activity | undefined, item: ActivityTimelineItem, editing: boolean, layout: WeekLayout): string {
  const color = safeColor(activity ? activity.color : "#e5e7eb");
  const background = colorWithAlpha(color, activity?.opacity ?? 1);
  return `${rowHeightStyle(column, item.startAbsMin, item.endAbsMin, layout, blockMinHeightEm(editing))};--block-bg:${background};--block-ink:${color};--block-text:${textColor(color)}`;
}

export function floatingRowHeightStyle(from: number, to: number, layout: WeekLayout, minHeightEm = MIN_GAP_HEIGHT_EM): string {
  const durationSlots = Math.max(1, (to - from) / layout.step);
  const height = Math.max(minHeightEm, durationSlots * layout.baseSlotEm);
  return `height:${weekUnit(height)};min-height:${weekUnit(minHeightEm)}`;
}

export function floatingBlockStyle(activity: Activity | undefined, item: ActivityTimelineItem, editing: boolean, layout: WeekLayout): string {
  const color = safeColor(activity ? activity.color : "#e5e7eb");
  const background = colorWithAlpha(color, activity?.opacity ?? 1);
  return `${floatingRowHeightStyle(item.startAbsMin, item.endAbsMin, layout, blockMinHeightEm(editing))};--block-bg:${background};--block-ink:${color};--block-text:${textColor(color)}`;
}

export function decorativeBlockStyle(activity: Activity | undefined, editing: boolean): string {
  const color = safeColor(activity ? activity.color : "#e5e7eb");
  const background = colorWithAlpha(color, activity?.opacity ?? 1);
  const minHeight = blockMinHeightEm(editing);
  return `height:${weekUnit(minHeight)};min-height:${weekUnit(minHeight)};--block-bg:${background};--block-ink:${color};--block-text:${textColor(color)}`;
}

export function isCompact(item: ActivityTimelineItem): boolean {
  return item.endAbsMin - item.startAbsMin <= 15;
}

export function shouldShowEndTime(overrides: Record<string, boolean>, rows: ColumnRow[], rowIndex: number, item: ActivityTimelineItem, isCurrent = false): boolean {
  const override = overrides[item.id];
  if (override != null) return override;
  return defaultShowEndTime(rows, rowIndex, item, isCurrent);
}

export function defaultShowEndTime(rows: ColumnRow[], rowIndex: number, item: ActivityTimelineItem, isCurrent = false): boolean {
  return isCurrent || !hasAttachedNextBlock(rows, rowIndex, item);
}

export function hasAttachedNextBlock(rows: ColumnRow[], rowIndex: number, item: ActivityTimelineItem): boolean {
  const itemIndex = rows[rowIndex]?.type === "block" && rows[rowIndex].item.id === item.id
    ? rowIndex
    : rows.findIndex((row) => row.type === "block" && row.item.id === item.id);
  if (itemIndex < 0) return false;
  const next = rows[itemIndex + 1];
  return next?.type === "block" && next.item.startAbsMin === item.endAbsMin;
}

export function itemOverlaps(item: ActivityTimelineItem, timeline: TimelineItem[]): boolean {
  return timeline.some((entry) =>
    entry.type === "activity" &&
    entry.id !== item.id &&
    item.startAbsMin < entry.endAbsMin &&
    item.endAbsMin > entry.startAbsMin
  );
}

export function isSleepItem(item: ActivityTimelineItem, sleepActivityId: string | null | undefined): boolean {
  return item.systemRole === "sleep" || item.activityId === sleepActivityId;
}

export function isOutsideDay(item: ActivityTimelineItem, column: DayColumn, sleepActivityId: string | null | undefined): boolean {
  return !isSleepItem(item, sleepActivityId) && (item.startAbsMin < column.start || item.endAbsMin > column.end);
}

export function nextColumnStart(columns: DayColumn[], columnIndex: number): number {
  return columns[columnIndex + 1]?.start ?? ((columns[0]?.start ?? 0) + WEEK_MIN);
}

export function blocksAfterDayEnd(column: DayColumn, columnIndex: number, columns: DayColumn[], state: RythmState): ActivityTimelineItem[] {
  if (!column.marker) return [];
  const gapEnd = nextColumnStart(columns, columnIndex);
  return (state.timeline || [])
    .filter((item): item is ActivityTimelineItem =>
      item.type === "activity" &&
      !isSleepItem(item, state.settings.sleepActivityId) &&
      item.startAbsMin >= column.end &&
      item.startAbsMin < gapEnd
    )
    .slice()
    .sort((a, b) => a.startAbsMin - b.startAbsMin || a.endAbsMin - b.endAbsMin);
}

export function columnRows(column: DayColumn, state: RythmState): ColumnRow[] {
  const rows: ColumnRow[] = [];
  let cursor = column.start;
  blocksInColumn(state, column).forEach((item) => {
    if (item.startAbsMin > cursor) {
      rows.push({ type: "gap", id: `gap-${column.index}-${cursor}`, from: cursor, to: item.startAbsMin });
    }
    rows.push({ type: "block", id: item.id, item });
    cursor = Math.max(cursor, item.endAbsMin);
  });
  if (column.end > cursor) {
    rows.push({ type: "gap", id: `gap-${column.index}-${cursor}`, from: cursor, to: column.end });
  }
  return rows;
}

export function columnAfterRows(column: DayColumn, columnIndex: number, columns: DayColumn[], state: RythmState): ColumnRow[] {
  const items = [
    ...blocksAfterDayEnd(column, columnIndex, columns, state)
  ].sort((a, b) => a.startAbsMin - b.startAbsMin || a.endAbsMin - b.endAbsMin);
  const rows: ColumnRow[] = [];
  let cursor = column.end;
  items.forEach((item) => {
    if (item.startAbsMin > cursor) {
      rows.push({ type: "gap", id: `after-gap-${column.index}-${cursor}`, from: cursor, to: item.startAbsMin });
    }
    rows.push({ type: "block", id: `after-${item.id}`, item });
    cursor = Math.max(cursor, item.endAbsMin);
  });
  return rows;
}

export function sleepAfter(column: DayColumn, state: RythmState): ActivityTimelineItem | null {
  return sleepAfterColumn(state, column);
}

function layoutClock(column: DayColumn, axisMin: number, layout: WeekLayout, state: RythmState): string {
  return formatClock(absMinuteFromAxis(column, axisMin, layout), state);
}

export function logWeekMap(dayColumns: DayColumn[], columnRowsList: ColumnRow[][], layout: WeekLayout, state: RythmState): void {
  if (typeof console === "undefined") return;
  const description = describeWeekLayout(dayColumns, columnRowsList, layout);
  console.groupCollapsed(`[rythm] Week map: ${description.smart ? description.strategy : "uniform"}, fbt ${Math.round(description.fallbackTimeMin)}м, height ${description.heightPx.toFixed(1)}px / ${description.heightEm.toFixed(2)}em`);
  (description.days as WeekMapDay[]).forEach((day) => {
    const column = day.column;
    console.groupCollapsed(`${column.label}: ${formatClock(column.start, state)} -> ${formatClock(column.end, state)}, top ${day.startOffsetPx.toFixed(1)}px / ${day.startOffsetEm.toFixed(2)}em, bottom ${day.endOffsetPx.toFixed(1)}px / ${day.endOffsetEm.toFixed(2)}em`);
    console.table(day.points.map((point: WeekMapPoint) => ({
      point: point.label,
      time: formatClock(point.atAbsMin, state),
      absMin: point.atAbsMin,
      duration: point.durationMin == null ? "" : durationText(point.durationMin),
      yPx: point.yPx.toFixed(1),
      yEm: point.yEm.toFixed(2)
    })));
    console.groupEnd();
  });
  console.table((description.segments as WeekMapSegment[]).map((segment) => ({
    from: layoutClock(dayColumns[0], segment.fromAxisMin, layout, state),
    to: layoutClock(dayColumns[0], segment.toAxisMin, layout, state),
    durationMin: segment.durationMin,
    yPx: segment.yPx.toFixed(1),
    yEm: segment.yEm.toFixed(2),
    heightPx: segment.heightPx.toFixed(1),
    heightEm: segment.heightEm.toFixed(2)
  })));
  console.groupEnd();
}
