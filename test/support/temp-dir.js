import { mkdtemp, realpath, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

export async function scratch(t) {
  const parent = await realpath(os.tmpdir())
  const dir = await mkdtemp(path.join(parent, 'shortcut-drift-'))
  t.after(async () => {
    const actual = await realpath(dir)
    if (path.dirname(actual) !== parent || !path.basename(actual).startsWith('shortcut-drift-')) {
      throw new Error('Temporary directory changed after creation')
    }
    await rm(actual, { recursive: true, force: true })
  })
  return dir
}
