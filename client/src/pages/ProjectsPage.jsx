import { observer } from 'mobx-react-lite';
import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import StatusMessage from '../components/StatusMessage.jsx';
import { useStores } from '../stores/RootStore.js';

const ProjectsPage = observer(function ProjectsPage() {
  const { auth, projects } = useStores();

  useEffect(() => {
    projects.loadProjects();
  }, [projects]);

  return (
    <section>
      <h1>{auth.organisation.name} projects</h1>
      <StatusMessage
        loading={projects.projectsLoading}
        error={projects.projectsError}
        onRetry={() => projects.loadProjects()}
        empty={projects.projects.length === 0}
        emptyText="Your organisation has no projects yet."
      />
      <ul className="project-list">
        {projects.projects.map((project) => (
          <li key={project.id}>
            <Link className="card project-card" to={`/projects/${project.id}`}>
              <h2>{project.name}</h2>
              <p className="muted">
                {project.versionCount} document version{project.versionCount === 1 ? '' : 's'}
              </p>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
});

export default ProjectsPage;
