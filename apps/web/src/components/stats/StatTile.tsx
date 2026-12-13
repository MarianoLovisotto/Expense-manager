type StatTileProps = { label: string; value: string; detail?: string | undefined };

// A headline number: a single value doesn't need a chart.
export function StatTile({ label, value, detail }: StatTileProps) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-3 sm:p-4">
      <p className="text-sm text-slate-600">{label}</p>
      {/* Wraps instead of truncating: an amount cut with "…" would hide information. */}
      <p className="mt-1 text-lg font-bold wrap-break-word text-slate-900 tabular-nums sm:text-xl">
        {value}
      </p>
      {detail && <p className="mt-0.5 truncate text-sm text-slate-500">{detail}</p>}
    </div>
  );
}
