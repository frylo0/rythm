<script lang="ts">
  import { weekStartClockMin } from "../../lib/stores";
  import { durationText } from "../../lib/state";
  import type { ActivityTimelineItem } from "../../lib/types";
  import { formatClockAt } from "../../lib/weekViewModel";

  export let item: ActivityTimelineItem;
  export let showEndTime = true;
</script>

<span class:has-single-time={!showEndTime} class="week-block-times">
  <span>{formatClockAt(item.startAbsMin, $weekStartClockMin)}</span>
  {#if showEndTime}
    <span>{formatClockAt(item.endAbsMin, $weekStartClockMin)}</span>
  {/if}
</span>
<em class="week-block-duration">{durationText(item.endAbsMin - item.startAbsMin)}</em>
