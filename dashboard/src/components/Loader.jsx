/** Centered animated spinner for dashboard loading states. */
export default function Loader({ label = 'Loading…', inline = false }) {
  return (
    <div className={`mt-loader ${inline ? 'is-inline' : ''}`} role="status" aria-live="polite">
      <span className="mt-spinner" aria-hidden="true" />
      {label ? <span className="mt-loader-label">{label}</span> : null}
    </div>
  )
}
