<script lang="ts">
  import { currentWeekTime } from "../../lib/currentTime";
  import { weekStartClockMin } from "../../lib/stores";
  import { formatClockAt } from "../../lib/weekViewModel";

  export let from = 0;
  export let to = 0;

  $: duration = Math.max(1, to - from);
  $: currentAbsMin = $currentWeekTime.currentAbsMin;
  $: progress = Math.min(100, Math.max(0, ((currentAbsMin - from) / duration) * 100));
  $: label = `Сейчас ${formatClockAt(Math.floor(currentAbsMin), $weekStartClockMin)}`;
</script>

<span class="current-time-marker" style={`top:${progress}%`} aria-label={label}></span>
