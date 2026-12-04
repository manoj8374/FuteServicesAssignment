// GET /api/alerts for the Alpha Marketing user: one unread, one read.
export const marketingAlerts = {
  unreadCount: 1,
  alerts: [
    {
      id: 2,
      changeId: 4,
      department: 'marketing',
      message:
        'Cedar Heights: Clubhouse area changed from "1,200 sqm" to "1,350 sqm". Suggested action: Update area in listings. (AI-inferred impact)',
      createdAt: '2026-12-02T11:00:00.000Z',
      projectId: 1,
      projectName: 'Cedar Heights',
      isRead: false,
    },
    {
      id: 1,
      changeId: 9,
      department: 'marketing',
      message:
        'Cedar Heights: Show flat location changed from "Tower A" to "Tower B". Suggested action: Update site map.',
      createdAt: '2026-11-28T15:20:00.000Z',
      projectId: 1,
      projectName: 'Cedar Heights',
      isRead: true,
    },
  ],
};
