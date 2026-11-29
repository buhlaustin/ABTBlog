import type { ReactNode } from "react";

type SegmentedOptionProps = {
  name: string;
  label: string;
  selected: boolean;
  disabled?: boolean;
  onSelect: () => void;
  children?: ReactNode;
};

export function SegmentedOption({ name, label, selected, disabled, onSelect, children }: SegmentedOptionProps) {
  return (
    <button
      type="button"
      role="radio"
      name={name}
      aria-checked={selected}
      disabled={disabled}
      className={selected ? "active" : ""}
      onClick={onSelect}
    >
      {children}
      {label}
    </button>
  );
}