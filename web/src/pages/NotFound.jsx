import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <div className="container empty">
      <h1 className="big-404">404</h1>
      <h3>We couldn't find that page</h3>
      <p className="muted">It may have moved, or the link might be broken.</p>
      <Link to="/" className="btn btn-primary">Go home</Link>
    </div>
  );
}
