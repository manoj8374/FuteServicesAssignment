import { observer } from 'mobx-react-lite';
import { useEffect } from 'react';
import ChangeCard from '../components/ChangeCard.jsx';
import DecisionForm from '../components/DecisionForm.jsx';
import StatusMessage from '../components/StatusMessage.jsx';
import { useStores } from '../stores/RootStore.js';
import { STATUS_FILTERS } from '../stores/ReviewStore.js';
import { capitalise } from '../utils/format.js';

// Changes waiting for a decision. Reviewers can approve or reject;
// designers can follow progress but not decide.
const PendingReviewPage = observer(function PendingReviewPage() {
  const { auth, review } = useStores();

  useEffect(() => {
    review.setFilter('pending');
  }, [review]);

  return (
    <section>
      <h1>Pending review</h1>

      <div className="form-row">
        <label htmlFor="status-filter">Show</label>
        <select
          id="status-filter"
          value={review.filter}
          onChange={(event) => review.setFilter(event.target.value)}
        >
          {STATUS_FILTERS.map((status) => (
            <option key={status} value={status}>
              {capitalise(status)}
            </option>
          ))}
        </select>
        {!auth.isReviewer && (
          <span className="muted">Only a reviewer can approve or reject changes.</span>
        )}
      </div>

      {review.notice && (
        <p className="message message-info" role="status">
          {review.notice}
        </p>
      )}

      <StatusMessage
        loading={review.loading}
        error={review.error}
        onRetry={() => review.load()}
        empty={review.changes.length === 0}
        emptyText={
          review.filter === 'pending'
            ? 'Nothing is waiting for review.'
            : 'No changes match this filter.'
        }
      />

      {!review.loading &&
        review.changes.map((change) => (
          <ChangeCard key={change.id} change={change}>
            {auth.isReviewer && change.status === 'pending' && <DecisionForm change={change} />}
          </ChangeCard>
        ))}
    </section>
  );
});

export default PendingReviewPage;
