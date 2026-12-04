// Workflow: upload -> AI comparison -> review -> approved feed -> alerts,
// plus failure handling and AI reply parsing.
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { parseChanges } from '../src/ai/parseChanges.js';
import { createApp } from '../src/app.js';
import {
  AI_REPLY,
  closeDatabase,
  createComparison,
  fakeAi,
  loginAs,
  resetDatabase,
  timingOutAi,
  uploadText,
  V1_TEXT,
  V2_TEXT,
} from './helpers.js';

let ids;
beforeEach(async () => {
  ids = await resetDatabase();
});
afterAll(closeDatabase);

describe('AI reply parsing', () => {
  it('accepts a correct reply and verifies its evidence', () => {
    const changes = parseChanges(JSON.stringify(AI_REPLY), V1_TEXT, V2_TEXT);
    expect(changes).toHaveLength(3);
    expect(changes.every((c) => c.evidenceVerified)).toBe(true);
    expect(changes[0]).toMatchObject({ fieldName: 'Entrance facade', newValue: 'terracotta' });
  });

  it('flags an invented change whose evidence is not in the documents', () => {
    const invented = {
      changes: [
        {
          field_name: 'Parking spaces',
          old_value: '100',
          new_value: '250',
          evidence_old: 'Parking spaces: 100.',
          evidence_new: 'Parking spaces: 250.',
          impacts: [],
        },
      ],
    };
    const [change] = parseChanges(JSON.stringify(invented), V1_TEXT, V2_TEXT);
    expect(change.evidenceVerified).toBe(false);
  });

  it('drops a "change" whose old and new values are the same', () => {
    const noChange = {
      changes: [
        {
          field_name: 'Apartment mix',
          old_value: '2 and 3 BHK',
          new_value: '2 and 3 BHK',
          evidence_old: 'Apartment mix: 2 and 3 BHK.',
          evidence_new: 'Apartment mix: 2 and 3 BHK.',
          impacts: [],
        },
      ],
    };
    expect(parseChanges(JSON.stringify(noChange), V1_TEXT, V2_TEXT)).toEqual([]);
  });

  it('rejects replies that are not JSON or have the wrong shape', () => {
    expect(() => parseChanges('not json', V1_TEXT, V2_TEXT)).toThrow(/not valid JSON/);
    expect(() => parseChanges('{"changes":"none"}', V1_TEXT, V2_TEXT)).toThrow(/expected structure/);
  });
});

describe('document upload', () => {
  it('stores versions with increasing numbers and never overwrites', async () => {
    const app = createApp({ aiClient: fakeAi() });
    const designer = await loginAs(app, 'designer@alpha.test');

    const first = await uploadText(designer, ids.alphaProjectId, V1_TEXT, 'v1.txt');
    const second = await uploadText(designer, ids.alphaProjectId, V2_TEXT, 'v2.txt');
    expect(first.status).toBe(201);
    expect(first.body.version.versionNumber).toBe(1);
    expect(second.body.version.versionNumber).toBe(2);

    const stored = await designer.get(`/api/versions/${first.body.version.id}`);
    expect(stored.body.version.contentText).toBe(V1_TEXT);
    expect(stored.body.version.uploadedByName).toBe('Alpha Designer');
  });

  it('keeps the original file in storage and serves it back unchanged', async () => {
    const app = createApp({ aiClient: fakeAi() });
    const designer = await loginAs(app, 'designer@alpha.test');
    const original = Buffer.from(V1_TEXT + '\n\n  trailing whitespace kept  \n');

    const upload = await designer
      .post(`/api/projects/${ids.alphaProjectId}/versions`)
      .attach('file', original, 'brief v1.txt');
    expect(upload.body.version.hasOriginalFile).toBe(true);
    expect(upload.body.version).not.toHaveProperty('storageKey'); // stays server-side

    const download = await designer
      .get(`/api/versions/${upload.body.version.id}/file`)
      .buffer(true)
      .parse((res, done) => {
        const chunks = [];
        res.on('data', (chunk) => chunks.push(chunk));
        res.on('end', () => done(null, Buffer.concat(chunks)));
      });
    expect(download.status).toBe(200);
    expect(download.headers['content-type']).toMatch(/text\/plain/);
    expect(download.headers['content-disposition']).toMatch(/attachment; filename="brief v1.txt"/);
    expect(download.body.equals(original)).toBe(true); // byte-for-byte

    // Other organisations and non-workflow roles cannot download it.
    const beta = await loginAs(app, 'reviewer@beta.test');
    const marketing = await loginAs(app, 'marketing@alpha.test');
    expect((await beta.get(`/api/versions/${upload.body.version.id}/file`)).status).toBe(404);
    expect((await marketing.get(`/api/versions/${upload.body.version.id}/file`)).status).toBe(403);
  });

  it('rejects invalid files with a 400 and stores nothing', async () => {
    const app = createApp({ aiClient: fakeAi() });
    const designer = await loginAs(app, 'designer@alpha.test');
    const upload = (buffer, name) =>
      designer.post(`/api/projects/${ids.alphaProjectId}/versions`).attach('file', buffer, name);

    expect((await upload(Buffer.from('hello'), 'image.png')).status).toBe(400);
    expect((await upload(Buffer.from('   \n  '), 'blank.txt')).status).toBe(400);
    expect((await upload(Buffer.from('not really a pdf'), 'fake.pdf')).status).toBe(400);
    expect((await upload(Buffer.from([0x00, 0xff, 0x00]), 'binary.txt')).status).toBe(400);
    const noFile = await designer.post(`/api/projects/${ids.alphaProjectId}/versions`);
    expect(noFile.status).toBe(400);

    const versions = await designer.get(`/api/projects/${ids.alphaProjectId}/versions`);
    expect(versions.body.versions).toEqual([]);
  });
});

