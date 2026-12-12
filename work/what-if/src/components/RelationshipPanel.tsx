import { NPC_DEFINITIONS, genderOf, npcDisplayName, npcPronouns } from "@/data/npcs";
import type { GameState, NpcStatus } from "@/engine/types";

function statusTone(status: NpcStatus): string {
  switch (status) {
    case "close":
    case "friend":
      return "bg-accent-sage/20 text-accent-sage";
    case "strained":
    case "distant":
      return "bg-accent-warm/15 text-accent-warm";
    case "blocked":
      return "bg-red-100 text-red-800";
    default:
      return "bg-paper-line text-ink-muted";
  }
}

export function RelationshipPanel({ state }: { state: GameState }) {
  const gender = genderOf(state.character);
  const visible = NPC_DEFINITIONS.filter((n) => {
    const s = state.npcs[n.id];
    return s && (s.status !== "stranger" || s.closeness > 15);
  });

  return (
    <section
      aria-label="Relationships"
      className="rounded-xl border border-paper-line bg-paper-card p-4"
    >
      <h3 className="text-sm font-semibold uppercase tracking-wide text-ink-muted">
        People
      </h3>
      <ul className="mt-3 space-y-3">
        {visible.length === 0 && (
          <li className="text-sm text-ink-faint">Connections still forming…</li>
        )}
        {visible.map((def) => {
          const npc = state.npcs[def.id];
          if (!npc) return null;
          if (npc.status === "blocked") {
            return (
              <li key={def.id} className="text-sm text-ink-muted">
                <span className="font-medium text-ink">{npcDisplayName(def, gender)}</span> — contact paused
                (respecting boundaries).
              </li>
            );
          }
          return (
            <li key={def.id} className="flex items-start justify-between gap-2">
              <div>
                <p className="font-medium text-ink">{npcDisplayName(def, gender)}</p>
                <p className="text-xs text-ink-faint">
                  {def.role}
                  {npcPronouns(def, gender) ? " · " + npcPronouns(def, gender) : ""}
                </p>
                <p className="mt-1 text-xs text-ink-muted">{def.blurb}</p>
              </div>
              <span
                className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium capitalize ${statusTone(npc.status)}`}
              >
                {npc.status}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}