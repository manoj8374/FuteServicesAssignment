export const ROLES = {
  DESIGNER: 'designer',
  REVIEWER: 'reviewer',
  MARKETING: 'marketing',
  SALES: 'sales',
};

// Must match the rows in the departments table.
export const DEPARTMENTS = ['design', 'marketing', 'sales'];

export const CHANGE_STATUSES = ['pending', 'approved', 'rejected'];
export const DECISIONS = ['approved', 'rejected'];

export const AUTH_COOKIE = 'cd_token';

// Roles allowed to see unapproved material (versions, comparisons, pending changes).
export const WORKFLOW_ROLES = [ROLES.DESIGNER, ROLES.REVIEWER];
