const { execSync } = require('child_process')
const { AndroidConfig, withStringsXml } = require('expo/config-plugins')

// Which code a build was made from, shown in About so a report can be matched to it.
function commit() {
  if (process.env.EAS_BUILD_GIT_COMMIT_HASH) return process.env.EAS_BUILD_GIT_COMMIT_HASH.slice(0, 7)
  try {
    return execSync('git rev-parse --short=7 HEAD', { cwd: __dirname, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim()
  } catch {
    return undefined
  }
}

// The full name is cut off under an Android icon too. The iPhone's label is in app.json.
const withShortLabel = config => withStringsXml(config, c => {
  c.modResults = AndroidConfig.Strings.setStringItem([{ $: { name: 'app_name' }, _: 'Tiny Fist' }], c.modResults)
  return c
})

module.exports = ({ config }) => withShortLabel({
  ...config,
  extra: { ...config.extra, commit: commit() },
  // The repo is public, so the Firebase file comes from an EAS environment variable instead.
  android: { ...config.android, googleServicesFile: process.env.GOOGLE_SERVICES_JSON },
})
