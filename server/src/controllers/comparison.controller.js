import * as comparisonService from '../services/comparison.service.js';

// The AI client is taken from app.locals (set in app.js), so tests can
// supply a fake without touching this code.
const aiClientOf = (req) => req.app.locals.aiClient;

export async function listForProject(req, res) {
  const comparisons = await comparisonService.listForProject(req.user, req.valid.params.id);
  res.json({ comparisons });
}

export async function create(req, res) {
  const comparison = await comparisonService.createAndRun(
    req.user,
    req.valid.params.id,
    req.valid.body,
    aiClientOf(req)
  );
  res.status(201).json({ comparison });
}

export async function retry(req, res) {
  const comparison = await comparisonService.retry(
    req.user,
    req.valid.params.id,
    aiClientOf(req)
  );
  res.json({ comparison });
}

export async function get(req, res) {
  res.json({ comparison: await comparisonService.getComparison(req.user, req.valid.params.id) });
}
