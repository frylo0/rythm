<script lang="ts">
  import { editMode } from "../../lib/stores";
  import { durationText, formatClock } from "../../lib/state";
  import type { Activity, ActivityTimelineItem, DayColumn, RythmState } from "../../lib/types";
  import {
    blockStyle,
    dayEndOffsetStyle,
    dayStartOffsetStyle,
    decorativeBlockStyle,
    floatingBlockStyle,
    floatingRowHeightStyle,
    hasCurrentTime,
    hourRules,
    isCompact,
    isCurrentActivity,
    isCurrentRange,
    isOutsideDay,
    isSleepItem,
    itemOverlaps,
    rowHeightStyle,
    shouldShowEndTime,
    weekUnit
  } from "../../lib/weekViewModel";
  import type { ColumnRow, WeekLayout } from "../../lib/weekViewModel";
  import DayEndMarker from "./DayEndMarker.svelte";
  import DayStartMarker from "./DayStartMarker.svelte";
  import WeekActivityBlock from "./WeekActivityBlock.svelte";
  import WeekGap from "./WeekGap.svelte";

  type DragMode = "start" | "end" | "move";

  export let state: RythmState;
  export let column: DayColumn;
  export let columnIndex = 0;
  export let rows: ColumnRow[] = [];
  export let afterRows: ColumnRow[] = [];
  export let sleep: ActivityTimelineItem | null = null;
  export let activities: Map<string, Activity> = new Map();
  export let renderLayout: WeekLayout;
  export let todayIndex = 0;
  export let currentAbsMin = 0;
  export let endTimeOverrides: Record<string, boolean> = {};
  export let onInsertAt: (atAbsMin: number, freeUntilAbsMin: number) => void = () => {};
  export let onOpenItem: (id: string) => void = () => {};
  export let onOpenDayEnd: (id: string) => void = () => {};
  export let onOpenDayStart: (id: string) => void = () => {};
  export let onBlockClick: (id: string, item?: ActivityTimelineItem, rows?: ColumnRow[], rowIndex?: number, isCurrent?: boolean) => void = () => {};
  export let onBlockKeydown: (event: KeyboardEvent, id: string) => void = () => {};
  export let onStartDrag: (event: PointerEvent, item: ActivityTimelineItem, mode: DragMode) => void = () => {};
  export let onUpdateStart: (item: ActivityTimelineItem, value: string) => void = () => {};
  export let onUpdateEnd: (item: ActivityTimelineItem, value: string) => void = () => {};
  export let onUpdateDurationParts: (item: ActivityTimelineItem, hours: string | number, minutes: string | number) => void = () => {};
</script>

<section class:is-extra={column.extra} class:is-today={column.index === todayIndex && !column.extra} class="day-column" tabindex="-1" aria-current={column.index === todayIndex && !column.extra ? "date" : undefined}>
  <header>
    <strong>{column.label}</strong>
    <span>{column.index === todayIndex && !column.extra ? "сегодня" : durationText(column.end - column.start)}</span>
  </header>
  <div class="day-body" data-column-index={columnIndex} data-start={column.start} data-end={column.end}>
    <div class="day-start-offset" style={dayStartOffsetStyle(column, renderLayout)} aria-hidden="true"></div>
    {#if column.startMarker}
      <DayStartMarker marker={column.startMarker} {state} onOpen={onOpenDayStart} />
    {/if}
    {#each hourRules(column, renderLayout, state) as rule (rule.id)}
      <span class="time-rule" style={`top:${weekUnit(rule.topEm)}`} aria-hidden="true"></span>
    {/each}
    {#each rows as row, rowIndex (row.id)}
      {#if row.type === "gap"}
        {@const isCurrent = hasCurrentTime(column, todayIndex, currentAbsMin) && isCurrentRange(currentAbsMin, row.from, row.to)}
        <WeekGap
          {state}
          from={row.from}
          to={row.to}
          styleText={rowHeightStyle(column, row.from, row.to, renderLayout)}
          {currentAbsMin}
          {isCurrent}
          onInsertAt={onInsertAt}
        />
      {:else}
        {@const item = row.item}
        {@const activity = activities.get(item.activityId)}
        {@const isCurrent = isCurrentActivity(currentAbsMin, item)}
        {@const showEndTime = shouldShowEndTime(endTimeOverrides, rows, rowIndex, item, isCurrent)}
        <WeekActivityBlock
          {state}
          {item}
          {activity}
          {rows}
          {rowIndex}
          styleText={blockStyle(column, activity, item, $editMode, renderLayout)}
          {currentAbsMin}
          {isCurrent}
          {showEndTime}
          compact={isCompact(item)}
          hasOverlap={itemOverlaps(item, state)}
          outsideDay={isOutsideDay(item, column, state)}
          title={activity ? activity.name : "Нет активности"}
          {onBlockClick}
          {onBlockKeydown}
          {onOpenItem}
          {onStartDrag}
          {onUpdateStart}
          {onUpdateEnd}
          {onUpdateDurationParts}
        />
      {/if}
    {/each}
    {#if column.marker}
      <DayEndMarker marker={column.marker} {state} onOpen={onOpenDayEnd} />
    {/if}
    {#each afterRows as row, rowIndex (row.id)}
      {#if row.type === "gap"}
        {@const isCurrent = hasCurrentTime(column, todayIndex, currentAbsMin) && isCurrentRange(currentAbsMin, row.from, row.to)}
        <WeekGap
          {state}
          from={row.from}
          to={row.to}
          styleText={floatingRowHeightStyle(row.from, row.to, renderLayout)}
          {currentAbsMin}
          {isCurrent}
          afterDay={true}
          onInsertAt={onInsertAt}
        />
      {:else}
        {@const item = row.item}
        {@const activity = activities.get(item.activityId)}
        {@const isCurrent = isCurrentActivity(currentAbsMin, item)}
        {@const showEndTime = shouldShowEndTime(endTimeOverrides, afterRows, rowIndex, item, isCurrent)}
        <WeekActivityBlock
          {state}
          {item}
          {activity}
          rows={afterRows}
          {rowIndex}
          styleText={floatingBlockStyle(activity, item, $editMode, renderLayout)}
          {currentAbsMin}
          {isCurrent}
          {showEndTime}
          compact={isCompact(item)}
          hasOverlap={itemOverlaps(item, state)}
          outsideDay={isOutsideDay(item, column, state)}
          systemSleep={isSleepItem(item, state)}
          title={activity ? activity.name : (isSleepItem(item, state) ? "Сон" : "Нет активности")}
          {onBlockClick}
          {onBlockKeydown}
          {onOpenItem}
          {onStartDrag}
          {onUpdateStart}
          {onUpdateEnd}
          {onUpdateDurationParts}
        />
      {/if}
    {/each}
    <div class="day-end-offset" style={dayEndOffsetStyle(column, renderLayout)} aria-hidden="true"></div>
    {#if sleep}
      {@const activity = activities.get(sleep.activityId)}
      <WeekActivityBlock
        {state}
        item={sleep}
        {activity}
        rows={[]}
        rowIndex={-1}
        styleText={decorativeBlockStyle(activity, $editMode)}
        currentAbsMin={0}
        isCurrent={false}
        showEndTime={true}
        compact={isCompact(sleep)}
        systemSleep={true}
        title={activity ? activity.name : "Сон"}
        passItemToClick={false}
        showArchived={false}
        {onBlockClick}
        {onBlockKeydown}
        {onOpenItem}
        {onStartDrag}
        {onUpdateStart}
        {onUpdateEnd}
        {onUpdateDurationParts}
      />
    {/if}
  </div>
</section>
