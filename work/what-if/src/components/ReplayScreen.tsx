import { loadReplayHistory } from "@/engine/replay";
import { useGameStore } from "@/store/gameStore";

export function ReplayScreen() {
  const state = useGameStore((s) => s.state);
  const compare = useGameStore((s) => s.compare);
  const reset = useGameStore((s) => s.reset);
  const history = loadReplayHistory();

  if (!state) return null;

  return (
    <div className="min-h-full bg-paper px-4 py-10">
      <div className="mx-auto max-w-2xl">
        <h1 className="font-display text-4xl text-ink">Replay comparison</h1>
        <p className="mt-2 text-ink-muted">
          No path is scored as best. Compared against your most recent completed run
          {history.length > 1 ? ` (${history.length} saved)` : ""}.
        </p>
        <ul className="mt-6 space-y-2 text-sm">
          {state.alternateHints.map((h) => (
            <li key={h} className="rounded-lg bg-paper-card p-3 text-ink-muted">
              {h}
            </li>
          ))}
        </ul>
        {compare.length > 0 && (
          <table className="mt-8 w-full text-left text-sm">
            <thead>
              <tr className="border-b border-paper-line text-ink-faint">
                <th className="py-2 pr-2">Decision</th>
                <th className="py-2 pr-2">This run</th>
                <th className="py-2">Previous</th>
              </tr>
            </thead>
            <tbody>
              {compare.map((row) => {
                const diff = row.prior && row.prior !== row.yours;
                return (
                  <tr
                    key={`${row.label}-${row.yours}`}
                    className={diff ? "bg-accent/5" : undefined}
                  >
                    <td className="py-2 pr-2 font-medium text-ink">{row.label}</td>
                    <td className="py-2 pr-2 text-ink-muted">{row.yours}</td>
                    <td className="py-2 text-ink-faint">{row.prior ?? "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
        <div className="mt-10 flex flex-wrap gap-3">
          <button
            type="button"
            className="min-h-11 rounded-full bg-accent px-6 font-semibold text-white"
            onClick={reset}
          >
            New life
          </button>
        </div>
      </div>
    </div>
  );
}