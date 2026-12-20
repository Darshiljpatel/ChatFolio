import { readFile, readdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

export async function writeLicenseNotices() {
  const { packages } = JSON.parse(await readFile('package-lock.json', 'utf8'))
  const sections = await Promise.all(Object.entries(packages)
    .filter(([path, metadata]) => path.startsWith('node_modules/') && !metadata.dev && !metadata.optional)
    .map(async ([path, metadata]) => {
      const files = (await readdir(path, { withFileTypes: true }))
        .filter((entry) => entry.isFile() && /^(licen[sc]e|notice|copying)([.\-_]|$)/i.test(entry.name))
      if (!files.length) throw new Error(`Missing notice for ${path}`)
      const notices = await Promise.all(files.map(async ({ name }) => (await readFile(join(path, name), 'utf8')).trim()))
      return `${path.split('node_modules/').at(-1)} ${metadata.version}\n\n${notices.join('\n\n')}`
    }))
  await writeFile('dist/THIRD_PARTY_NOTICES.txt', `${sections.join('\n\n----------------------------------------\n\n')}\n`)
}
