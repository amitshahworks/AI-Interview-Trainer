function ProgressBar({ current, total }) {
  const safeTotal = total > 0 ? total : 1;
  const safeCurrent = Math.min(safeTotal, Math.max(0, current));
  const percentage = Math.min(100, Math.round((safeCurrent / safeTotal) * 100));

  return (
    <div className="w-full">
      <div className="flex justify-between text-xs text-gray-500 dark:text-gray-400 mb-1">
        <span>
          Question {safeCurrent} of {safeTotal}
        </span>
        <span>{percentage}%</span>
      </div>
      <div
        role="progressbar"
        aria-label={`Interview progress: question ${safeCurrent} of ${safeTotal}`}
        aria-valuemin={0}
        aria-valuemax={safeTotal}
        aria-valuenow={safeCurrent}
        className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2"
      >
        <div
          className="bg-gradient-to-r from-indigo-500 to-blue-500 h-2 rounded-full transition-all duration-300"
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  );
}

export default ProgressBar;
