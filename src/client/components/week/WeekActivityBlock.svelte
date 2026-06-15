<script lang="ts">
  import { editMode } from "../../lib/stores";
  import type { Activity, ActivityTimelineItem, RythmState } from "../../lib/types";
  import type { ColumnRow } from "../../lib/weekViewModel";
  import ActivityEditControls from "./ActivityEditControls.svelte";
  import ActivityReadOnly from "./ActivityReadOnly.svelte";
  import CurrentTimeMarker from "./CurrentTimeMarker.svelte";

  type DragMode = "start" | "end" | "move";

  export let state: RythmState;
  export let item: ActivityTimelineItem;
  export let activity: Activity | undefined;
  export let rows: ColumnRow[] = [];
  export let rowIndex = -1;
  export let styleText = "";
  export let currentAbsMin = 0;
  export let isCurrent = false;
  export let showEndTime = true;
  export let compact = false;
  export let hasOverlap = false;
  export let outsideDay = false;
  export let systemSleep = false;
  export let title = "Нет активности";
  export let passItemToClick = true;
  export let showArchived = true;
  export let onBlockClick: (id: string, item?: ActivityTimelineItem, rows?: ColumnRow[], rowIndex?: number, isCurrent?: boolean) => void = () => {};
  export let onBlockKeydown: (event: KeyboardEvent, id: string) => void = () => {};
  export let onOpenItem: (id: string) => void = () => {};
  export let onStartDrag: (event: PointerEvent, item: ActivityTimelineItem, mode: DragMode) => void = () => {};
  export let onUpdateStart: (item: ActivityTimelineItem, value: string) => void = () => {};
  export let onUpdateEnd: (item: ActivityTimelineItem, value: string) => void = () => {};
  export let onUpdateDurationParts: (item: ActivityTimelineItem, hours: string | number, minutes: string | number) => void = () => {};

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
  class:system-sleep={systemSleep}
  class:is-current-activity={isCurrent}
  class="week-block"
  style={styleText}
  on:click={handleClick}
  on:keydown={(event) => onBlockKeydown(event, item.id)}
  on:dblclick|stopPropagation={() => onOpenItem(item.id)}
>
  {#if isCurrent}
    <CurrentTimeMarker {state} {currentAbsMin} from={item.startAbsMin} to={item.endAbsMin} />
  {/if}
  <span class="resize-trigger resize-trigger-start" aria-hidden="true" on:pointerdown={(event) => onStartDrag(event, item, "start")}></span>
  <strong class="week-block-title" on:pointerdown={(event) => onStartDrag(event, item, "move")}>{title}</strong>
  {#if $editMode}
    <ActivityEditControls {state} {item} {onUpdateStart} {onUpdateEnd} {onUpdateDurationParts} />
  {:else}
    <ActivityReadOnly {state} {item} {showEndTime} />
  {/if}
  {#if showArchived && activity?.archived}<small>архив</small>{/if}
  <span class="resize-trigger resize-trigger-end" aria-hidden="true" on:pointerdown={(event) => onStartDrag(event, item, "end")}></span>
</div>
