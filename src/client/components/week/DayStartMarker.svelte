<script lang="ts">
  import { formatClock } from "../../lib/state";
  import type { DayStartTimelineItem, RythmState } from "../../lib/types";

  export let marker: DayStartTimelineItem;
  export let state: RythmState;
  export let onOpen: (id: string) => void = () => {};
</script>

<button type="button" class="day-start" on:click={() => onOpen(marker.id)}>
  <span>{formatClock(marker.atAbsMin, state)}</span>
  Начало дня
</button>
