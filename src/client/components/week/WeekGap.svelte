<script lang="ts">
  import { editMode } from "../../lib/stores";
  import { durationText } from "../../lib/state";
  import type { RythmState } from "../../lib/types";
  import CurrentTimeMarker from "./CurrentTimeMarker.svelte";

  export let state: RythmState;
  export let from = 0;
  export let to = 0;
  export let styleText = "";
  export let currentAbsMin = 0;
  export let isCurrent = false;
  export let afterDay = false;
  export let onInsertAt: (atAbsMin: number, freeUntilAbsMin: number) => void = () => {};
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
    <CurrentTimeMarker {state} {currentAbsMin} {from} {to} />
  {/if}
  <span>{durationText(to - from)}</span>
</button>
