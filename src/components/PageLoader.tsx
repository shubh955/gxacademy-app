// Shown by the loading.tsx files while a page's data is being fetched.
export default function PageLoader({ label = 'Loading…', admin = false }: { label?: string; admin?: boolean }) {
  return (
    <div className={'page-loader' + (admin ? ' admin' : '')} role="status" aria-live="polite">
      <span className="spinner" />
      <span className="muted">{label}</span>
    </div>
  );
}
