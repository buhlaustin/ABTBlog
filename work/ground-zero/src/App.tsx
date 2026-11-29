import { AppShell } from "@/components/layout/AppShell";
import { useSimulation } from "@/hooks/useSimulation";
import { useGroundZeroShortcuts } from "@/hooks/useGroundZeroShortcuts";

export default function App() {
  const { runWithPopulation } = useSimulation();
  useGroundZeroShortcuts(() => void runWithPopulation());
  return <AppShell />;
}