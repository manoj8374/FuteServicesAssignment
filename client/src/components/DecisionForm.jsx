import { observer } from 'mobx-react-lite';
import { useState } from 'react';
import { useStores } from '../stores/RootStore.js';

// Approve / reject controls for one pending change. Shown to reviewers only;
// the server rejects the request from any other role regardless.
const DecisionForm = observer(function DecisionForm({ change }) {
  const { auth, review } = useStores();
  const [comment, setComment] = useState('');
  const [localError, setLocalError] = useState(null);

  const busy = review.decidingId === change.id;
  const error = localError ?? review.decisionErrors[change.id];
  const inputId = `comment-${change.id}`;

  const requirement = [
    auth.commentRequired('approved') && 'approving',
    auth.commentRequired('rejected') && 'rejecting',
  ].filter(Boolean);

  async function submit(decision) {
    const trimmed = comment.trim();
    if (auth.commentRequired(decision) && !trimmed) {
      setLocalError(
        `A comment is required when ${decision === 'approved' ? 'approving' : 'rejecting'} a change.`
      );
      return;
    }
    setLocalError(null);
    await review.decide(change.id, decision, trimmed);
  }

  return (
    <div className="decision-form">
      <label htmlFor={inputId}>
        Reviewer comment
        {requirement.length > 0 && (
          <span className="muted"> (required when {requirement.join(' or ')})</span>
        )}
      </label>
      <textarea
        id={inputId}
        rows={2}
        maxLength={1000}
        value={comment}
        onChange={(event) => setComment(event.target.value)}
        disabled={busy}
      />
      {error && (
        <p className="message message-error" role="alert">
          {error}
        </p>
      )}
      <div className="button-row">
        {/* The server refuses to approve an unverified change; the button reflects that. */}
        <button
          type="button"
          className="button button-primary"
          disabled={busy || !change.evidenceVerified}
          title={change.evidenceVerified ? undefined : 'Unverified changes cannot be approved'}
          onClick={() => submit('approved')}
        >
          Approve
        </button>
        <button type="button" className="button button-danger" disabled={busy} onClick={() => submit('rejected')}>
          Reject
        </button>
      </div>
    </div>
  );
});

export default DecisionForm;
