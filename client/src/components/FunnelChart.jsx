export function buildFunnelSummary(funnel) {
  const counts = funnel?.counts || { applied: 0, oa: 0, interview: 0, offer: 0 };
  const conv = funnel?.conversions || {
    appliedToOa: 0,
    oaToInterview: 0,
    interviewToOffer: 0,
    appliedToOffer: 0,
  };

  return (
    `Applied ${counts.applied}, OA ${counts.oa} (${conv.appliedToOa}% of applied), ` +
    `Interview ${counts.interview} (${conv.oaToInterview}% of OA), ` +
    `Offer ${counts.offer} (${conv.interviewToOffer}% of interview, ${conv.appliedToOffer}% overall).`
  );
}

export default function FunnelChart({ funnel }) {
  const counts = funnel?.counts || { applied: 0, oa: 0, interview: 0, offer: 0 };
  const conv = funnel?.conversions || {
    appliedToOa: 0,
    oaToInterview: 0,
    interviewToOffer: 0,
    appliedToOffer: 0,
  };

  const rows = [
    { label: 'Applied', count: counts.applied, pctLabel: '' },
    { label: 'OA', count: counts.oa, pctLabel: `${conv.appliedToOa}%` },
    { label: 'Interview', count: counts.interview, pctLabel: `${conv.oaToInterview}%` },
    { label: 'Offer', count: counts.offer, pctLabel: `${conv.interviewToOffer}%` },
  ];

  const maxCount = Math.max(1, ...rows.map((r) => r.count));
  const barMaxWidth = 220;
  const summaryText = buildFunnelSummary(funnel);

  return (
    <section className="dash-section" aria-labelledby="funnel-heading">
      <h2 id="funnel-heading" className="dash-section-title">
        Stage funnel
      </h2>

      <svg
        viewBox="0 0 420 168"
        width="100%"
        role="img"
        aria-labelledby="funnel-svg-title funnel-svg-desc"
      >
        <title id="funnel-svg-title">Application stage funnel</title>
        <desc id="funnel-svg-desc">{summaryText}</desc>

        {rows.map((row, index) => {
          const y = index * 40 + 10;
          const barWidth = Math.max(row.count > 0 ? 6 : 0, (row.count / maxCount) * barMaxWidth);
          return (
            <g key={row.label} transform={`translate(0, ${y})`}>
              <text
                x="0"
                y="18"
                fill="currentColor"
                fontSize="13"
                fontWeight="600"
              >
                {row.label}
              </text>
              <rect
                x="84"
                y="4"
                width={barWidth}
                height="20"
                rx="2"
                fill={row.label === 'Offer' ? 'var(--signal)' : 'currentColor'}
                className="funnel-bar"
              />
              <text
                x={84 + barWidth + 8}
                y="18"
                fill="currentColor"
                fontSize="12"
                fontFamily="var(--font-mono)"
              >
                {row.count}
                {row.pctLabel ? ` (${row.pctLabel})` : ''}
              </text>
            </g>
          );
        })}
      </svg>

      <p className="chart-summary">{summaryText}</p>
    </section>
  );
}
