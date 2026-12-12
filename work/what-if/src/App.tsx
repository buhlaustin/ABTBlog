import { useEffect } from "react";
import { useGameStore } from "@/store/gameStore";
import { MenuScreen } from "@/components/MenuScreen";
import { CreateScreen } from "@/components/CreateScreen";
import { GameShell } from "@/components/GameShell";
import { EndScreen } from "@/components/EndScreen";
import { ReplayScreen } from "@/components/ReplayScreen";

export default function App() {
  const state = useGameStore((s) => s.state);
  const boot = useGameStore((s) => s.boot);

  useEffect(() => {
    boot();
  }, [boot]);

  if (!state) return <MenuScreen />;
  if (state.phase === "create") return <CreateScreen />;
  if (state.phase === "play") return <GameShell />;
  if (state.phase === "replay") return <ReplayScreen />;
  if (state.phase === "ended") return <EndScreen />;
  return <MenuScreen />;
}