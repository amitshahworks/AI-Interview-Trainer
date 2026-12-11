// components/SimpleLineChart.jsx
// A lightweight line chart built with plain SVG - no charting library needed.
// Takes an array of { score } points and draws a line connecting them.

function SimpleLineChart({ data }) {
  if (!data || data.length === 0) {
    return (
      <p className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
        Complete an interview to see your progress here.
      </p>
    );
  }

  const width = 600;
  const height = 180;
  const padding = 20;
  const maxScore = 10;

  // convert each data point into an x,y coordinate on our SVG canvas
  const points = data.map((point, index) => {
    const x =
      data.length === 1
        ? width / 2
        : padding + (index * (width - padding * 2)) / (data.length - 1);
    const y = height - padding - (point.score / maxScore) * (height - padding * 2);
    return { x, y, score: point.score };
  });

  const pathD = points.map((point, index) => `${index === 0 ? "M" : "L"} ${point.x} ${point.y}`).join(" ");

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="h-44 w-full overflow-visible"
      role="img"
      aria-label={`Interview scores over time: ${data.map((point) => `${point.score} out of 10`).join(", ")}`}
    >
      <line x1={padding} y1={height / 2} x2={width - padding} y2={height / 2} stroke="currentColor" strokeOpacity="0.14" strokeDasharray="4" />
      <path d={pathD} fill="none" stroke="#6366f1" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />

      {points.map((p, i) => (
        <circle key={i} cx={p.x} cy={p.y} r="4" fill="#6366f1">
          <title>{`${data[i].role || "Interview"} · ${new Date(data[i].date).toLocaleDateString()} · ${p.score}/10 · ${data[i].evaluationMode === "ai" ? "AI evaluated" : "simulated"}`}</title>
        </circle>
      ))}
    </svg>
  );
}

export default SimpleLineChart;
