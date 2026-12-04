import * as alertRepository from '../repositories/alert.repository.js';
import { NotFoundError } from '../utils/errors.js';

// Users see alerts addressed to their own department. A user without a
// department (for example a reviewer) has none.
export async function listAlerts(user) {
  if (!user.department) return { alerts: [], unreadCount: 0 };
  const alerts = await alertRepository.listForDepartment(
    user.orgId,
    user.department,
    user.id
  );
  return { alerts, unreadCount: alerts.filter((a) => !a.isRead).length };
}

export async function markRead(user, alertId) {
  const found =
    user.department &&
    (await alertRepository.markRead(user.orgId, alertId, user.department, user.id));
  if (!found) throw new NotFoundError('Alert');
}
