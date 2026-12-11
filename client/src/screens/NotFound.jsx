import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <div className="auth-page">
      <div className="empty">
        <h3>Page not found</h3>
        <Link className="btn btn--primary" to="/">Back to dashboard</Link>
      </div>
    </div>
  );
}
