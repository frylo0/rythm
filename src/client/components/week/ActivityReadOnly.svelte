<script lang="ts">
  import { durationText, formatClock } from "../../lib/state";
  import type { ActivityTimelineItem, RythmState } from "../../lib/types";

  export let item: ActivityTimelineItem;
  export let state: RythmState;
  export let showEndTime = true;
</script>

<span class:has-single-time={!showEndTime} class="week-block-times">
  <span>{formatClock(item.startAbsMin, state)}</span>
  {#if showEndTime}
    <span>{formatClock(item.endAbsMin, state)}</span>
  {/if}
</span>
<em class="week-block-duration">{durationText(item.endAbsMin - item.startAbsMin)}</em>
