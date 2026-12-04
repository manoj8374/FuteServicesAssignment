import { observer } from 'mobx-react-lite';
import { useStores } from '../stores/RootStore.js';
import { formatDateTime } from '../utils/format.js';

// Version history for the open project. Versions are never overwritten;
// every upload stays listed here with its stored text.
const VersionList = observer(function VersionList() {
  const { projects } = useStores();
  const { versions, openVersion } = projects;

  return (
    <section className="card">
      <h2>Version history</h2>
      {versions.length === 0 ? (
        <p className="page-status">No documents have been uploaded for this project yet.</p>
      ) : (
        <table className="table">
          <thead>
            <tr>
              <th>Version</th>
              <th>File</th>
              <th>Uploaded by</th>
              <th>Uploaded at</th>
              <th>Content</th>
            </tr>
          </thead>
          <tbody>
            {versions.map((version) => (
              <tr key={version.id}>
                <td>Version {version.versionNumber}</td>
                <td>{version.filename}</td>
                <td>{version.uploadedByName}</td>
                <td>{formatDateTime(version.uploadedAt)}</td>
                <td className="button-row">
                  <button
                    type="button"
                    className="button button-small"
                    onClick={() => projects.toggleVersion(version.id)}
                  >
                    {openVersion?.id === version.id ? 'Hide' : 'View'}
                  </button>
                  {/* The original file, served by the API after its access checks. */}
                  {version.hasOriginalFile && (
                    <a className="button button-small" href={`/api/versions/${version.id}/file`} download>
                      Download
                    </a>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {openVersion && (
        <div className="version-content">
          <h3>
            Version {openVersion.versionNumber} — {openVersion.filename}
          </h3>
          <pre>{openVersion.contentText}</pre>
        </div>
      )}
    </section>
  );
});

export default VersionList;
