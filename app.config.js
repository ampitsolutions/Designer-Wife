// Extends app.json. The website build sets EXPO_WEB_BASE_URL (e.g. "/designer-wife" for GitHub Pages)
// so the site works under a sub-path; phone builds and Expo Go never set it.
module.exports = ({ config }) => ({
  ...config,
  experiments: {
    ...config.experiments,
    ...(process.env.EXPO_WEB_BASE_URL ? { baseUrl: process.env.EXPO_WEB_BASE_URL } : {}),
  },
});
