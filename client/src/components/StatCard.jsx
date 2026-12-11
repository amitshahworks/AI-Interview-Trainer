// components/StatCard.jsx
// A small reusable card for showing one dashboard stat
// (e.g. "Total Interviews: 8").

function StatCard({ label, value, icon, detail }) {
  return (
    <div className="surface-card flex items-start gap-4 p-5">
      <div className="rounded-xl bg-indigo-50 p-3 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-300">
        {icon}
      </div>
      <div className="min-w-0">
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{label}</p>
        <p className="mt-1 truncate text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">{value}</p>
        {detail && <p className="mt-1 text-[11px] leading-4 text-slate-500 dark:text-slate-400">{detail}</p>}
      </div>
    </div>
  );
}

export default StatCard;
