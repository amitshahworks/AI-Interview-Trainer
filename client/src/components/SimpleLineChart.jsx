// components/SimpleLineChart.jsx
// A lightweight line chart built with plain SVG - no charting library needed.
// Takes an array of { score } points and draws a line connecting them.

function SimpleLineChart({ data }) {
  if (!data || data.length === 0) {
    return (
      <p className="text-sm text-gray-400 text-center py-10">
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

  const pathD = points.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x} ${p.y}`).join(" ");

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-44">
      {/* horizontal guide line at the halfway score */}
      <line x1={padding} y1={height / 2} x2={width - padding} y2={height / 2} stroke="#e5e7eb" strokeDasharray="4" />

      <path d={pathD} fill="none" stroke="#4f46e5" strokeWidth="2" />

      {points.map((p, i) => (
        <circle key={i} cx={p.x} cy={p.y} r="4" fill="#4f46e5" />
      ))}
    </svg>
  );
}

export default SimpleLineChart;
