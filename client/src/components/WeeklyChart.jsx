export default function WeeklyChart({ createdPerWeek = [] }) {
  const buckets = Array.isArray(createdPerWeek) ? createdPerWeek : [];
  const maxCount = Math.max(1, ...buckets.map((b) => b.count || 0));
  const chartHeight = 120;
  const barWidth = 28;
  const gap = 18;
  const totalWidth = Math.max(360, buckets.length * (barWidth + gap) + 16);

  return (
    <section className="dash-section" aria-labelledby="weekly-heading">
      <h2 id="weekly-heading" className="dash-section-title">
        Applications created (last 8 weeks)
      </h2>

      <svg
        viewBox={`0 0 ${totalWidth} 165`}
        width="100%"
        role="img"
        aria-label="Applications created per week for the last 8 weeks"
      >
        <line
          x1="0"
          y1={chartHeight + 12}
          x2={totalWidth}
          y2={chartHeight + 12}
          stroke="var(--rule-main)"
          strokeWidth="1"
        />

        {buckets.map((bucket, idx) => {
          const x = idx * (barWidth + gap) + 10;
          const barHeight = Math.round(((bucket.count || 0) / maxCount) * chartHeight);
          const y = chartHeight + 12 - barHeight;
          const shortDate = (bucket.weekStart || '').slice(5);

          return (
            <g key={bucket.weekStart || idx}>
              <rect
                x={x}
                y={y}
                width={barWidth}
                height={Math.max(barHeight, bucket.count > 0 ? 4 : 0)}
                rx="2"
                fill="currentColor"
              />
              <text
                x={x + barWidth / 2}
                y={Math.max(12, y - 5)}
                textAnchor="middle"
                fill="currentColor"
                fontSize="11"
                fontFamily="var(--font-mono)"
              >
                {bucket.count}
              </text>
              <text
                x={x + barWidth / 2}
                y={chartHeight + 30}
                textAnchor="middle"
                fill="var(--ink-secondary)"
                fontSize="10"
                fontFamily="var(--font-mono)"
              >
                {shortDate}
              </text>
            </g>
          );
        })}
      </svg>
    </section>
  );
}
