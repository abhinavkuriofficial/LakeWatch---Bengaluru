// Turns the sample lakes in src/data/lakes.ts into supabase/seed.sql.
// Run with:  node scripts/generate-seed-sql.ts
import { writeFileSync } from 'node:fs'
import { LAKES } from '../src/data/lakes.ts'

const q = (s: string) => `'${s.replace(/'/g, "''")}'`
const lines: string[] = [
  '-- LakeWatch Bengaluru: SAMPLE seed data (12 lakes). Generated from src/data/lakes.ts.',
  '-- Run after schema.sql. Safe to run again: existing rows are updated.',
  '',
]

for (const l of LAKES) {
  const [lng, lat] = l.centroid
  lines.push(
    `insert into public.lakes (id, name, locality, centroid, area_ha_latest, condition, water_colour, algae_level, turbidity, is_sample, updated_at)
values (${q(l.id)}, ${q(l.name)}, ${q(l.locality)}, extensions.st_setsrid(extensions.st_makepoint(${lng}, ${lat}), 4326), ${l.area_ha_latest}, ${q(l.condition)}, ${q(l.water_colour)}, ${q(l.algae_level)}, ${q(l.turbidity)}, ${l.is_sample}, ${q(l.updated_at)})
on conflict (id) do update set name = excluded.name, locality = excluded.locality, centroid = excluded.centroid,
  area_ha_latest = excluded.area_ha_latest, condition = excluded.condition, water_colour = excluded.water_colour,
  algae_level = excluded.algae_level, turbidity = excluded.turbidity, is_sample = excluded.is_sample, updated_at = excluded.updated_at;`,
  )
  const rows = l.area_history.map((h) => `(${q(l.id)}, ${h.year}, ${h.area_ha})`).join(', ')
  lines.push(
    `insert into public.lake_area_history (lake_id, year, area_ha) values ${rows}
on conflict (lake_id, year) do update set area_ha = excluded.area_ha;`,
    '',
  )
}

writeFileSync(new URL('../supabase/seed.sql', import.meta.url), lines.join('\n'))
console.log(`Wrote supabase/seed.sql with ${LAKES.length} lakes`)
