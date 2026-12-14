import { execSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'

const TARGETS = ['supabase/functions/_shared/database.types.ts', 'web/src/types/database.types.ts']

const types = execSync('npx supabase gen types typescript --schema public', { encoding: 'utf8' })

for (const target of TARGETS) {
  writeFileSync(target, types)
  console.log(`Wrote ${target}`)
}
