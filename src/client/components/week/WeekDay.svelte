<script lang="ts">
  import { currentWeekTime } from "../../lib/currentTime";
  import { sleepActivityId, smartWeekGrid } from "../../lib/stores";
  import { durationText } from "../../lib/state";
  import type { ActivityTimelineItem, DayColumn } from "../../lib/types";
  import {
    dayEndOffsetStyle,
    dayStartOffsetStyle,
    floatingRowHeightStyle,
    hourRules,
    isSleepItem,
    rowHeightStyle,
    weekUnit
  } from "../../lib/weekViewModel";
  import type { ColumnRow, WeekLayout } from "../../lib/weekViewModel";
  import DayEndMarker from "./DayEndMarker.svelte";
  import DayStartMarker from "./DayStartMarker.svelte";
  import WeekActivityBlock from "./WeekActivityBlock.svelte";
  import WeekGap from "./WeekGap.svelte";

  type DragMode = "start" | "end" | "move";

  export let column: DayColumn;
  export let columnIndex = 0;
  export let rows: ColumnRow[] = [];
  export let afterRows: ColumnRow[] = [];
  export let sleep: ActivityTimelineItem | null = null;
  export let renderLayout: WeekLayout;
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

  $: todayIndex = $currentWeekTime.todayIndex;
</script>

<section class:is-extra={column.extra} class:is-today={column.index === todayIndex && !column.extra} class="day-column" tabindex="-1" aria-current={column.index === todayIndex && !column.extra ? "date" : undefined}>
  <header>
    <strong>{column.label}</strong>
    <span>{column.index === todayIndex && !column.extra ? "сегодня" : durationText(column.end - column.start)}</span>
  </header>
  <div class="day-body" data-column-index={columnIndex} data-start={column.start} data-end={column.end}>
    <div class="day-start-offset" style={dayStartOffsetStyle(column, renderLayout)} aria-hidden="true"></div>
    {#if column.startMarker}
      <DayStartMarker marker={column.startMarker} onOpen={onOpenDayStart} />
    {/if}
    {#each hourRules(column, renderLayout, $smartWeekGrid) as rule (rule.id)}
      <span class="time-rule" style={`top:${weekUnit(rule.topEm)}`} aria-hidden="true"></span>
    {/each}
    {#each rows as row, rowIndex (row.id)}
      {#if row.type === "gap"}
        <WeekGap
          {column}
          from={row.from}
          to={row.to}
          styleText={rowHeightStyle(column, row.from, row.to, renderLayout)}
          onInsertAt={onInsertAt}
        />
      {:else}
        {@const item = row.item}
        <WeekActivityBlock
          {item}
          {column}
          {renderLayout}
          {rows}
          {rowIndex}
          {endTimeOverrides}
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
      <DayEndMarker marker={column.marker} onOpen={onOpenDayEnd} />
    {/if}
    {#each afterRows as row, rowIndex (row.id)}
      {#if row.type === "gap"}
        <WeekGap
          {column}
          from={row.from}
          to={row.to}
          styleText={floatingRowHeightStyle(row.from, row.to, renderLayout)}
          afterDay={true}
          onInsertAt={onInsertAt}
        />
      {:else}
        {@const item = row.item}
        <WeekActivityBlock
          {item}
          {column}
          {renderLayout}
          styleMode="floating"
          rows={afterRows}
          {rowIndex}
          {endTimeOverrides}
          markSystemSleep={isSleepItem(item, $sleepActivityId)}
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
      <WeekActivityBlock
        item={sleep}
        {column}
        {renderLayout}
        styleMode="decorative"
        rows={[]}
        rowIndex={-1}
        {endTimeOverrides}
        markSystemSleep={true}
        showCurrentMarker={false}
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
