import { errorLines } from '../api/customerApi';

// <Notice kind="ok">Saved.</Notice>   or   <Notice error={err} />
export default function Notice({ kind = 'error', error, children }) {
  if (error) {
    const [first, ...rest] = errorLines(error);
    return (
      <div className="notice notice-error" role="alert">
        {first}
        {rest.length > 0 && <ul>{rest.map((l, i) => <li key={i}>{l}</li>)}</ul>}
      </div>
    );
  }
  if (!children) return null;
  return <div className={`notice notice-${kind}`} role={kind === 'error' ? 'alert' : 'status'}>{children}</div>;
}
