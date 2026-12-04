import * as reviewService from '../services/review.service.js';

export async function listChanges(req, res) {
  res.json({ changes: await reviewService.listChanges(req.user, req.valid.query) });
}

export async function listApproved(req, res) {
  res.json({ changes: await reviewService.listApprovedChanges(req.user, req.valid.query) });
}

export async function decide(req, res) {
  const change = await reviewService.decide(req.user, req.valid.params.id, req.valid.body);
  res.json({ change });
}

export async function listDecisions(req, res) {
  res.json({ decisions: await reviewService.listDecisions(req.user) });
}
