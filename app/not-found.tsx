import Link from 'next/link';
import '@/components/app/app.css';

export default function NotFound() {
  return (
    <div className="cp-app">
      <main className="cp-main">
        <div className="cp-empty">
          <h1 className="cp-h2">This page isn’t here.</h1>
          <p className="cp-soft">The link may be old, or the page may have been deleted.</p>
          <Link href="/" className="cp-btn" data-kind="blue">
            Go home
          </Link>
        </div>
      </main>
    </div>
  );
}
