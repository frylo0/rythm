<script lang="ts">
  import { formatClock } from "../../lib/state";
  import type { RythmState } from "../../lib/types";

  export let currentAbsMin = 0;
  export let from = 0;
  export let to = 0;
  export let state: RythmState;

  $: duration = Math.max(1, to - from);
  $: progress = Math.min(100, Math.max(0, ((currentAbsMin - from) / duration) * 100));
  $: label = `Сейчас ${formatClock(Math.floor(currentAbsMin), state)}`;
</script>

<span class="current-time-marker" style={`top:${progress}%`} aria-label={label}></span>
