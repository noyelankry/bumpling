// The repo is public, so the Firebase file comes from an EAS environment variable instead.
module.exports = ({ config }) => ({
  ...config,
  android: { ...config.android, googleServicesFile: process.env.GOOGLE_SERVICES_JSON },
})