describe('review workflow', () => {
  it('keeps changes out of the feed until a reviewer approves, then alerts the affected departments', async () => {
    const app = createApp({ aiClient: fakeAi() });
    const comparison = await createComparison(app, ids.alphaProjectId);
    expect(comparison.status).toBe('completed');
    expect(comparison.changes).toHaveLength(3);
    expect(comparison.changes.every((c) => c.status === 'pending')).toBe(true);

    const reviewer = await loginAs(app, 'reviewer@alpha.test');
    const marketing = await loginAs(app, 'marketing@alpha.test');
    const sales = await loginAs(app, 'sales@alpha.test');

    // Nothing is visible to Marketing before approval.
    expect((await marketing.get('/api/changes/approved')).body.changes).toEqual([]);
    expect((await marketing.get('/api/alerts')).body.alerts).toEqual([]);

    // Approve the facade change (affects marketing and design, not sales).
    const facade = comparison.changes.find((c) => c.fieldName === 'Entrance facade');
    const approval = await reviewer
      .post(`/api/changes/${facade.id}/decision`)
      .send({ decision: 'approved', comment: 'Confirmed with design lead.' });
    expect(approval.status).toBe(200);
    expect(approval.body.change.status).toBe('approved');

    const feed = await marketing.get('/api/changes/approved');
    expect(feed.body.changes.map((c) => c.fieldName)).toEqual(['Entrance facade']);
    expect(feed.body.changes[0].decision.reviewerName).toBe('Alpha Reviewer');

    const marketingAlerts = await marketing.get('/api/alerts');
    expect(marketingAlerts.body.unreadCount).toBe(1);
    expect(marketingAlerts.body.alerts[0].message).toContain('terracotta');
    expect((await sales.get('/api/alerts')).body.alerts).toEqual([]);

    // Marking as read is per user.
    const alertId = marketingAlerts.body.alerts[0].id;
    expect((await marketing.post(`/api/alerts/${alertId}/read`)).status).toBe(204);
    expect((await marketing.get('/api/alerts')).body.unreadCount).toBe(0);
    expect((await sales.post(`/api/alerts/${alertId}/read`)).status).toBe(404);
  });

  it('allows exactly one decision per change', async () => {
    const app = createApp({ aiClient: fakeAi() });
    const comparison = await createComparison(app, ids.alphaProjectId);
    const reviewer = await loginAs(app, 'reviewer@alpha.test');
    const url = `/api/changes/${comparison.changes[0].id}/decision`;

    const first = await reviewer.post(url).send({ decision: 'approved', comment: 'ok' });
    const second = await reviewer.post(url).send({ decision: 'rejected', comment: 'changed my mind' });
    expect(first.status).toBe(200);
    expect(second.status).toBe(409);

    const history = await reviewer.get('/api/decisions');
    expect(history.body.decisions).toHaveLength(1);
    expect(history.body.decisions[0].decision).toBe('approved');
  });

  it('rejected changes create no alerts and require a comment', async () => {
    const app = createApp({ aiClient: fakeAi() });
    const comparison = await createComparison(app, ids.alphaProjectId);
    const reviewer = await loginAs(app, 'reviewer@alpha.test');
    const marketing = await loginAs(app, 'marketing@alpha.test');
    const url = `/api/changes/${comparison.changes[0].id}/decision`;

    const withoutComment = await reviewer.post(url).send({ decision: 'rejected' });
    expect(withoutComment.status).toBe(400);

    const rejected = await reviewer.post(url).send({ decision: 'rejected', comment: 'Not agreed.' });
    expect(rejected.status).toBe(200);
    expect((await marketing.get('/api/changes/approved')).body.changes).toEqual([]);
    expect((await marketing.get('/api/alerts')).body.alerts).toEqual([]);
  });
});

