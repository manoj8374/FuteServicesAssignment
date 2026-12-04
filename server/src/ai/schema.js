// The one definition of what the AI must return. It is used twice:
//   * prompt.js converts it into the Structured Outputs schema sent to
//     OpenAI, so the model is constrained to this shape;
//   * parseChanges.js validates the reply against it again before anything
//     is stored, so the application never trusts the model's output.
// (Zod plays the role here that Pydantic plays in a Python backend.)
import { z } from 'zod';
import { DEPARTMENTS } from '../constants.js';

const impactSchema = z.object({
  department: z.enum(DEPARTMENTS),
  suggested_action: z.string(),
  is_inferred: z.boolean(),
});

const changeSchema = z.object({
  field_name: z.string(),
  old_value: z.string().nullable(),
  new_value: z.string().nullable(),
  evidence_old: z.string().nullable(),
  evidence_new: z.string().nullable(),
  impacts: z.array(impactSchema),
});

export const aiReplySchema = z.object({
  changes: z.array(changeSchema),
});
