<script lang="ts">
  import { currentWeekTime } from "../../lib/currentTime";
  import { activityLookup, editMode, sleepActivityId, timelineItems } from "../../lib/stores";
  import type { ActivityTimelineItem, DayColumn } from "../../lib/types";
  import {
    blockStyle,
    decorativeBlockStyle,
    floatingBlockStyle,
    isCompact,
    isCurrentActivity,
    isOutsideDay,
    isSleepItem,
    itemOverlaps,
    shouldShowEndTime
  } from "../../lib/weekViewModel";
  import type { ColumnRow, WeekLayout } from "../../lib/weekViewModel";
  import ActivityEditControls from "./ActivityEditControls.svelte";
  import ActivityReadOnly from "./ActivityReadOnly.svelte";
  import CurrentTimeMarker from "./CurrentTimeMarker.svelte";

  type DragMode = "start" | "end" | "move";
  type StyleMode = "normal" | "floating" | "decorative";

  export let item: ActivityTimelineItem;
  export let column: DayColumn | null = null;
  export let renderLayout: WeekLayout;
  export let styleMode: StyleMode = "normal";
  export let rows: ColumnRow[] = [];
  export let rowIndex = -1;
  export let endTimeOverrides: Record<string, boolean> = {};
  export let markSystemSleep = false;
  export let showCurrentMarker = true;
  export let passItemToClick = true;
  export let showArchived = true;
  export let onBlockClick: (id: string, item?: ActivityTimelineItem, rows?: ColumnRow[], rowIndex?: number, isCurrent?: boolean) => void = () => {};
  export let onBlockKeydown: (event: KeyboardEvent, id: string) => void = () => {};
  export let onOpenItem: (id: string) => void = () => {};
  export let onStartDrag: (event: PointerEvent, item: ActivityTimelineItem, mode: DragMode) => void = () => {};
  export let onUpdateStart: (item: ActivityTimelineItem, value: string) => void = () => {};
  export let onUpdateEnd: (item: ActivityTimelineItem, value: string) => void = () => {};
  export let onUpdateDurationParts: (item: ActivityTimelineItem, hours: string | number, minutes: string | number) => void = () => {};

  $: activity = $activityLookup.get(item.activityId);
  $: sleepLike = isSleepItem(item, $sleepActivityId);
  $: title = activity ? activity.name : (sleepLike ? "Сон" : "Нет активности");
  $: currentAbsMin = $currentWeekTime.currentAbsMin;
  $: isCurrent = showCurrentMarker && isCurrentActivity(currentAbsMin, item);
  $: showEndTime = shouldShowEndTime(endTimeOverrides, rows, rowIndex, item, isCurrent);
  $: compact = isCompact(item);
  $: checkPlacement = styleMode !== "decorative";
  $: hasOverlap = checkPlacement && itemOverlaps(item, $timelineItems);
  $: outsideDay = checkPlacement && column ? isOutsideDay(item, column, $sleepActivityId) : false;
  $: styleText = styleMode === "decorative"
    ? decorativeBlockStyle(activity, $editMode)
    : styleMode === "floating"
      ? floatingBlockStyle(activity, item, $editMode, renderLayout)
      : column
        ? blockStyle(column, activity, item, $editMode, renderLayout)
        : "";

  function handleClick(): void {
    if (passItemToClick) {
      onBlockClick(item.id, item, rows, rowIndex, isCurrent);
      return;
    }
    onBlockClick(item.id);
  }
</script>

<div
  role="button"
  tabindex="0"
  class:is-editing={$editMode}
  class:is-compact={compact}
  class:has-overlap={hasOverlap}
  class:is-outside-day={outsideDay}
  class:system-sleep={markSystemSleep}
  class:is-current-activity={isCurrent}
  class="week-block"
  style={styleText}
  on:click={handleClick}
  on:keydown={(event) => onBlockKeydown(event, item.id)}
  on:dblclick|stopPropagation={() => onOpenItem(item.id)}
>
  {#if isCurrent}
    <CurrentTimeMarker from={item.startAbsMin} to={item.endAbsMin} />
  {/if}
  <span class="resize-trigger resize-trigger-start" aria-hidden="true" on:pointerdown={(event) => onStartDrag(event, item, "start")}></span>
  <strong class="week-block-title" on:pointerdown={(event) => onStartDrag(event, item, "move")}>{title}</strong>
  {#if $editMode}
    <ActivityEditControls {item} {onUpdateStart} {onUpdateEnd} {onUpdateDurationParts} />
  {:else}
    <ActivityReadOnly {item} {showEndTime} />
  {/if}
  {#if showArchived && activity?.archived}<small>архив</small>{/if}
  <span class="resize-trigger resize-trigger-end" aria-hidden="true" on:pointerdown={(event) => onStartDrag(event, item, "end")}></span>
</div>
