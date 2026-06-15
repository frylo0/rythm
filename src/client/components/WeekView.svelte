<script lang="ts">
  import { onMount, tick } from "svelte";
  import { get } from "svelte/store";
  import WeekDay from "./week/WeekDay.svelte";
  import { activityLookup, appState, editMode, mobileWeekScale, mutateState, selectedActivityId, selectedSystem, showToast, timeStepMin } from "../lib/stores";
  import { clampToStep, DAY_MIN, dayColumns, now, parseClock, uid, validateState } from "../lib/state";
  import { minuteFromY } from "../lib/weekLayout.mjs";
  import { columnAfterRows, columnRows, createWeekLayout, CURRENT_TIME_FOCUS_AFTER_MS, defaultShowEndTime, emptyWeekLayout, hasAttachedNextBlock, logWeekMap, projectionEm, ROOT_FONT_PX, sleepAfter, weekUnit } from "../lib/weekViewModel";
  import type { ActivityTimelineItem, DayColumn, DayEndTimelineItem, DayStartTimelineItem, RythmState } from "../lib/types";
  import type { ColumnRow, WeekLayout } from "../lib/weekViewModel";

  export let onOpenItem: (id: string) => void = () => {};
  export let onOpenDraftItem: (draft: { activityId: string; startAbsMin: number; endAbsMin: number; replaceItemId?: string }) => void = () => {};
  export let onOpenDayEnd: (id: string) => void = () => {};
  export let onOpenDayStart: (id: string) => void = () => {};

  type DragMode = "start" | "end" | "move";

  type DragState = {
    id: string;
    mode: DragMode;
    pointerId: number;
    pointerStartY: number;
    itemStart: number;
    itemEnd: number;
    duration: number;
    pointerOffsetMin: number;
    pointerOffsetEm: number;
    columnIndex: number;
    columnStart: number;
    columnEnd: number;
    layout: WeekLayout;
    target: HTMLElement;
    scrollContainer: HTMLElement | null;
    scrollStartTop: number;
    windowScrollStartY: number;
  };

  let lastTap = { id: "", at: 0 };
  let suppressClickUntil = 0;
  let endTimeOverrides: Record<string, boolean> = {};
  let weekLayout: WeekLayout = emptyWeekLayout();
  let drag: DragState | null = null;
  let state: RythmState | null = null;

  $: state = isLoadedState($appState) ? $appState : null;
  $: columns = state ? dayColumns(state) : [];
  $: rowsByColumn = state ? columns.map((column) => columnRows(column, state!)) : [];
  $: afterRowsByColumn = state ? columns.map((column, columnIndex) => columnAfterRows(column, columnIndex, columns, state!)) : [];
  $: sleepsByColumn = state ? columns.map((column) => sleepAfter(column, state!)) : [];
  $: if (!drag && state) weekLayout = createWeekLayout(columns, rowsByColumn, $editMode, state.settings);
  $: renderLayout = drag?.layout || weekLayout;
  $: if (state?.settings.weekMapLogging && !drag) logWeekMap(columns, rowsByColumn, weekLayout, state);
  $: warnings = state ? validateState(state) : [];
  $: visibleWarnings = warnings.filter((warning) =>
    warning !== "Есть пересечения активностей." &&
    (!$editMode || warning !== "Есть активность, пересекающая системный конец дня.")
  );

  function timeStep(): number {
    return $timeStepMin;
  }

  function isLoadedState(value: RythmState | null | undefined): value is RythmState {
    return Boolean(value && value.settings && Array.isArray(value.activities) && Array.isArray(value.timeline));
  }

  async function focusToday(): Promise<void> {
    await tick();
    const today = document.querySelector<HTMLElement>(".day-column.is-today");
    if (!today) return;
    today.focus({ preventScroll: true });
    const scroll = today.closest<HTMLElement>(".week-scroll");
    const target = today.querySelector<HTMLElement>(".current-time-marker") || today;
    if (!scroll) {
      target.scrollIntoView({ block: "center", inline: "center" });
      return;
    }
    const scrollRect = scroll.getBoundingClientRect();
    const todayRect = today.getBoundingClientRect();
    const targetRect = target.getBoundingClientRect();
    const left = scroll.scrollLeft + todayRect.left - scrollRect.left - (scroll.clientWidth - todayRect.width) / 2;
    const top = scroll.scrollTop + targetRect.top - scrollRect.top - (scroll.clientHeight - targetRect.height) / 2;
    scroll.scrollTo({ left: Math.max(0, left), top: Math.max(0, top), behavior: "smooth" });
  }

  onMount(() => {
    let inactiveSince: number | null = null;
    let shouldFocusOnReturn = false;
    let returnFocusTimer: number | undefined;

    const clearReturnFocusTimer = () => {
      if (returnFocusTimer == null) return;
      window.clearTimeout(returnFocusTimer);
      returnFocusTimer = undefined;
    };

    const markInactive = () => {
      inactiveSince ??= Date.now();
      clearReturnFocusTimer();
      returnFocusTimer = window.setTimeout(() => {
        shouldFocusOnReturn = true;
      }, CURRENT_TIME_FOCUS_AFTER_MS);
    };

    const handleReturn = () => {
      const awayFor = inactiveSince == null ? 0 : Date.now() - inactiveSince;
      const focusAfterReturn = shouldFocusOnReturn || awayFor >= CURRENT_TIME_FOCUS_AFTER_MS;
      inactiveSince = null;
      shouldFocusOnReturn = false;
      clearReturnFocusTimer();
      if (focusAfterReturn) void focusToday();
    };

    const onVisible = () => {
      if (document.visibilityState === "visible") {
        handleReturn();
      } else {
        markInactive();
      }
    };

    window.addEventListener("focus", handleReturn);
    window.addEventListener("blur", markInactive);
    window.addEventListener("online", handleReturn);
    window.addEventListener("pageshow", handleReturn);
    window.addEventListener("pagehide", markInactive);
    document.addEventListener("visibilitychange", onVisible);
    document.addEventListener("focusin", handleReturn);
    document.addEventListener("pointerdown", handleReturn);
    document.addEventListener("freeze", markInactive);
    document.addEventListener("resume", handleReturn);
    void focusToday();

    return () => {
      clearReturnFocusTimer();
      window.removeEventListener("focus", handleReturn);
      window.removeEventListener("blur", markInactive);
      window.removeEventListener("online", handleReturn);
      window.removeEventListener("pageshow", handleReturn);
      window.removeEventListener("pagehide", markInactive);
      document.removeEventListener("visibilitychange", onVisible);
      document.removeEventListener("focusin", handleReturn);
      document.removeEventListener("pointerdown", handleReturn);
      document.removeEventListener("freeze", markInactive);
      document.removeEventListener("resume", handleReturn);
    };
  });

  function insertAt(atAbsMin: number, freeUntilAbsMin: number): void {
    if (!$editMode) {
      showToast("Включите режим редактирования.");
      return;
    }
    if ($selectedSystem === "dayEnd") {
      addDayEndAt(atAbsMin);
      return;
    }
    if ($selectedSystem === "dayStart") {
      addDayStartAt(atAbsMin);
      return;
    }
    if (!$selectedActivityId) return;
    const current = get(appState);
    if (!current) return;
    const activity = get(activityLookup).get($selectedActivityId);
    if (!activity) return;
    const step = current.settings.timeStepMin || 5;
    const startAbsMin = clampToStep(atAbsMin, step);
    const defaultDuration = Math.max(step, clampToStep(activity.defaultDurationMin, step));
    const freeDuration = Number.isFinite(freeUntilAbsMin) ? Math.max(0, freeUntilAbsMin - startAbsMin) : defaultDuration;
    const freeDurationByStep = Math.floor(freeDuration / step) * step;
    const duration = Math.max(step, Number.isFinite(freeUntilAbsMin) ? Math.min(defaultDuration, freeDurationByStep || defaultDuration) : defaultDuration);
    if (duration < step) {
      showToast("В этом промежутке меньше 5 минут.");
      return;
    }
    const endAbsMin = startAbsMin + duration;
    selectedActivityId.set(null);
    selectedSystem.set(null);
    onOpenDraftItem({ activityId: activity.id, startAbsMin, endAbsMin });
  }

  function addDayEndAt(atAbsMin: number): void {
    mutateState((draft) => {
      const step = draft.settings.timeStepMin || 5;
      draft.timeline.push({
        id: uid("marker"),
        type: "dayEnd",
        atAbsMin: clampToStep(atAbsMin, step),
        createdAt: now(),
        updatedAt: now()
      });
    });
  }

  function addDayStartAt(atAbsMin: number): void {
    mutateState((draft) => {
      const step = draft.settings.timeStepMin || 5;
      draft.timeline.push({
        id: uid("start"),
        type: "dayStart",
        atAbsMin: clampToStep(atAbsMin, step),
        createdAt: now(),
        updatedAt: now()
      });
    });
  }

  function blockClick(id: string, item?: ActivityTimelineItem, rows: ColumnRow[] = [], rowIndex = -1, isCurrent = false): void {
    if (Date.now() < suppressClickUntil) return;
    if ($selectedActivityId && $editMode) {
      const current = get(appState);
      if (!current) return;
      const item = current.timeline.find((entry): entry is ActivityTimelineItem => entry.type === "activity" && entry.id === id);
      const activity = $selectedActivityId ? get(activityLookup).get($selectedActivityId) : null;
      if (!item || !activity) return;
      if (item.systemRole === "sleep") {
        showToast("Сон нельзя заменить другой активностью.");
        selectedActivityId.set(null);
        return;
      }
      const step = current.settings.timeStepMin || 5;
      const duration = Math.max(step, clampToStep(activity.defaultDurationMin, step));
      selectedActivityId.set(null);
      selectedSystem.set(null);
      onOpenDraftItem({
        activityId: activity.id,
        startAbsMin: item.startAbsMin,
        endAbsMin: item.startAbsMin + duration,
        replaceItemId: item.id
      });
      return;
    }
    const timestamp = Date.now();
    const isDoubleTap = lastTap.id === id && timestamp - lastTap.at < 360;
    if (!$editMode && item && !isDoubleTap) {
      const nextValue = endTimeOverrides[id] == null
        ? (hasAttachedNextBlock(rows, rowIndex, item) ? true : !defaultShowEndTime(rows, rowIndex, item, isCurrent))
        : !endTimeOverrides[id];
      endTimeOverrides = { ...endTimeOverrides, [id]: nextValue };
    }
    if (isDoubleTap) {
      onOpenItem(id);
      lastTap = { id: "", at: 0 };
      return;
    }
    lastTap = { id, at: timestamp };
  }

  function blockKeydown(event: KeyboardEvent, id: string): void {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    if ($selectedActivityId && $editMode) {
      blockClick(id);
      return;
    }
    onOpenItem(id);
  }

  function updateItem(id: string, patch: Partial<ActivityTimelineItem>): void {
    mutateState((draft) => {
      const item = draft.timeline.find((entry) => entry.type === "activity" && entry.id === id);
      if (!item || item.type !== "activity") return;
      if (item.systemRole === "sleep") {
        const endMarker = draft.timeline.find((entry): entry is DayEndTimelineItem => entry.type === "dayEnd" && entry.atAbsMin === item.startAbsMin);
        const startMarker = draft.timeline.find((entry): entry is DayStartTimelineItem => entry.type === "dayStart" && entry.atAbsMin === item.endAbsMin);
        if (endMarker && patch.startAbsMin != null) {
          endMarker.atAbsMin = Math.min(patch.startAbsMin, item.endAbsMin - (draft.settings.timeStepMin || 5));
          item.startAbsMin = endMarker.atAbsMin;
          endMarker.updatedAt = now();
        }
        if (startMarker && patch.endAbsMin != null) {
          startMarker.atAbsMin = Math.max(patch.endAbsMin, item.startAbsMin + (draft.settings.timeStepMin || 5));
          item.endAbsMin = startMarker.atAbsMin;
          startMarker.updatedAt = now();
        }
        item.updatedAt = now();
        return;
      }
      Object.assign(item, patch, { updatedAt: now() });
    });
  }

  function updateStart(item: ActivityTimelineItem, value: string): void {
    const current = get(appState);
    if (!current) return;
    const step = current.settings.timeStepMin || 5;
    const next = clampToStep(parseClock(value, item.startAbsMin, current), step);
    updateItem(item.id, { startAbsMin: Math.min(next, item.endAbsMin - step) });
  }

  function updateEnd(item: ActivityTimelineItem, value: string): void {
    const current = get(appState);
    if (!current) return;
    const step = current.settings.timeStepMin || 5;
    let next = clampToStep(parseClock(value, item.endAbsMin, current), step);
    while (next <= item.startAbsMin) next += DAY_MIN;
    updateItem(item.id, { endAbsMin: Math.max(next, item.startAbsMin + step) });
  }

  function updateDuration(item: ActivityTimelineItem, value: string | number): void {
    const step = timeStep();
    const duration = Math.max(step, clampToStep(value, step));
    updateItem(item.id, { endAbsMin: item.startAbsMin + duration });
  }

  function updateDurationParts(item: ActivityTimelineItem, hours: string | number, minutes: string | number): void {
    updateDuration(item, Number(hours || 0) * 60 + Number(minutes || 0));
  }

  function bodyPointerY(event: PointerEvent, body: HTMLElement): number {
    const rect = body.getBoundingClientRect();
    const styles = getComputedStyle(body);
    const paddingTop = Number.parseFloat(styles.paddingTop) || 0;
    return Math.max(0, event.clientY - rect.top - paddingTop);
  }

  function bodyFontPx(body: HTMLElement): number {
    return Number.parseFloat(getComputedStyle(body).fontSize) || ROOT_FONT_PX;
  }

  function pointerEmInBody(event: PointerEvent, body: HTMLElement): number {
    return bodyPointerY(event, body) / bodyFontPx(body);
  }

  function minuteFromLayout(column: DayColumn, yEm: number, layout = renderLayout): number {
    return minuteFromY(column, yEm, layout);
  }

  function pointerMinuteInBody(event: PointerEvent, body: HTMLElement, layout = renderLayout): number {
    const columnIndex = Number(body.dataset.columnIndex);
    const column = columns[columnIndex];
    if (!column) return Number(body.dataset.start);
    return minuteFromLayout(column, pointerEmInBody(event, body), layout);
  }

  function dragScrollDeltaY(): number {
    if (!drag) return 0;
    if (drag.scrollContainer) return drag.scrollContainer.scrollTop - drag.scrollStartTop;
    return window.scrollY - drag.windowScrollStartY;
  }

  function minuteFromPointer(event: PointerEvent, duration = 0, pointerOffsetMin = 0): number | null {
    const body = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>(".day-body");
    if (!body) return null;
    const start = Number(body.dataset.start);
    const end = Number(body.dataset.end);
    const raw = pointerMinuteInBody(event, body, drag?.layout || renderLayout) - pointerOffsetMin;
    const maxStart = Math.max(start, end - duration);
    return Math.min(maxStart, Math.max(start, clampToStep(raw, timeStep())));
  }

  function minuteFromPointerTop(event: PointerEvent, duration = 0, pointerOffsetEm = 0): number | null {
    const body = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>(".day-body");
    if (!body) return null;
    const columnIndex = Number(body.dataset.columnIndex);
    const column = columns[columnIndex];
    if (!column) return null;
    const raw = minuteFromLayout(column, pointerEmInBody(event, body) - pointerOffsetEm, drag?.layout || renderLayout);
    const maxStart = Math.max(column.start, column.end - duration);
    return Math.min(maxStart, Math.max(column.start, clampToStep(raw, timeStep())));
  }

  function minuteFromOriginalColumn(event: PointerEvent, pointerOffsetMin = 0): number | null {
    if (!drag) return null;
    const body = document.querySelector<HTMLElement>(`.day-body[data-column-index="${drag.columnIndex}"]`);
    if (!body) return null;
    const raw = pointerMinuteInBody(event, body, drag.layout) - pointerOffsetMin;
    return Math.min(drag.columnEnd, Math.max(drag.columnStart, clampToStep(raw, timeStep())));
  }

  function startDrag(event: PointerEvent, item: ActivityTimelineItem, mode: DragMode): void {
    if (!$editMode || event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    const target = event.currentTarget as HTMLElement;
    target.setPointerCapture?.(event.pointerId);
    const body = target.closest<HTMLElement>(".day-body");
    const scrollContainer = target.closest<HTMLElement>(".week-scroll");
    const columnIndex = body ? Number(body.dataset.columnIndex) : columns.findIndex((column) => item.startAbsMin >= column.start && item.startAbsMin < column.end);
    const layout = {
      step: renderLayout.step,
      baseSlotEm: renderLayout.baseSlotEm,
      pointsMin: renderLayout.pointsMin.slice(),
      segmentHeightsEm: renderLayout.segmentHeightsEm.slice(),
      cumulativeEm: renderLayout.cumulativeEm.slice(),
      smart: renderLayout.smart,
      strategy: renderLayout.strategy,
      fallbackTimeMin: renderLayout.fallbackTimeMin
    };
    const pointerMin = body ? pointerMinuteInBody(event, body, layout) : item.startAbsMin;
    const anchorMin = mode === "end" ? item.endAbsMin : item.startAbsMin;
    const pointerOffsetMin = body
      ? Math.min(item.endAbsMin - item.startAbsMin, Math.max(-(item.endAbsMin - item.startAbsMin), pointerMin - anchorMin))
      : 0;
    const column = columns[columnIndex];
    const pointerOffsetEm = body && column && mode === "move"
      ? Math.max(0, pointerEmInBody(event, body) - projectionEm(column, item.startAbsMin, layout))
      : 0;
    drag = {
      id: item.id,
      mode,
      pointerId: event.pointerId,
      pointerStartY: event.clientY,
      itemStart: item.startAbsMin,
      itemEnd: item.endAbsMin,
      duration: item.endAbsMin - item.startAbsMin,
      pointerOffsetMin,
      pointerOffsetEm,
      columnIndex,
      columnStart: body ? Number(body.dataset.start) : Math.floor(item.startAbsMin / DAY_MIN) * DAY_MIN,
      columnEnd: body ? Number(body.dataset.end) : Math.ceil(item.endAbsMin / DAY_MIN) * DAY_MIN,
      layout,
      target,
      scrollContainer,
      scrollStartTop: scrollContainer?.scrollTop || 0,
      windowScrollStartY: window.scrollY
    };
    window.addEventListener("pointermove", moveDrag);
    window.addEventListener("pointerup", endDrag);
    window.addEventListener("pointercancel", endDrag);
  }

  function moveDrag(event: PointerEvent): void {
    if (!drag) return;
    event.preventDefault();
    const step = timeStep();
    const fallbackSlotPx = Math.max(1, drag.layout.baseSlotEm * ROOT_FONT_PX);
    const delta = clampToStep(((event.clientY - drag.pointerStartY + dragScrollDeltaY()) / fallbackSlotPx) * drag.layout.step, step);
    if (drag.mode === "start") {
      const nextStart = minuteFromOriginalColumn(event, drag.pointerOffsetMin) ?? drag.itemStart + delta;
      updateItem(drag.id, { startAbsMin: Math.min(nextStart, drag.itemEnd - step) });
    } else if (drag.mode === "end") {
      const nextEnd = minuteFromOriginalColumn(event, drag.pointerOffsetMin) ?? drag.itemEnd + delta;
      updateItem(drag.id, { endAbsMin: Math.max(nextEnd, drag.itemStart + step) });
    } else {
      const nextStart = minuteFromPointerTop(event, drag.duration, drag.pointerOffsetEm) ?? minuteFromPointer(event, drag.duration, drag.pointerOffsetMin);
      if (nextStart == null) return;
      updateItem(drag.id, { startAbsMin: nextStart, endAbsMin: nextStart + drag.duration });
    }
  }

  function endDrag(event: PointerEvent): void {
    if (!drag || drag.pointerId !== event.pointerId) return;
    drag.target.releasePointerCapture?.(event.pointerId);
    drag = null;
    suppressClickUntil = Date.now() + 250;
    window.removeEventListener("pointermove", moveDrag);
    window.removeEventListener("pointerup", endDrag);
    window.removeEventListener("pointercancel", endDrag);
  }
</script>

<div class="week-screen">
  {#if visibleWarnings.length}
    <div class="warnings">
      {#each visibleWarnings as warning}
        <div>{warning}</div>
      {/each}
    </div>
  {/if}
  <div class="week-scroll">
    <div class="week-grid" style={`--day-count:${columns.length};--five-min-height:${weekUnit(renderLayout.baseSlotEm)};--mobile-week-scale:${$mobileWeekScale}`}>
      {#each columns as column, columnIndex}
        <WeekDay
          {column}
          {columnIndex}
          rows={rowsByColumn[columnIndex] || []}
          afterRows={afterRowsByColumn[columnIndex] || []}
          sleep={sleepsByColumn[columnIndex]}
          {renderLayout}
          {endTimeOverrides}
          onInsertAt={insertAt}
          {onOpenItem}
          {onOpenDayEnd}
          {onOpenDayStart}
          onBlockClick={blockClick}
          onBlockKeydown={blockKeydown}
          onStartDrag={startDrag}
          onUpdateStart={updateStart}
          onUpdateEnd={updateEnd}
          onUpdateDurationParts={updateDurationParts}
        />
      {/each}
    </div>
  </div>
</div>
