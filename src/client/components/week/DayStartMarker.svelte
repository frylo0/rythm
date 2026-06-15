<script lang="ts">
  import { weekStartClockMin } from "../../lib/stores";
  import type { DayStartTimelineItem } from "../../lib/types";
  import { formatClockAt } from "../../lib/weekViewModel";

  export let marker: DayStartTimelineItem;
  export let onOpen: (id: string) => void = () => {};

</script>

<button type="button" class="day-start" on:click={() => onOpen(marker.id)}>
  <span>{formatClockAt(marker.atAbsMin, $weekStartClockMin)}</span>
  Начало дня
</button>
