<script lang="ts">
  import { weekStartClockMin } from "../../lib/stores";
  import type { ActivityTimelineItem } from "../../lib/types";
  import { formatClockAt } from "../../lib/weekViewModel";

  export let item: ActivityTimelineItem;
  export let onUpdateStart: (item: ActivityTimelineItem, value: string) => void = () => {};
  export let onUpdateEnd: (item: ActivityTimelineItem, value: string) => void = () => {};
  export let onUpdateDurationParts: (item: ActivityTimelineItem, hours: string | number, minutes: string | number) => void = () => {};
</script>

<span class="week-block-times is-editable">
  <input aria-label="Начало" type="time" step="300" value={formatClockAt(item.startAbsMin, $weekStartClockMin)} on:click|stopPropagation on:pointerdown|stopPropagation on:change={(event) => onUpdateStart(item, event.currentTarget.value)}>
  <input aria-label="Конец" type="time" step="300" value={formatClockAt(item.endAbsMin, $weekStartClockMin)} on:click|stopPropagation on:pointerdown|stopPropagation on:change={(event) => onUpdateEnd(item, event.currentTarget.value)}>
</span>
<span class="week-block-duration is-editable">
  <input aria-label="Часы длительности" type="number" min="0" step="1" value={Math.floor((item.endAbsMin - item.startAbsMin) / 60)} on:click|stopPropagation on:pointerdown|stopPropagation on:change={(event) => onUpdateDurationParts(item, event.currentTarget.value, (item.endAbsMin - item.startAbsMin) % 60)}>
  <input aria-label="Минуты длительности" type="number" min="0" max="55" step="5" value={(item.endAbsMin - item.startAbsMin) % 60} on:click|stopPropagation on:pointerdown|stopPropagation on:change={(event) => onUpdateDurationParts(item, Math.floor((item.endAbsMin - item.startAbsMin) / 60), event.currentTarget.value)}>
</span>
