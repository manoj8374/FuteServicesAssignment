import { describe, expect, it } from 'vitest';
import { createFakeServices } from '../src/fixtures/fakeServices.js';
import { profiles } from '../src/fixtures/users.js';
import { RootStore } from '../src/stores/RootStore.js';

const storesFor = (profile) => new RootStore(createFakeServices({ profile }));

describe('AuthStore', () => {
  it('logs in with correct credentials and exposes the organisation', async () => {
    const { auth } = storesFor(profiles.alphaReviewer);

    expect(await auth.login('reviewer@alpha.test', 'correct-password')).toBe(true);
    expect(auth.isLoggedIn).toBe(true);
    expect(auth.user.fullName).toBe('Alpha Reviewer');
    expect(auth.organisation.name).toBe('Alpha');
    expect(auth.error).toBeNull();
  });

  it('stays logged out and reports the server message on a wrong password', async () => {
    const { auth } = storesFor(profiles.alphaReviewer);

    expect(await auth.login('reviewer@alpha.test', 'wrong')).toBe(false);
    expect(auth.isLoggedIn).toBe(false);
    expect(auth.error).toBe('Invalid email or password.');
  });

  it('derives what each role can see', async () => {
    const reviewer = storesFor(profiles.alphaReviewer).auth;
    await reviewer.init();
    expect(reviewer.isReviewer).toBe(true);
    expect(reviewer.canSeeWorkflow).toBe(true);
    expect(reviewer.hasDepartment).toBe(false);

    const marketing = storesFor(profiles.alphaMarketing).auth;
    await marketing.init();
    expect(marketing.isReviewer).toBe(false);
    expect(marketing.canSeeWorkflow).toBe(false);
    expect(marketing.hasDepartment).toBe(true);
  });

  it('reads the comment rule from the organisation settings', async () => {
    const alpha = storesFor(profiles.alphaReviewer).auth;
    await alpha.init();
    expect(alpha.commentRequired('approved')).toBe(false);
    expect(alpha.commentRequired('rejected')).toBe(true);

    const beta = storesFor(profiles.betaReviewer).auth;
    await beta.init();
    expect(beta.commentRequired('approved')).toBe(true);
  });

  it('clears every store when the session ends', async () => {
    const stores = storesFor(profiles.alphaReviewer);
    await stores.auth.init();
    await stores.projects.loadProjects();
    await stores.review.load();
    expect(stores.projects.projects).toHaveLength(1);

    stores.auth.sessionExpired();
    expect(stores.auth.isLoggedIn).toBe(false);
    expect(stores.auth.error).toMatch(/session expired/i);
    expect(stores.projects.projects).toEqual([]);
    expect(stores.review.changes).toEqual([]);
  });
});
