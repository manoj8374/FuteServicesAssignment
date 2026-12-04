import { observer } from 'mobx-react-lite';
import { useEffect } from 'react';
import StatusMessage from '../components/StatusMessage.jsx';
import { useStores } from '../stores/RootStore.js';
import { capitalise, formatDateTime } from '../utils/format.js';

// The audit trail: every approve/reject decision with who made it and why.
const DecisionHistoryPage = observer(function DecisionHistoryPage() {
  const { review } = useStores();

  useEffect(() => {
    review.loadDecisions();
  }, [review]);

  return (
    <section>
      <h1>Decision history</h1>
      <StatusMessage
        loading={review.decisionsLoading}
        error={review.decisionsError}
        onRetry={() => review.loadDecisions()}
        empty={review.decisions.length === 0}
        emptyText="No decisions have been made yet."
      />
      {review.decisions.length > 0 && (
        <div className="card">
          <table className="table">
            <thead>
              <tr>
                <th>When</th>
                <th>Project</th>
                <th>Change</th>
                <th>Decision</th>
                <th>Reviewer</th>
                <th>Comment</th>
              </tr>
            </thead>
            <tbody>
              {review.decisions.map((decision) => (
                <tr key={decision.id}>
                  <td>{formatDateTime(decision.decidedAt)}</td>
                  <td>{decision.projectName}</td>
                  <td>
                    {decision.fieldName}: {decision.oldValue ?? 'not present'} →{' '}
                    {decision.newValue ?? 'removed'}
                  </td>
                  <td>
                    <span className={`badge badge-${decision.decision}`}>
                      {capitalise(decision.decision)}
                    </span>
                  </td>
                  <td>{decision.reviewerName}</td>
                  <td>{decision.comment || <span className="muted">No comment</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
});

export default DecisionHistoryPage;
