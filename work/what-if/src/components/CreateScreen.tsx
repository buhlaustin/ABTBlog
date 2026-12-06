import { useState } from "react";
import { useGameStore } from "@/store/gameStore";

const MAJORS = [
  "Undeclared",
  "Creative Writing",
  "Mechanical Engineering",
  "Urban Studies",
  "Computer Science",
  "Psychology",
];

const TOWNS = ["Greyton", "Marlowe City", "Harberview", "Pilot Ridge"];

export function CreateScreen() {
  const newGame = useGameStore((s) => s.newGame);
  const [name, setName] = useState("");
  const [major, setMajor] = useState(MAJORS[0]);
  const [hometown, setHometown] = useState(TOWNS[0]);
  const [seedInput, setSeedInput] = useState("");

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const seed = seedInput.trim() ? Number.parseInt(seedInput, 10) : undefined;
    newGame(
      {
        name: name.trim() || "Alex Morgan",
        major,
        hometown,
      },
      Number.isFinite(seed) ? seed : undefined
    );
  };

  return (
    <div className="flex min-h-full items-center justify-center bg-paper px-4 py-10">
      <form
        onSubmit={submit}
        className="w-full max-w-lg rounded-2xl border border-paper-line bg-paper-card p-6 shadow-sm md:p-8"
      >
        <h2 className="font-display text-3xl text-ink">Who arrives at Marlowe?</h2>
        <p className="mt-2 text-ink-muted">
          You&apos;re eighteen, carrying a duffel bag and a few habits you haven&apos;t
          examined yet.
        </p>
        <label className="mt-6 block text-sm font-medium text-ink">
          Name
          <input
            className="mt-1 w-full rounded-lg border border-paper-line bg-white px-3 py-2.5"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={32}
            autoComplete="off"
            placeholder="Alex Morgan"
          />
        </label>
        <label className="mt-4 block text-sm font-medium text-ink">
          Intended major
          <select
            className="mt-1 w-full rounded-lg border border-paper-line bg-white px-3 py-2.5"
            value={major}
            onChange={(e) => setMajor(e.target.value)}
          >
            {MAJORS.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </label>
        <label className="mt-4 block text-sm font-medium text-ink">
          Hometown
          <select
            className="mt-1 w-full rounded-lg border border-paper-line bg-white px-3 py-2.5"
            value={hometown}
            onChange={(e) => setHometown(e.target.value)}
          >
            {TOWNS.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </label>
        <label className="mt-4 block text-sm font-medium text-ink">
          Optional seed (for replayable randomness)
          <input
            className="mt-1 w-full rounded-lg border border-paper-line bg-white px-3 py-2.5"
            value={seedInput}
            onChange={(e) => setSeedInput(e.target.value)}
            inputMode="numeric"
            placeholder="e.g. 424242"
          />
        </label>
        <button
          type="submit"
          className="mt-8 w-full min-h-12 rounded-full bg-accent py-3 font-semibold text-white transition hover:bg-ink"
        >
          Start freshman year
        </button>
      </form>
    </div>
  );
}