import { observer } from 'mobx-react-lite';
import { useEffect, useState } from 'react';
import { useStores } from '../stores/RootStore.js';
import { capitalise, formatDateTime } from '../utils/format.js';
import ChangeCard from './ChangeCard.jsx';

// AI comparisons for the open project: run one (designer), see each run's
// status, retry a failed run, and read the changes a run produced.
const ComparisonPanel = observer(function ComparisonPanel() {
  const { auth, projects } = useStores();
  const { versions, comparisons, activeComparison } = projects;

  // Default selection: the two most recent versions (the list is newest first).
  const [fromId, setFromId] = useState('');
  const [toId, setToId] = useState('');
  useEffect(() => {
    setToId(versions[0] ? String(versions[0].id) : '');
    setFromId(versions[1] ? String(versions[1].id) : '');
  }, [versions]);

  const numberOf = (id) => versions.find((v) => String(v.id) === id)?.versionNumber;
  const validPair = fromId && toId && numberOf(fromId) < numberOf(toId);

  return (
    <section className="card">
      <h2>AI comparison</h2>

      {auth.isDesigner &&
        (versions.length < 2 ? (
          <p className="page-status">Upload at least two versions to run a comparison.</p>
        ) : (
          <form
            className="form-row"
            onSubmit={(event) => {
              event.preventDefault();
              projects.runComparison(Number(fromId), Number(toId));
            }}
          >
            <label>
              Older version{' '}
              <select value={fromId} onChange={(e) => setFromId(e.target.value)}>
                {versions.map((v) => (
                  <option key={v.id} value={v.id}>
                    Version {v.versionNumber}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Newer version{' '}
              <select value={toId} onChange={(e) => setToId(e.target.value)}>
                {versions.map((v) => (
                  <option key={v.id} value={v.id}>
                    Version {v.versionNumber}
                  </option>
                ))}
              </select>
            </label>
            <button type="submit" className="button button-primary" disabled={!validPair || projects.comparing}>
              {projects.comparing ? 'Running AI…' : 'Run AI comparison'}
            </button>
            {!validPair && <span className="muted">Choose an older version and a newer one.</span>}
          </form>
        ))}

      {projects.compareError && (
        <p className="message message-error" role="alert">
          {projects.compareError}
        </p>
      )}

      {comparisons.length === 0 ? (
        <p className="page-status">No comparisons have been run for this project yet.</p>
      ) : (
        <table className="table">
          <thead>
            <tr>
              <th>Versions</th>
              <th>Status</th>
              <th>Attempts</th>
              <th>Started</th>
              <th>Result</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {comparisons.map((comparison) => (
              <tr key={comparison.id} className={activeComparison?.id === comparison.id ? 'row-active' : ''}>
                <td>
                  Version {comparison.fromVersion} → {comparison.toVersion}
                </td>
                <td>
                  <span className={`badge badge-${comparison.status}`}>{capitalise(comparison.status)}</span>
                </td>
                <td>{comparison.attemptCount}</td>
                <td>{formatDateTime(comparison.createdAt)}</td>
                <td>
                  {comparison.status === 'failed'
                    ? comparison.errorMessage
                    : comparison.status === 'completed'
                      ? `${comparison.changeCount} change(s) found`
                      : 'In progress'}
                </td>
                <td className="button-row">
                  <button
                    type="button"
                    className="button button-small"
                    onClick={() => projects.showComparison(comparison.id)}
                  >
                    Show changes
                  </button>
                  {auth.isDesigner && comparison.status === 'failed' && (
                    <button
                      type="button"
                      className="button button-small button-primary"
                      disabled={projects.comparing}
                      onClick={() => projects.retryComparison(comparison.id)}
                    >
                      Retry
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {activeComparison && (
        <div className="comparison-changes">
          <h3>
            Changes from version {activeComparison.fromVersion} to version {activeComparison.toVersion}
          </h3>
          {activeComparison.status === 'failed' && (
            <p className="message message-warning">
              This comparison failed, so it has no changes. Your uploaded versions are safe
              {auth.isDesigner ? '; use Retry to run it again.' : '; a designer can retry it.'}
            </p>
          )}
          {activeComparison.status === 'completed' && activeComparison.changes.length === 0 && (
            <p className="page-status">The AI found no differences between these versions.</p>
          )}
          {activeComparison.changes.map((change) => (
            <ChangeCard key={change.id} change={change} />
          ))}
          {activeComparison.changes.some((change) => change.status === 'pending') && (
            <p className="muted">Pending changes are waiting for a reviewer on the Pending review page.</p>
          )}
        </div>
      )}
    </section>
  );
});

export default ComparisonPanel;
