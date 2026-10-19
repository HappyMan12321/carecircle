'use client';
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="standalone-page">
      <h1>We couldn’t bring your circle together.</h1>
      <p>Please try again in a moment.</p>
      <button className="btn primary" onClick={reset}>
        Try again
      </button>
    </main>
  );
}
