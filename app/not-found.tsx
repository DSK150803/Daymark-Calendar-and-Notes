export default function NotFound() {
  return (
    <main className="gate-page">
      <section className="gate-card" role="status">
        <div className="gate-logo">✦</div>
        <h1>Page not found</h1>
        <p>This address is not part of Daymark.</p>
        <a className="gate-secondary" href="/desk">Open Daymark</a>
      </section>
    </main>
  );
}
