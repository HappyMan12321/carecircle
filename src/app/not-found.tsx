import Link from 'next/link';
export default function NotFound() {
  return (
    <main className="standalone-page">
      <h1>That page isn’t in this circle.</h1>
      <p>Check the link or return to your shared space.</p>
      <Link className="btn primary" href="/dashboard">
        Go to dashboard
      </Link>
    </main>
  );
}
