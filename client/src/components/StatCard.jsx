export default function StatCard({ label, children, hint }) {
  return (
    <div className="card stat">
      <span className="stat__label">{label}</span>
      <span className="stat__value">{children}</span>
      {hint && <span className="stat__hint">{hint}</span>}
    </div>
  );
}
