import { describe, expect, it } from 'vitest';
import { completedComparison, failedComparison } from '../src/fixtures/comparisons.js';
import { createFakeServices } from '../src/fixtures/fakeServices.js';
import { profiles } from '../src/fixtures/users.js';
import { ApiError } from '../src/services/apiClient.js';
import { RootStore } from '../src/stores/RootStore.js';

async function designerStores(services) {
  const stores = new RootStore(services);
  await stores.auth.init();
  await stores.projects.loadProject(1);
  return stores;
}

describe('ProjectStore', () => {
  it('loads a project with its versions and latest comparison', async () => {
    const services = createFakeServices({ profile: profiles.alphaDesigner });
    const { projects } = await designerStores(services);

    expect(projects.project.name).toBe('Cedar Heights');
    expect(projects.versions.map((v) => v.versionNumber)).toEqual([2, 1]);
    expect(projects.activeComparison.changes).toHaveLength(4);
  });

  it('reports a project in another organisation as not found', async () => {
    const services = createFakeServices({ profile: profiles.betaReviewer });
    const stores = new RootStore(services);
    await stores.auth.init();
    await stores.projects.loadProject(999);

    expect(stores.projects.project).toBeNull();
    expect(stores.projects.projectError).toBe('Project not found.');
  });

  it('does not load versions or comparisons for a marketing user', async () => {
    const services = createFakeServices({ profile: profiles.alphaMarketing });
    const { projects } = await designerStores(services);

    expect(projects.project.name).toBe('Cedar Heights');
    expect(projects.versions).toEqual([]);
    expect(projects.comparisons).toEqual([]);
  });

  it('shows the failure and keeps the comparison retryable when the AI times out', async () => {
    const services = createFakeServices({ profile: profiles.alphaDesigner });
    let aiWorking = false;
    const current = () => (aiWorking ? completedComparison : failedComparison);
    services.comparisons.get = async () => current();
    services.comparisons.listForProject = async () => [current()];
    services.comparisons.run = async () => {
      throw new ApiError(502, 'AI_TIMEOUT', 'AI request timed out after 20 seconds.', {
        comparisonId: 1,
        retryable: true,
      });
    };
    services.comparisons.retry = async () => {
      aiWorking = true;
      return completedComparison;
    };
    const { projects } = await designerStores(services);

    await projects.runComparison(1, 2);
    expect(projects.compareError).toBe('AI request timed out after 20 seconds.');
    expect(projects.activeComparison.status).toBe('failed');
    expect(projects.versions).toHaveLength(2); // uploads are untouched
    expect(projects.comparing).toBe(false);

    await projects.retryComparison(1);
    expect(projects.compareError).toBeNull();
    expect(projects.activeComparison.status).toBe('completed');
    expect(projects.activeComparison.changes).toHaveLength(4);
  });

  it('shows the server message when an upload is rejected', async () => {
    const services = createFakeServices({ profile: profiles.alphaDesigner });
    services.projects.uploadVersion = async () => {
      throw new ApiError(400, 'VALIDATION_ERROR', 'Only .txt and text-based .pdf files are accepted.');
    };
    const { projects } = await designerStores(services);

    const ok = await projects.uploadVersion({ name: 'photo.png' });
    expect(ok).toBe(false);
    expect(projects.uploadError).toBe('Only .txt and text-based .pdf files are accepted.');
    expect(projects.versions).toHaveLength(2);
  });
});
