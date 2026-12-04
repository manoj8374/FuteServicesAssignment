import * as alertService from '../services/alert.service.js';

export async function listAlerts(req, res) {
  res.json(await alertService.listAlerts(req.user));
}

export async function markRead(req, res) {
  await alertService.markRead(req.user, req.valid.params.id);
  res.status(204).end();
}
