// Access control: organisation isolation and role permissions are enforced
// by the server, whatever the client sends.
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import {
  closeDatabase,
  createComparison,
  fakeAi,
  loginAs,
  resetDatabase,
  uploadText,
  V1_TEXT,
} from './helpers.js';

const app = createApp({ aiClient: fakeAi() });
let ids;
let comparison;

beforeAll(async () => {
  ids = await resetDatabase();
  comparison = await createComparison(app, ids.alphaProjectId);
});
afterAll(closeDatabase);

describe('authentication', () => {
  it('rejects requests without a session', async () => {
    const res = await request(app).get('/api/projects');
    expect(res.status).toBe(401);
  });

  it('does not reveal test accounts unless the server opts in', async () => {
    const res = await request(app).get('/api/auth/demo-accounts');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ accounts: [], password: null });
  });

  it('rejects a wrong password', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'designer@alpha.test', password: 'wrong' });
    expect(res.status).toBe(401);
  });
});

describe('organisation isolation', () => {
  it('Beta Reviewer sees only Beta projects', async () => {
    const beta = await loginAs(app, 'reviewer@beta.test');
    const res = await beta.get('/api/projects');
    expect(res.body.projects.map((p) => p.name)).toEqual(['Maple Court']);
  });

  it('Beta Reviewer gets 404 for an Alpha project, its versions and its comparison', async () => {
    const beta = await loginAs(app, 'reviewer@beta.test');
    const versionId = comparison.fromVersionId;

    expect((await beta.get(`/api/projects/${ids.alphaProjectId}`)).status).toBe(404);
    expect((await beta.get(`/api/projects/${ids.alphaProjectId}/versions`)).status).toBe(404);
    expect((await beta.get(`/api/versions/${versionId}`)).status).toBe(404);
    expect((await beta.get(`/api/comparisons/${comparison.id}`)).status).toBe(404);
  });

  it('Beta Reviewer cannot see or decide Alpha changes', async () => {
    const beta = await loginAs(app, 'reviewer@beta.test');
    const changeId = comparison.changes[0].id;

    const list = await beta.get('/api/changes');
    expect(list.body.changes).toEqual([]);

    const decision = await beta
      .post(`/api/changes/${changeId}/decision`)
      .send({ decision: 'approved', comment: 'cross-org attempt' });
    expect(decision.status).toBe(404);

    // The change is untouched.
    const alpha = await loginAs(app, 'reviewer@alpha.test');
    const after = await alpha.get('/api/changes?status=pending');
    expect(after.body.changes.map((c) => c.id)).toContain(changeId);
  });
});

describe('role permissions', () => {
  it('a designer cannot approve a change', async () => {
    const designer = await loginAs(app, 'designer@alpha.test');
    const res = await designer
      .post(`/api/changes/${comparison.changes[0].id}/decision`)
      .send({ decision: 'approved', comment: 'self-approval attempt' });
    expect(res.status).toBe(403);
  });

  it('a marketing user cannot upload, approve, or see pending changes and versions', async () => {
    const marketing = await loginAs(app, 'marketing@alpha.test');

    const upload = await uploadText(marketing, ids.alphaProjectId, V1_TEXT, 'x.txt');
    expect(upload.status).toBe(403);

    const decision = await marketing
      .post(`/api/changes/${comparison.changes[0].id}/decision`)
      .send({ decision: 'approved', comment: '' });
    expect(decision.status).toBe(403);

    expect((await marketing.get('/api/changes?status=pending')).status).toBe(403);
    expect((await marketing.get(`/api/projects/${ids.alphaProjectId}/versions`)).status).toBe(403);
  });

  it('a reviewer cannot upload documents', async () => {
    const reviewer = await loginAs(app, 'reviewer@alpha.test');
    const res = await uploadText(reviewer, ids.alphaProjectId, V1_TEXT, 'x.txt');
    expect(res.status).toBe(403);
  });
});
