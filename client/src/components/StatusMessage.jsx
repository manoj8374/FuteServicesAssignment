// One consistent way to show loading, error and empty states.
// Renders nothing when there is nothing to say.
export default function StatusMessage({ loading, error, empty, emptyText, onRetry }) {
  if (loading) return <p className="page-status">Loading…</p>;
  if (error) {
    return (
      <p className="message message-error" role="alert">
        {error}{' '}
        {onRetry && (
          <button type="button" className="button button-small" onClick={onRetry}>
            Try again
          </button>
        )}
      </p>
    );
  }
  if (empty) return <p className="page-status">{emptyText}</p>;
  return null;
}
