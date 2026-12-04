import { observer } from 'mobx-react-lite';
import { useEffect } from 'react';
import ChangeCard from '../components/ChangeCard.jsx';
import StatusMessage from '../components/StatusMessage.jsx';
import { useStores } from '../stores/RootStore.js';

// Every approved change in the organisation, newest first. Pending and
// rejected changes never appear here: the server only returns approved ones.
const ApprovedFeedPage = observer(function ApprovedFeedPage() {
  const { feed } = useStores();

  useEffect(() => {
    feed.load();
  }, [feed]);

  return (
    <section>
      <h1>Approved changes</h1>
      <StatusMessage
        loading={feed.loading}
        error={feed.error}
        onRetry={() => feed.load()}
        empty={feed.changes.length === 0}
        emptyText="No changes have been approved yet."
      />
      {feed.changes.map((change) => (
        <ChangeCard key={change.id} change={change} />
      ))}
    </section>
  );
});

export default ApprovedFeedPage;
