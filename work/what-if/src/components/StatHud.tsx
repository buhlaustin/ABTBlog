import { formatDate } from "@/engine/calendar";
import type { GameState, Stats } from "@/engine/types";
import { formatMoney, statLabel } from "@/lib/format";

const METERS: (keyof Stats)[] = [
  "education",
  "career",
  "wellbeing",
  "social",
  "growth",
];

export function StatHud({ state }: { state: GameState }) {
  return (
    <header className="rounded-xl border border-paper-line bg-paper-card p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-accent">
            {state.character.name} · {state.character.major}
          </p>
          <p className="font-display text-2xl text-ink">{formatDate(state.monthIndex)}</p>
        </div>
        <p className="text-sm font-medium text-ink-muted">
          Savings {formatMoney(state.stats.money)}
        </p>
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {METERS.map((key) => (
          <div key={key}>
            <dt className="text-xs text-ink-faint">{statLabel(key)}</dt>
            <dd className="mt-1 flex items-center gap-2">
              <meter
                className="h-2 w-full max-w-[8rem] accent-accent"
                min={0}
                max={100}
                value={state.stats[key]}
                aria-label={`${statLabel(key)} ${state.stats[key]} out of 100`}
              />
              <span className="text-xs font-medium tabular-nums text-ink-muted">
                {state.stats[key]}
              </span>
            </dd>
          </div>
        ))}
      </dl>
    </header>
  );
}