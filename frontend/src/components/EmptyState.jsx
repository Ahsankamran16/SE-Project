export default function EmptyState({ title, text, children }) {
  return (
    <div className="card empty">
      <h2>{title}</h2>
      {text && <p>{text}</p>}
      {children}
    </div>
  );
}
