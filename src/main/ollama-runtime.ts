import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { existsSync } from 'node:fs'
import { writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { basename, join } from 'node:path'

const execute = promisify(execFile)
/** Keep the OS's normal downloaded-app prompts; never remove quarantine or run install scripts. */
export async function markOllamaInstaller(path: string, platform: string) {
  if (!/^[a-f0-9]{64}-(OllamaSetup\.exe|Ollama\.dmg)$/.test(basename(path)))
    throw new Error('Unverified installer path.')
  if (platform === 'win32') {
    await writeFile(
      `${path}:Zone.Identifier`,
      '[ZoneTransfer]\r\nZoneId=3\r\nHostUrl=https://github.com/ollama/ollama/releases\r\n',
    )
  } else if (platform === 'darwin') {
    await execute(
      '/usr/bin/xattr',
      [
        '-w',
        'com.apple.quarantine',
        `0083;${Math.floor(Date.now() / 1000).toString(16)};CERMS;`,
        path,
      ],
      { timeout: 10000 },
    )
  } else throw new Error('Setup is available on Windows and Mac.')
}
export async function startInstalledOllama(
  platform: string,
  openPath: (path: string) => Promise<string>,
) {
  const paths =
    platform === 'darwin'
      ? ['/Applications/Ollama.app', join(homedir(), 'Applications', 'Ollama.app')]
      : platform === 'win32' && process.env.LOCALAPPDATA
        ? [join(process.env.LOCALAPPDATA, 'Programs', 'Ollama', 'ollama app.exe')]
        : []
  const path = paths.find((candidate) => existsSync(candidate))
  if (!path) return false
  if (await openPath(path))
    throw new Error(
      'Ollama could not be opened. Open it from Applications or the Start menu, then choose Retry setup.',
    )
  return true
}
