import { z } from 'zod';
import { CHANGE_STATUSES, DECISIONS } from '../constants.js';

// Positive integer that fits a PostgreSQL integer column.
const id = z.coerce.number().int().positive().max(2147483647);

export const idParam = z.object({ id });

export const loginBody = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(1).max(200),
});

export const createComparisonBody = z.object({
  fromVersionId: id,
  toVersionId: id,
});

export const listChangesQuery = z.object({
  status: z.enum(CHANGE_STATUSES).optional(),
  projectId: id.optional(),
});

export const approvedFeedQuery = z.object({
  projectId: id.optional(),
});

export const decisionBody = z.object({
  decision: z.enum(DECISIONS),
  comment: z.string().trim().max(1000).default(''),
});
