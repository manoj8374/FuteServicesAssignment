import { describe, expect, it } from 'vitest';
import { pendingFacadeChange } from '../src/fixtures/changes.js';
import { createFakeServices } from '../src/fixtures/fakeServices.js';
import { ApiError } from '../src/services/apiClient.js';
import { RootStore } from '../src/stores/RootStore.js';

describe('ReviewStore', () => {
  it('loads only pending changes by default', async () => {
    const { review } = new RootStore(createFakeServices());
    await review.load();

    expect(review.changes).toHaveLength(3);
    expect(review.changes.every((change) => change.status === 'pending')).toBe(true);
  });

  it('switching the filter reloads the list', async () => {
    const { review } = new RootStore(createFakeServices());

    await review.setFilter('approved');
    expect(review.changes.map((c) => c.fieldName)).toEqual(['Clubhouse area']);

    await review.setFilter('all');
    expect(review.changes).toHaveLength(4);
  });

  it('removes a change from the pending list once it is approved', async () => {
    const { review } = new RootStore(createFakeServices());
    await review.load();

    const ok = await review.decide(pendingFacadeChange.id, 'approved', 'Looks right.');

    expect(ok).toBe(true);
    expect(review.changes.map((c) => c.id)).not.toContain(pendingFacadeChange.id);
    expect(review.notice).toBe('Entrance facade was approved.');
    expect(review.decidingId).toBeNull();
  });

  it('shows the server message and refreshes when the change was already decided', async () => {
    const services = createFakeServices();
    const { review } = new RootStore(services);
    await review.load();

    // Another reviewer gets there first.
    await services.changes.decide(pendingFacadeChange.id, 'rejected', 'No.');

    const ok = await review.decide(pendingFacadeChange.id, 'approved', 'Yes.');

    expect(ok).toBe(false);
    expect(review.notice).toBe('This change was already rejected.');
    expect(review.changes.map((c) => c.id)).not.toContain(pendingFacadeChange.id);
  });

  it('keeps a validation error next to the change it belongs to', async () => {
    const services = createFakeServices();
    services.changes.decide = async () => {
      throw new ApiError(400, 'VALIDATION_ERROR', 'Alpha requires a comment when a change is rejected.');
    };
    const { review } = new RootStore(services);
    await review.load();

    const ok = await review.decide(pendingFacadeChange.id, 'rejected', '');

    expect(ok).toBe(false);
    expect(review.decisionErrors[pendingFacadeChange.id]).toMatch(/requires a comment/);
    expect(review.changes).toHaveLength(3); // nothing was removed
  });
});
