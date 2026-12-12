import { HOMETOWNS, MAJORS, majorFlavor } from "@/data/majors";
import { useState } from "react";
import { useGameStore } from "@/store/gameStore";
import type { PlayerGender } from "@/engine/types";

export function CreateScreen() {
  const newGame = useGameStore((s) => s.newGame);
  const [name, setName] = useState("");
  const [major, setMajor] = useState<string>(MAJORS[0]);
  const [hometown, setHometown] = useState<string>(HOMETOWNS[0]);
  const [gender, setGender] = useState<PlayerGender>("female");
  const [seedInput, setSeedInput] = useState("");

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const seed = seedInput.trim() ? Number.parseInt(seedInput, 10) : undefined;
    newGame(
      {
        name: name.trim() || "Alex Morgan",
        major,
        hometown,
        gender,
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
        <fieldset className="mt-4">
          <legend className="text-sm font-medium text-ink">You are</legend>
          <div className="mt-1 grid grid-cols-2 gap-2" role="radiogroup">
            {(["female", "male"] as const).map((g) => (
              <label
                key={g}
                className={
                  gender === g
                    ? "flex min-h-11 cursor-pointer items-center justify-center rounded-lg border border-accent bg-accent/10 px-3 py-2.5 font-medium text-ink"
                    : "flex min-h-11 cursor-pointer items-center justify-center rounded-lg border border-paper-line bg-white px-3 py-2.5 font-medium text-ink-muted"
                }
              >
                <input
                  type="radio"
                  name="gender"
                  value={g}
                  checked={gender === g}
                  onChange={() => setGender(g)}
                  className="sr-only"
                />
                {g === "female" ? "Female" : "Male"}
              </label>
            ))}
          </div>
          <p className="mt-2 text-sm text-ink-muted">
            {gender === "female"
              ? "Your roommate is Nadia (she/her). Jordan, the classmate who derails lectures, is he/him."
              : "Your roommate is Nate (he/him). Jordan, the classmate who derails lectures, is she/her."}
          </p>
        </fieldset>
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
        <p className="mt-2 text-sm text-ink-muted">{majorFlavor(major)}</p>
        <label className="mt-4 block text-sm font-medium text-ink">
          Hometown
          <select
            className="mt-1 w-full rounded-lg border border-paper-line bg-white px-3 py-2.5"
            value={hometown}
            onChange={(e) => setHometown(e.target.value)}
          >
            {HOMETOWNS.map((t) => (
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