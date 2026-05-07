const variants = {
  booked: 'badge-primary',
  fulfilled: 'badge-success',
  cancelled: 'badge-danger',
  noshow: 'badge-danger',
  arrived: 'badge-warning',
  pending: 'badge-warning',
  sandbox: 'badge-warning',
  production: 'badge-success',
  active: 'badge-success',
  expired: 'badge-danger',
};

export function Badge({ label, variant }) {
  const cls = variants[variant] || variants[label?.toLowerCase()] || 'badge-primary';
  return <span className={cls}>{label}</span>;
}
