import { observer } from 'mobx-react-lite';
import { useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import ChangeCard from '../components/ChangeCard.jsx';
import ComparisonPanel from '../components/ComparisonPanel.jsx';
import StatusMessage from '../components/StatusMessage.jsx';
import UploadForm from '../components/UploadForm.jsx';
import VersionList from '../components/VersionList.jsx';
import { useStores } from '../stores/RootStore.js';

// One project. Designers and reviewers see the working material (versions,
// comparisons). Marketing and Sales see only this project's approved changes.
const ProjectDetailPage = observer(function ProjectDetailPage() {
  const { id } = useParams();
  const { auth, projects, feed } = useStores();

  useEffect(() => {
    projects.loadProject(id);
    if (!auth.canSeeWorkflow) feed.load(id);
  }, [id, projects, feed, auth.canSeeWorkflow]);

  const { project } = projects;

  return (
    <section>
      <p>
        <Link to="/projects">← All projects</Link>
      </p>

      {/* A project in another organisation gets the server's 404 here. */}
      <StatusMessage loading={projects.projectLoading} error={projects.projectError} />

      {project && (
        <>
          <h1>{project.name}</h1>

          {auth.canSeeWorkflow ? (
            <>
              {auth.isDesigner && <UploadForm />}
              <VersionList />
              <ComparisonPanel />
            </>
          ) : (
            <section>
              <h2>Approved changes</h2>
              <StatusMessage
                loading={feed.loading}
                error={feed.error}
                empty={feed.changes.length === 0}
                emptyText="No changes have been approved for this project yet."
              />
              {feed.changes.map((change) => (
                <ChangeCard key={change.id} change={change} />
              ))}
            </section>
          )}
        </>
      )}
    </section>
  );
});

export default ProjectDetailPage;
