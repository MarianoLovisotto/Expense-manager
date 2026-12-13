type ChartCardProps = { title: string; children: React.ReactNode; action?: React.ReactNode };

export function ChartCard({ title, children, action }: ChartCardProps) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-3 sm:p-4">
      <div className="mb-3 flex items-center justify-between gap-4">
        <h2 className="font-semibold text-slate-900">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}
