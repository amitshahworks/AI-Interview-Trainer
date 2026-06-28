// components/StatCard.jsx
// A small reusable card for showing one dashboard stat
// (e.g. "Total Interviews: 8").

function StatCard({ label, value, icon }) {
  return (
    <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm p-5 flex items-center gap-4">
      <div className="bg-indigo-50 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-300 p-3 rounded-lg">
        {icon}
      </div>
      <div>
        <p className="text-sm text-gray-500 dark:text-gray-400">{label}</p>
        <p className="text-xl font-semibold text-gray-800 dark:text-gray-100">{value}</p>
      </div>
    </div>
  );
}

export default StatCard;
