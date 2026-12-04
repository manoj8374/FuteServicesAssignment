// GET /api/projects
export const projects = [
  { id: 1, name: 'Cedar Heights', createdAt: '2026-12-01T09:00:00.000Z', versionCount: 2 },
];

const V1_TEXT =
  'Project: Cedar Heights (fictional). Entrance facade: limestone. Clubhouse area: 1,200 sqm. Sales gallery opening: 15 March 2027. Apartment mix: 2 and 3 BHK.';
const V2_TEXT =
  'Project: Cedar Heights (fictional). Entrance facade: terracotta. Clubhouse area: 1,350 sqm. Sales gallery opening: 22 March 2027. Apartment mix: 2 and 3 BHK.';

// GET /api/versions/:id (GET /api/projects/:id/versions returns the same
// rows without contentText), newest first.
export const versions = [
  {
    id: 2,
    projectId: 1,
    versionNumber: 2,
    filename: 'alpha-project-a-v2.txt',
    mimeType: 'text/plain',
    charCount: V2_TEXT.length,
    uploadedAt: '2026-12-02T10:30:00.000Z',
    uploadedByName: 'Alpha Designer',
    hasOriginalFile: true,
    contentText: V2_TEXT,
  },
  {
    id: 1,
    projectId: 1,
    versionNumber: 1,
    filename: 'alpha-project-a-v1.txt',
    mimeType: 'text/plain',
    charCount: V1_TEXT.length,
    uploadedAt: '2026-12-01T10:00:00.000Z',
    uploadedByName: 'Alpha Designer',
    hasOriginalFile: true,
    contentText: V1_TEXT,
  },
];
