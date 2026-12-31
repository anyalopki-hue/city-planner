<script lang="ts">
  import { ui } from "../ui.svelte";
  import Add from "./Add.svelte";
  import Arrange from "./Arrange.svelte";
  import Bill from "./Bill.svelte";
  import Counter from "./Counter.svelte";
  import Day from "./Day.svelte";
  import Event from "./Event.svelte";
  import Goal from "./Goal.svelte";
  import Habit from "./Habit.svelte";
  import Habits from "./Habits.svelte";
  import Letter from "./Letter.svelte";
  import Neighbour from "./Neighbour.svelte";
  import Pot from "./Pot.svelte";
  import Review from "./Review.svelte";
  import Search from "./Search.svelte";
  import Settings from "./Settings.svelte";
  import Task from "./Task.svelte";
  import Txn from "./Txn.svelte";
  import Write from "./Write.svelte";
  let s = $derived(ui.sheet);
</script>
{#key s}{#if s}{@const onclose = () => { if (ui.sheet === s) ui.close(); }}
  {#if s.kind === "add"}<Add {onclose} />{:else if s.kind === "search"}<Search {onclose} />{:else if s.kind === "arrange"}<Arrange {onclose} />{:else if s.kind === "counter"}<Counter id={s.id} {onclose} />{:else if s.kind === "settings"}<Settings {onclose} />
  {:else if s.kind === "habits"}<Habits {onclose} />{:else if s.kind === "habit"}<Habit id={s.id} {onclose} />{:else if s.kind === "task"}<Task id={s.id} {onclose} />
  {:else if s.kind === "event"}<Event event={s.event} day={s.day} time={s.time} {onclose} />{:else if s.kind === "write"}<Write {onclose} />{:else if s.kind === "letter"}<Letter letter={s.letter} {onclose} />
  {:else if s.kind === "goal"}<Goal goal={s.goal} {onclose} />{:else if s.kind === "txn"}<Txn txn={s.txn} way={s.way} {onclose} />{:else if s.kind === "bill"}<Bill id={s.id} {onclose} />{:else if s.kind === "pot"}<Pot id={s.id} {onclose} />
  {:else if s.kind === "day"}<Day day={s.day} {onclose} />{:else if s.kind === "neighbour"}<Neighbour {onclose} />{:else}<Review {onclose} />{/if}
{/if}{/key}
