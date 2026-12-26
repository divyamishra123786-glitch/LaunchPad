import { useMemo, useState } from 'react';
import { buildHeatmapGrid, buildHeatmapSummary } from '../lib/heatmap';

const LEVEL_OPACITY = {
  0: 0.06,
  1: 0.25,
  2: 0.48,
  3: 0.72,
  4: 1,
};

export default function YearHeatmap({
  dailyCounts = [],
  onDate,
  currentStreak = 0,
  longestStreak = 0,
}) {
  const [hoveredCell, setHoveredCell] = useState(null);

  const grid = useMemo(() => buildHeatmapGrid(dailyCounts, onDate), [dailyCounts, onDate]);
  const summary = buildHeatmapSummary(grid, currentStreak, longestStreak);

  const cellSize = 11;
  const gap = 3;
  const step = cellSize + gap;
  const width = 53 * step + 4;
  const height = 7 * step + 4;

  return (
    <section className="heatmap-section" aria-labelledby="heatmap-heading">
      <h2 id="heatmap-heading" className="dash-section-title">
        Year activity
      </h2>

      <div className="heatmap-scroll">
        <svg
          width={width}
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-labelledby="heatmap-title heatmap-desc"
        >
          <title id="heatmap-title">365-day DSA activity heatmap</title>
          <desc id="heatmap-desc">{summary}</desc>

          {grid.weeks.map((week, wIdx) =>
            week.map((cell, dIdx) => {
              if (cell.inFuture) return null;
              const x = wIdx * step + 2;
              const y = dIdx * step + 2;
              const label = `${cell.date}: ${cell.solves} solved, ${cell.reviews} reviewed`;

              return (
                <rect
                  key={cell.date}
                  x={x}
                  y={y}
                  width={cellSize}
                  height={cellSize}
                  rx="1"
                  className="heatmap-cell"
                  fill="var(--ink)"
                  fillOpacity={LEVEL_OPACITY[cell.level]}
                  stroke={cell.isToday ? 'var(--signal)' : 'none'}
                  strokeWidth={cell.isToday ? '1.5' : '0'}
                  tabIndex={0}
                  aria-label={label}
                  onMouseEnter={() => setHoveredCell(label)}
                  onFocus={() => setHoveredCell(label)}
                  onMouseLeave={() => setHoveredCell(null)}
                />
              );
            })
          )}
        </svg>
      </div>

      <div className="heatmap-tooltip mono" aria-live="polite">
        {hoveredCell || 'Hover or focus a day cell to inspect activity.'}
      </div>

      <p className="chart-summary">{summary}</p>
    </section>
  );
}
