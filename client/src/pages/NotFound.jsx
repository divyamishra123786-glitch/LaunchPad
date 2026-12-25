import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <main className="empty-state">
      <h1>Page not found</h1>
      <p>The page you requested does not exist.</p>
      <Link to="/" className="btn btn-primary">
        Back to Board
      </Link>
    </main>
  );
}
