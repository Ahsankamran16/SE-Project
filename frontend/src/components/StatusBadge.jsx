const LABELS = {
  draft: 'Draft',
  paid: 'Paid',
  submitted: 'Submitted',
  in_review: 'In review',
  released: 'Report ready',
  rejected: 'Rejected',
};

export default function StatusBadge({ status }) {
  return <span className={`badge badge-${status}`}>{LABELS[status] ?? status}</span>;
}
