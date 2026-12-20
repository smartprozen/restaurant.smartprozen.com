import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="not-found">
      <span aria-hidden="true">\ud83c\udf7d\ufe0f</span>
      <h1>Page not found</h1>
      <p>The page you are looking for does not exist or was moved.</p>
      <Link href="/" className="btn btn--primary">
        Back to home
      </Link>
    </div>
  );
}
