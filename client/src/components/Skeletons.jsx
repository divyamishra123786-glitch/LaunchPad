export function BoardSkeleton() {
  return (
    <div className="board-scroll" role="status" aria-label="Loading board">
      {[1, 2, 3, 4].map((col) => (
        <div key={col} className="board-column" style={{ padding: '16px 12px', gap: '12px' }}>
          <div className="skeleton skeleton-line" style={{ width: '120px', height: '32px' }} />
          <div className="skeleton skeleton-block" style={{ height: '88px' }} />
          <div className="skeleton skeleton-block" style={{ height: '88px' }} />
          <div className="skeleton skeleton-block" style={{ height: '88px' }} />
        </div>
      ))}
    </div>
  );
}

export function ListSkeleton() {
  return (
    <div className="page-loading" role="status" aria-label="Loading applications">
      {[1, 2, 3, 4, 5].map((row) => (
        <div key={row} className="skeleton skeleton-line" style={{ height: '42px' }} />
      ))}
    </div>
  );
}

export function DashboardSkeleton() {
  return (
    <div className="page-loading" role="status" aria-label="Loading dashboard">
      <div className="skeleton skeleton-block" style={{ height: '120px' }} />
      <div className="skeleton skeleton-block" style={{ height: '220px' }} />
    </div>
  );
}
