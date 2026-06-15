<script lang="ts">
  import { currentWeekTime } from "../../lib/currentTime";
  import { editMode } from "../../lib/stores";
  import { durationText } from "../../lib/state";
  import type { DayColumn } from "../../lib/types";
  import { hasCurrentTime, isCurrentRange } from "../../lib/weekViewModel";
  import CurrentTimeMarker from "./CurrentTimeMarker.svelte";

  export let column: DayColumn;
  export let from = 0;
  export let to = 0;
  export let styleText = "";
  export let afterDay = false;
  export let onInsertAt: (atAbsMin: number, freeUntilAbsMin: number) => void = () => {};

  $: isCurrent = hasCurrentTime(column, $currentWeekTime.todayIndex, $currentWeekTime.currentAbsMin) && isCurrentRange($currentWeekTime.currentAbsMin, from, to);
</script>

<button
  type="button"
  class:is-editable={$editMode}
  class:is-current-gap={isCurrent}
  class:after-day-gap={afterDay}
  class="gap"
  style={styleText}
  on:click={() => onInsertAt(from, to)}
>
  {#if isCurrent}
    <CurrentTimeMarker {from} {to} />
  {/if}
  <span>{durationText(to - from)}</span>
</button>
