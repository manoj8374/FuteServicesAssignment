import { observer } from 'mobx-react-lite';
import { useState } from 'react';
import { useStores } from '../stores/RootStore.js';

// Designer-only: uploads a TXT or text-based PDF as the next version.
const UploadForm = observer(function UploadForm() {
  const { projects } = useStores();
  const [file, setFile] = useState(null);
  const [inputKey, setInputKey] = useState(0); // changing the key clears the file input

  async function handleSubmit(event) {
    event.preventDefault();
    if (!file) return;
    const uploaded = await projects.uploadVersion(file);
    if (uploaded) {
      setFile(null);
      setInputKey((key) => key + 1);
    }
  }

  return (
    <form className="card" onSubmit={handleSubmit}>
      <h2>Upload a new version</h2>
      <p className="muted">
        TXT or text-based PDF. Each upload becomes the next version; earlier versions are kept.
      </p>
      <div className="form-row">
        <label htmlFor="version-file" className="visually-hidden">
          Document file
        </label>
        <input
          key={inputKey}
          id="version-file"
          type="file"
          accept=".txt,.pdf"
          onChange={(event) => setFile(event.target.files[0] ?? null)}
          disabled={projects.uploading}
        />
        <button type="submit" className="button button-primary" disabled={!file || projects.uploading}>
          {projects.uploading ? 'Uploading…' : 'Upload'}
        </button>
      </div>
      {projects.uploadError && (
        <p className="message message-error" role="alert">
          {projects.uploadError}
        </p>
      )}
      {projects.uploadMessage && (
        <p className="message message-success" role="status">
          {projects.uploadMessage}
        </p>
      )}
    </form>
  );
});

export default UploadForm;
