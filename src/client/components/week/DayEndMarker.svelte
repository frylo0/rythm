<script lang="ts">
  import { weekStartClockMin } from "../../lib/stores";
  import type { DayEndTimelineItem } from "../../lib/types";
  import { formatClockAt } from "../../lib/weekViewModel";

  export let marker: DayEndTimelineItem;
  export let onOpen: (id: string) => void = () => {};

</script>

<button type="button" class="day-end" on:click={() => onOpen(marker.id)}>
  <span>{formatClockAt(marker.atAbsMin, $weekStartClockMin)}</span>
  Конец дня
</button>
