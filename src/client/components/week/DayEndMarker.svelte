<script lang="ts">
  import { formatClock } from "../../lib/state";
  import type { DayEndTimelineItem, RythmState } from "../../lib/types";

  export let marker: DayEndTimelineItem;
  export let state: RythmState;
  export let onOpen: (id: string) => void = () => {};
</script>

<button type="button" class="day-end" on:click={() => onOpen(marker.id)}>
  <span>{formatClock(marker.atAbsMin, state)}</span>
  Конец дня
</button>
