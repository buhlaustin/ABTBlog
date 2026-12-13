export function CategoryChips({ categories }: { categories: string[] }) {
  if (!categories.length) return null;
  return (
    <ul
      className="mt-3 flex list-none flex-wrap gap-1.5 pl-0"
      aria-label="Categories"
    >
      {categories.map((category) => (
        <li
          key={category}
          className="rounded-md bg-surface-raised px-2 py-0.5 font-mono text-[11px] text-zinc-600"
        >
          {category}
        </li>
      ))}
    </ul>
  );
}
