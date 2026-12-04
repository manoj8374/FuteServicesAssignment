import { Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import { RequireAuth, RequireRole } from './components/ProtectedRoute.jsx';
import AlertsPage from './pages/AlertsPage.jsx';
import ApprovedFeedPage from './pages/ApprovedFeedPage.jsx';
import DecisionHistoryPage from './pages/DecisionHistoryPage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import NotFoundPage from './pages/NotFoundPage.jsx';
import PendingReviewPage from './pages/PendingReviewPage.jsx';
import ProjectDetailPage from './pages/ProjectDetailPage.jsx';
import ProjectsPage from './pages/ProjectsPage.jsx';

const WORKFLOW_ROLES = ['designer', 'reviewer'];

// Route guards here only decide what to render. The server independently
// checks organisation and role on every API call.
export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />

      <Route element={<RequireAuth />}>
        <Route element={<Layout />}>
          <Route index element={<Navigate to="/projects" replace />} />
          <Route path="/projects" element={<ProjectsPage />} />
          <Route path="/projects/:id" element={<ProjectDetailPage />} />
          <Route path="/feed" element={<ApprovedFeedPage />} />
          <Route path="/alerts" element={<AlertsPage />} />

          <Route element={<RequireRole roles={WORKFLOW_ROLES} />}>
            <Route path="/review" element={<PendingReviewPage />} />
            <Route path="/decisions" element={<DecisionHistoryPage />} />
          </Route>

          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Route>
    </Routes>
  );
}
