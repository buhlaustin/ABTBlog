import type { RddAgentId } from "@/lib/rdd/agents";

/** Hand-drawn SVG avatars for the RDD panel. */
export function RddAvatar({ agent, size = 40 }: { agent: RddAgentId; size?: number }) {
  const common = {
    width: size,
    height: size,
    viewBox: "0 0 48 48",
    role: "img" as const,
    className: "shrink-0 rounded-full",
  };

  if (agent === "rex") {
    return (
      <svg {...common} aria-label="Rex, the Roaster">
        <circle cx="24" cy="24" r="24" fill="#fee2e2" />
        <path d="M24 6c3 6 9 8 9 16a9 9 0 0 1-18 0c0-4 2-6 4-8 0 3 1 5 3 5-1-5 0-9 2-13z" fill="#ef4444" />
        <path d="M24 20c2 3 4 4 4 8a4 4 0 0 1-8 0c0-2 1-3 2-4 0 1 1 2 2 2-.5-2 0-4 0-6z" fill="#fca5a5" />
        <rect x="13" y="31" width="22" height="11" rx="5.5" fill="#18181b" />
        <path d="M17 35.5l4 1.5M31 35.5l-4 1.5" stroke="#fca5a5" strokeWidth="2" strokeLinecap="round" />
        <path d="M20 40h8" stroke="#fca5a5" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    );
  }

  if (agent === "bob") {
    return (
      <svg {...common} aria-label="Bob, the Builder">
        <circle cx="24" cy="24" r="24" fill="#fef3c7" />
        <circle cx="24" cy="28" r="11" fill="#fde68a" stroke="#b45309" strokeWidth="1.5" />
        <path d="M11 22a13 11 0 0 1 26 0z" fill="#f59e0b" />
        <rect x="9" y="21" width="30" height="3.5" rx="1.75" fill="#d97706" />
        <rect x="22.5" y="11" width="3" height="10" rx="1.5" fill="#fbbf24" />
        <circle cx="20" cy="29" r="1.4" fill="#18181b" />
        <circle cx="28" cy="29" r="1.4" fill="#18181b" />
        <path d="M20 33.5c2.5 2 5.5 2 8 0" stroke="#18181b" strokeWidth="1.6" fill="none" strokeLinecap="round" />
      </svg>
    );
  }

  return (
    <svg {...common} aria-label="Han, the Judge">
      <circle cx="24" cy="24" r="24" fill="#e0e7ff" />
      <rect x="12" y="13" width="17" height="8" rx="2" transform="rotate(-35 20.5 17)" fill="#4f46e5" />
      <rect x="20" y="19" width="3.2" height="17" rx="1.6" transform="rotate(-35 21.6 27.5)" fill="#3730a3" />
      <rect x="25" y="34" width="15" height="4" rx="2" fill="#312e81" />
      <rect x="27" y="31" width="11" height="3" rx="1.5" fill="#6366f1" />
    </svg>
  );
}

export function UserAvatar({ size = 40 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" className="shrink-0 rounded-full" aria-label="You" role="img">
      <circle cx="24" cy="24" r="24" fill="#f4f4f5" />
      <circle cx="24" cy="19" r="7" fill="#a1a1aa" />
      <path d="M11 39c2-7 7-10 13-10s11 3 13 10" fill="#a1a1aa" />
    </svg>
  );
}
