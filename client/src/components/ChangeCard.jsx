import { capitalise, formatDateTime } from '../utils/format.js';

// Displays one AI-detected change: old and new value, the evidence from each
// version, the affected departments, and the decision once there is one.
// Pass a <DecisionForm> as children to make it actionable.
export default function ChangeCard({ change, children }) {
  const { decision } = change;

  return (
    <article className="card change-card" data-testid="change-card">
      <header className="change-header">
        <div>
          <h3>{change.fieldName}</h3>
          <p className="muted">
            {change.projectName} · version {change.fromVersion} → version {change.toVersion}
          </p>
        </div>
        <span className={`badge badge-${change.status}`}>{capitalise(change.status)}</span>
      </header>

      <p className="change-values">
        <span className="value-old">{change.oldValue ?? 'Not present'}</span>
        <span aria-hidden="true"> → </span>
        <span className="value-new">{change.newValue ?? 'Removed'}</span>
      </p>

      {!change.evidenceVerified && (
        <p className="message message-warning" role="note">
          <strong>Unverified:</strong> the AI's evidence was not found in the stored documents.
          This change cannot be approved; it can only be rejected.
        </p>
      )}

      <div className="evidence">
        <figure>
          <figcaption>Evidence in version {change.fromVersion}</figcaption>
          <blockquote>{change.evidenceOld ?? 'No evidence given.'}</blockquote>
        </figure>
        <figure>
          <figcaption>Evidence in version {change.toVersion}</figcaption>
          <blockquote>{change.evidenceNew ?? 'No evidence given.'}</blockquote>
        </figure>
      </div>

      <h4>Affected departments</h4>
      {change.impacts.length === 0 ? (
        <p className="muted">The AI did not identify an affected department.</p>
      ) : (
        <ul className="impacts">
          {change.impacts.map((impact) => (
            <li key={impact.department}>
              <span className="badge badge-department">{capitalise(impact.department)}</span>
              <span>{impact.suggestedAction}</span>
              {impact.isInferred && (
                <span className="badge badge-inferred" title="This impact is the AI's assumption, not stated in the documents">
                  AI-inferred
                </span>
              )}
            </li>
          ))}
        </ul>
      )}

      {decision && (
        <p className="decision-line">
          {capitalise(decision.decision)} by {decision.reviewerName} on{' '}
          {formatDateTime(decision.decidedAt)}
          {decision.comment && <> — “{decision.comment}”</>}
        </p>
      )}

      {children}
    </article>
  );
}
