import assert from 'node:assert/strict'

// Public setting names only. Values remain in the release process, never the app.
export const macSigningInputs = [
  'CSC_LINK',
  'CSC_KEY_PASSWORD',
  'CSC_NAME',
  'APPLE_ID',
  'APPLE_APP_SPECIFIC_PASSWORD',
  'APPLE_TEAM_ID',
  'APPLE_KEYCHAIN_PROFILE',
  'APPLE_KEYCHAIN',
  'APPLE_API_KEY',
  'APPLE_API_KEY_ID',
  'APPLE_API_ISSUER',
]
export function validateMacSigning(env) {
  const requireValue = (name) =>
    assert.ok(
      env[name],
      `Mac signing setup is incomplete: configure ${name} before releasing. No version was changed.`,
    )
  assert.ok(
    env.CSC_LINK || env.CSC_NAME,
    'Mac signing setup is incomplete: configure CSC_LINK or CSC_NAME for the installed signing identity.',
  )
  if (env.CSC_LINK) requireValue('CSC_KEY_PASSWORD')
  // Follow electron-builder's own notarization credential precedence.
  if (env.APPLE_ID || env.APPLE_APP_SPECIFIC_PASSWORD) {
    for (const key of ['APPLE_ID', 'APPLE_APP_SPECIFIC_PASSWORD', 'APPLE_TEAM_ID'])
      requireValue(key)
  } else if (env.APPLE_API_KEY || env.APPLE_API_KEY_ID || env.APPLE_API_ISSUER) {
    for (const key of ['APPLE_API_KEY', 'APPLE_API_KEY_ID', 'APPLE_API_ISSUER']) requireValue(key)
  } else requireValue('APPLE_KEYCHAIN_PROFILE')
}