describe('unsupported AI changes', () => {
  it('flags a change the documents do not support, blocks its approval, and allows rejection', async () => {
    const invented = {
      changes: [
        {
          field_name: 'Parking spaces',
          old_value: '100',
          new_value: '250',
          evidence_old: 'Parking spaces: 100.',
          evidence_new: 'Parking spaces: 250.',
          impacts: [
            { department: 'marketing', suggested_action: 'Advertise more parking.', is_inferred: true },
          ],
        },
      ],
    };
    const app = createApp({ aiClient: fakeAi(invented) });
    const comparison = await createComparison(app, ids.alphaProjectId);
    const [change] = comparison.changes;
    expect(change.evidenceVerified).toBe(false);

    const reviewer = await loginAs(app, 'reviewer@alpha.test');
    const marketing = await loginAs(app, 'marketing@alpha.test');
    const url = `/api/changes/${change.id}/decision`;

    const approval = await reviewer.post(url).send({ decision: 'approved', comment: 'Looks fine.' });
    expect(approval.status).toBe(422);
    expect(approval.body.error.code).toBe('UNVERIFIED_CHANGE');

    // Nothing happened: still pending, no decision recorded, no feed entry, no alert.
    expect((await reviewer.get('/api/changes?status=pending')).body.changes).toHaveLength(1);
    expect((await reviewer.get('/api/decisions')).body.decisions).toEqual([]);
    expect((await marketing.get('/api/changes/approved')).body.changes).toEqual([]);
    expect((await marketing.get('/api/alerts')).body.alerts).toEqual([]);

    const rejection = await reviewer.post(url).send({ decision: 'rejected', comment: 'Not in the documents.' });
    expect(rejection.status).toBe(200);
    expect(rejection.body.change.status).toBe('rejected');
  });
});

describe('AI failure handling', () => {
  it('marks the comparison failed on timeout, keeps the uploads, and succeeds on retry', async () => {
    const failingApp = createApp({ aiClient: timingOutAi() });
    const designer = await loginAs(failingApp, 'designer@alpha.test');
    const v1 = await uploadText(designer, ids.alphaProjectId, V1_TEXT, 'v1.txt');
    const v2 = await uploadText(designer, ids.alphaProjectId, V2_TEXT, 'v2.txt');

    const failed = await designer.post(`/api/projects/${ids.alphaProjectId}/comparisons`).send({
      fromVersionId: v1.body.version.id,
      toVersionId: v2.body.version.id,
    });
    expect(failed.status).toBe(502);
    expect(failed.body.error.code).toBe('AI_TIMEOUT');
    const { comparisonId } = failed.body.error.details;

    const stored = await designer.get(`/api/comparisons/${comparisonId}`);
    expect(stored.body.comparison).toMatchObject({ status: 'failed', attemptCount: 1 });
    expect(stored.body.comparison.changes).toEqual([]);
    const versions = await designer.get(`/api/projects/${ids.alphaProjectId}/versions`);
    expect(versions.body.versions).toHaveLength(2);

    // Same database, AI working again.
    const workingApp = createApp({ aiClient: fakeAi() });
    const designerAgain = await loginAs(workingApp, 'designer@alpha.test');
    const retried = await designerAgain.post(`/api/comparisons/${comparisonId}/retry`);
    expect(retried.status).toBe(200);
    expect(retried.body.comparison).toMatchObject({ status: 'completed', attemptCount: 2 });
    expect(retried.body.comparison.changes).toHaveLength(3);

    // A completed comparison cannot be run again.
    expect((await designerAgain.post(`/api/comparisons/${comparisonId}/retry`)).status).toBe(409);
  });

  it('fails cleanly when the AI returns an unusable reply', async () => {
    const app = createApp({
      aiClient: { compare: async () => ({ rawText: 'Sorry, I cannot help.', model: 'fake' }) },
    });
    const designer = await loginAs(app, 'designer@alpha.test');
    const v1 = await uploadText(designer, ids.alphaProjectId, V1_TEXT, 'v1.txt');
    const v2 = await uploadText(designer, ids.alphaProjectId, V2_TEXT, 'v2.txt');

    const res = await designer.post(`/api/projects/${ids.alphaProjectId}/comparisons`).send({
      fromVersionId: v1.body.version.id,
      toVersionId: v2.body.version.id,
    });
    expect(res.status).toBe(502);
    expect(res.body.error.code).toBe('AI_BAD_RESPONSE');
    expect(res.body.error.details.retryable).toBe(true);
  });
});
