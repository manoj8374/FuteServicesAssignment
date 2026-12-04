// Fixtures mirror real API responses exactly, so stores and components can
// be tested without a backend. These are the shapes of GET /api/auth/me.

export const alphaOrganisation = {
  id: 1,
  name: 'Alpha',
  slug: 'alpha',
  brandColor: '#157173',
  logoText: 'Alpha Developers',
  requireRejectComment: true,
  requireApproveComment: false,
};

export const betaOrganisation = {
  id: 2,
  name: 'Beta',
  slug: 'beta',
  brandColor: '#7a3e9d',
  logoText: 'Beta Estates',
  requireRejectComment: true,
  requireApproveComment: true,
};

const user = (id, orgId, email, fullName, role, department) => ({
  id,
  orgId,
  email,
  fullName,
  role,
  department,
});

export const profiles = {
  alphaDesigner: {
    user: user(1, 1, 'designer@alpha.test', 'Alpha Designer', 'designer', 'design'),
    organisation: alphaOrganisation,
  },
  alphaReviewer: {
    user: user(2, 1, 'reviewer@alpha.test', 'Alpha Reviewer', 'reviewer', null),
    organisation: alphaOrganisation,
  },
  alphaMarketing: {
    user: user(3, 1, 'marketing@alpha.test', 'Alpha Marketing', 'marketing', 'marketing'),
    organisation: alphaOrganisation,
  },
  alphaSales: {
    user: user(4, 1, 'sales@alpha.test', 'Alpha Sales', 'sales', 'sales'),
    organisation: alphaOrganisation,
  },
  betaReviewer: {
    user: user(5, 2, 'reviewer@beta.test', 'Beta Reviewer', 'reviewer', null),
    organisation: betaOrganisation,
  },
};
