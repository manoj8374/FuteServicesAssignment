// Changes as returned by GET /api/changes and inside GET /api/comparisons/:id.
// Between them they cover every case the UI must label:
//   pending / approved, verified / unverified evidence, inferred / stated impacts.

const base = {
  comparisonId: 1,
  projectId: 1,
  projectName: 'Cedar Heights',
  fromVersion: 1,
  toVersion: 2,
  createdAt: '2026-12-02T10:31:00.000Z',
};

export const pendingFacadeChange = {
  ...base,
  id: 1,
  fieldName: 'Entrance facade',
  oldValue: 'limestone',
  newValue: 'terracotta',
  evidenceOld: 'Entrance facade: limestone.',
  evidenceNew: 'Entrance facade: terracotta.',
  evidenceVerified: true,
  status: 'pending',
  impacts: [
    { department: 'design', suggestedAction: 'Revise facade drawings.', isInferred: false },
    { department: 'marketing', suggestedAction: 'Update brochure renders.', isInferred: true },
  ],
  decision: null,
};

export const pendingOpeningChange = {
  ...base,
  id: 2,
  fieldName: 'Sales gallery opening',
  oldValue: '15 March 2027',
  newValue: '22 March 2027',
  evidenceOld: 'Sales gallery opening: 15 March 2027.',
  evidenceNew: 'Sales gallery opening: 22 March 2027.',
  evidenceVerified: true,
  status: 'pending',
  impacts: [
    { department: 'sales', suggestedAction: 'Reschedule opening appointments.', isInferred: false },
  ],
  decision: null,
};

// A change the AI invented: its evidence is not in the documents.
export const unverifiedChange = {
  ...base,
  id: 3,
  fieldName: 'Parking spaces',
  oldValue: '100',
  newValue: '250',
  evidenceOld: 'Parking spaces: 100.',
  evidenceNew: 'Parking spaces: 250.',
  evidenceVerified: false,
  status: 'pending',
  impacts: [],
  decision: null,
};

export const approvedAreaChange = {
  ...base,
  id: 4,
  fieldName: 'Clubhouse area',
  oldValue: '1,200 sqm',
  newValue: '1,350 sqm',
  evidenceOld: 'Clubhouse area: 1,200 sqm.',
  evidenceNew: 'Clubhouse area: 1,350 sqm.',
  evidenceVerified: true,
  status: 'approved',
  impacts: [
    { department: 'marketing', suggestedAction: 'Update area in listings.', isInferred: true },
  ],
  decision: {
    decision: 'approved',
    comment: 'Confirmed with design lead.',
    decidedAt: '2026-12-02T11:00:00.000Z',
    reviewerName: 'Alpha Reviewer',
  },
};

export const changes = [
  pendingFacadeChange,
  pendingOpeningChange,
  unverifiedChange,
  approvedAreaChange,
];
