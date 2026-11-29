import { HostedWorkFrame } from "@/components/hosted-work-frame";
import { getWorkItem } from "@/lib/work-registry";
import { workPageMetadata } from "@/lib/work-seo";

const item = getWorkItem("ground-zero")!;

export const metadata = workPageMetadata(item);

export default function GroundZeroPage() {
  return (
    <HostedWorkFrame title={item.title} entryPath={item.hostedEntry ?? "/play/ground-zero/index.html"} />
  );
}