// Turns the raw AI reply into change records we are willing to store.
// Pure function: no database, no network. The AI is never trusted:
//   1. the reply must be JSON matching aiReplySchema, or the run fails;
//   2. "changes" where old and new are the same are dropped;
//   3. each value and evidence quote is checked against the stored document
//      text. A change whose evidence cannot be found is kept but marked
//      unverified: the reviewer sees it flagged and it cannot be approved.
import { AiError } from '../utils/errors.js';
import { aiReplySchema } from './schema.js';

const MAX_CHANGES = 100;

// Case and whitespace are ignored when matching text.
const normalise = (text) => (text ?? '').toLowerCase().replace(/\s+/g, ' ').trim();

const clean = (text, maxLength) => {
  const trimmed = (text ?? '').trim();
  return trimmed ? trimmed.slice(0, maxLength) : null;
};

// One side (old or new) is verified when its value and its evidence quote
// both literally appear in that version of the document. A side with no
// value (fact added or removed) has nothing to verify.
function sideVerified(documentText, value, evidence) {
  if (value === null) return true;
  const haystack = normalise(documentText);
  const quote = normalise(evidence);
  return quote.length > 0 && haystack.includes(quote) && haystack.includes(normalise(value));
}

export function parseChanges(rawText, oldText, newText) {
  let json;
  try {
    json = JSON.parse(rawText);
  } catch {
    throw new AiError('The AI reply was not valid JSON.', 'AI_BAD_RESPONSE');
  }

  const parsed = aiReplySchema.safeParse(json);
  if (!parsed.success) {
    throw new AiError('The AI reply did not have the expected structure.', 'AI_BAD_RESPONSE');
  }

  const changes = [];
  for (const item of parsed.data.changes.slice(0, MAX_CHANGES)) {
    const fieldName = clean(item.field_name, 200);
    const oldValue = clean(item.old_value, 500);
    const newValue = clean(item.new_value, 500);

    // Not a change: no field name, nothing on either side, or both sides equal.
    if (!fieldName || normalise(oldValue) === normalise(newValue)) continue;

    const evidenceOld = clean(item.evidence_old, 1000);
    const evidenceNew = clean(item.evidence_new, 1000);

    // Keep one impact per department (the database enforces this too).
    const impactsByDepartment = new Map();
    for (const impact of item.impacts) {
      const suggestedAction = clean(impact.suggested_action, 500);
      if (suggestedAction && !impactsByDepartment.has(impact.department)) {
        impactsByDepartment.set(impact.department, {
          department: impact.department,
          suggestedAction,
          isInferred: impact.is_inferred,
        });
      }
    }

    changes.push({
      fieldName,
      oldValue,
      newValue,
      evidenceOld,
      evidenceNew,
      evidenceVerified:
        sideVerified(oldText, oldValue, evidenceOld) &&
        sideVerified(newText, newValue, evidenceNew),
      impacts: [...impactsByDepartment.values()],
    });
  }
  return changes;
}
