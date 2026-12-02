<!--
  近 6 月趨勢：每月兩根長條並排，左為收入（投資拿回疊在上方），右為消費（投資買進疊在
  上方），兩根的高低差就是現金存下來。下方列出收入、消費、投資（投入「投」、拿回「回」，
  有才列）與現金存下來（負數時消費大於收入為超支，否則為動用存款）。
  數字來自 summary（months=6）。早於第一個有資料的月份顯示「尚無資料」；資料來源較晚接上的
  月份照常顯示已有的金額。點選月份切換本月頁月份。
-->
<script lang="ts">
  import { formatCompactTwd } from "@/shared/format/financial";
  import {
    trendBars,
    trendMaxAmount,
    type MonthTrendPoint,
  } from "../model/month";

  let {
    points,
    selectedMonth,
    unavailable = false,
    onSelectMonth,
  }: {
    points: MonthTrendPoint[];
    selectedMonth: string;
    unavailable?: boolean;
    onSelectMonth: (month: string) => void;
  } = $props();

  const visible = (point: MonthTrendPoint) => !point.noData;
  const maxAmount = $derived(trendMaxAmount(points));
  // 有月份投資拿回的比投入多時，圖例另外標示疊在收入上方的淺色段。
  const hasSales = $derived(
    points.some((point) => !point.noData && point.investment < 0),
  );
  const resultLabel = (point: MonthTrendPoint) =>
    point.saved >= 0 ? "存" : point.overspent ? "超支" : "動用";
  const ariaLabel = (point: MonthTrendPoint) =>
    [
      `${Number(point.month.slice(5))} 月：收入 ${amount(point.income)}`,
      `消費 ${amount(point.spending)}`,
      ...(point.investment > 0
        ? [`投資 ${amount(point.investment)}`]
        : point.investment < 0
          ? [`投資拿回 ${amount(-point.investment)}`]
          : []),
      `${point.saved >= 0 ? "現金存下來" : point.overspent ? "超支" : "動用存款"} ${amount(Math.abs(point.saved))}`,
    ].join("、");
  const amount = (value: number) => formatCompactTwd(value, 1);
</script>

<section class="min-w-0" aria-labelledby="month-trend">
  <div class="flex items-baseline justify-between gap-3">
    <h2 id="month-trend" class="text-base font-semibold">近 6 個月收支</h2>
    <span class="text-caption text-subtle"
      ><span class="text-moss">■</span> 收入　<span class="text-coral">■</span>
      消費　<span class="text-steel">■</span> 投資{#if hasSales}　<span
          class="text-steel/50">■</span
        > 投資拿回{/if}</span
    >
  </div>
  {#if unavailable}
    <p class="mt-3 text-caption text-subtle">月收支摘要尚未載入。</p>
  {:else}
    <div class="mt-3 grid grid-cols-6 gap-1">
      {#each points as point (point.month)}
        <button
          type="button"
          aria-pressed={selectedMonth === point.month}
          aria-label={visible(point)
            ? ariaLabel(point)
            : `${Number(point.month.slice(5))} 月：尚無資料`}
          class={`grid min-h-11 min-w-0 justify-items-center px-0.5 pb-2 pt-2 text-center transition ${selectedMonth === point.month ? "bg-ink/4 shadow-[inset_0_-2px_0_var(--color-steel)]" : "hover:bg-ink/3"}`}
          onclick={() => onSelectMonth(point.month)}
        >
          <div class="flex h-24 w-full items-end justify-center gap-1">
            {#if visible(point)}
              {@const bars = trendBars(point, maxAmount)}
              <span
                class="flex h-full w-1/3 flex-col justify-end"
                aria-hidden="true"
                ><span
                  class="w-full rounded-t-sm bg-steel/50"
                  style={`height:${bars.sold}%`}
                ></span><span
                  class={`w-full bg-moss ${bars.sold > 0 ? "" : "rounded-t-sm"}`}
                  style={`height:${bars.income}%`}
                ></span></span
              ><span
                class="flex h-full w-1/3 flex-col justify-end"
                aria-hidden="true"
                ><span
                  class="w-full rounded-t-sm bg-steel"
                  style={`height:${bars.invested}%`}
                ></span><span
                  class={`w-full bg-coral ${bars.invested > 0 ? "" : "rounded-t-sm"}`}
                  style={`height:${bars.spending}%`}
                ></span></span
              >
            {/if}
          </div>
          <span
            class={`mt-2 w-full text-caption font-semibold ${visible(point) ? "" : "text-subtle"}`}
            >{Number(point.month.slice(5))} 月{#if point.incomplete && visible(point)}<span
                class="text-amber-700"
                title="此月份資料不完整">*</span
              >{/if}</span
          >
          {#if point.noData}
            <span class="mt-1 w-full truncate text-caption text-subtle"
              >尚無資料</span
            >
          {:else}
            <span
              class="mt-1 w-full truncate text-caption tabular-nums text-moss"
              ><span class="hidden sm:inline">收 </span>{amount(
                point.income,
              )}</span
            ><span class="w-full truncate text-caption tabular-nums text-coral"
              ><span class="hidden sm:inline">支 </span>{amount(
                point.spending,
              )}</span
            >{#if point.investment !== 0}<span
                class="w-full truncate text-caption tabular-nums text-steel"
                ><span class={point.investment > 0 ? "hidden sm:inline" : ""}
                  >{point.investment > 0 ? "投" : "回"}
                </span>{amount(Math.abs(point.investment))}</span
              >{/if}<span
              class={`w-full truncate text-caption font-semibold tabular-nums ${point.saved < 0 ? "text-coral" : "text-ink"}`}
              >{resultLabel(point)}
              {amount(Math.abs(point.saved))}</span
            >
          {/if}
        </button>
      {/each}
    </div>
  {/if}
</section>
