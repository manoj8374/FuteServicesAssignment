// In-memory stand-ins for the real services, built from the fixtures.
// Same method names and return shapes as src/services, so a RootStore built
// with these behaves like the real app without any network.
//
//   const stores = new RootStore(createFakeServices());
//   const stores = new RootStore(createFakeServices({ profile: profiles.alphaMarketing }));
//
// Individual methods can be replaced in a test to simulate failures.
import { ApiError } from '../services/apiClient.js';
import { marketingAlerts } from './alerts.js';
import { changes as changeFixtures } from './changes.js';
import { completedComparison } from './comparisons.js';
import { projects as projectFixtures, versions as versionFixtures } from './projects.js';
import { profiles } from './users.js';

const copy = (value) => structuredClone(value);
const notFound = (what) => new ApiError(404, 'NOT_FOUND', `${what} not found.`);

export function createFakeServices({ profile = profiles.alphaReviewer } = {}) {
  // Each call gets its own copy of the data, so tests cannot affect each other.
  const data = {
    projects: copy(projectFixtures),
    versions: copy(versionFixtures),
    comparison: copy(completedComparison),
    changes: copy(changeFixtures),
    alerts: copy(marketingAlerts.alerts),
  };

  return {
    auth: {
      login: async (email, password) => {
        if (email !== profile.user.email || password !== 'correct-password') {
          throw new ApiError(401, 'UNAUTHORIZED', 'Invalid email or password.');
        }
        return copy(profile);
      },
      logout: async () => null,
      me: async () => copy(profile),
      demoAccounts: async () => ({ accounts: [], password: null }),
    },

    projects: {
      list: async () => copy(data.projects),
      get: async (projectId) => {
        const project = data.projects.find((p) => p.id === Number(projectId));
        if (!project) throw notFound('Project');
        return copy(project);
      },
      listVersions: async () => copy(data.versions),
      getVersion: async (versionId) => {
        const version = data.versions.find((v) => v.id === Number(versionId));
        if (!version) throw notFound('Document version');
        return copy(version);
      },
      uploadVersion: async (projectId, file) => {
        const version = {
          ...copy(data.versions[0]),
          id: data.versions.length + 1,
          versionNumber: data.versions.length + 1,
          filename: file.name,
        };
        data.versions.unshift(version);
        return copy(version);
      },
    },

    comparisons: {
      listForProject: async () => {
        const { changes, ...summary } = data.comparison;
        return [copy(summary)];
      },
      get: async () => copy(data.comparison),
      run: async () => copy(data.comparison),
      retry: async () => copy(data.comparison),
    },

    changes: {
      list: async ({ status } = {}) =>
        copy(data.changes.filter((change) => !status || change.status === status)),
      listApproved: async () => copy(data.changes.filter((c) => c.status === 'approved')),
      decide: async (changeId, decision, comment) => {
        const change = data.changes.find((c) => c.id === changeId);
        if (!change) throw notFound('Change');
        if (change.status !== 'pending') {
          throw new ApiError(409, 'CONFLICT', `This change was already ${change.status}.`);
        }
        change.status = decision;
        change.decision = {
          decision,
          comment,
          decidedAt: '2026-12-03T09:00:00.000Z',
          reviewerName: profile.user.fullName,
        };
        return copy(change);
      },
      listDecisions: async () => [],
    },

    alerts: {
      list: async () => ({
        alerts: copy(data.alerts),
        unreadCount: data.alerts.filter((a) => !a.isRead).length,
      }),
      markRead: async (alertId) => {
        const alert = data.alerts.find((a) => a.id === alertId);
        if (!alert) throw notFound('Alert');
        alert.isRead = true;
        return null;
      },
    },
  };
}
