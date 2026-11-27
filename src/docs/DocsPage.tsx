import { useState, type ReactNode } from 'react'
import { AnimatePresence, motion, useScroll, useSpring } from 'framer-motion'
import { TopBar } from '../components/TopBar'
import { AuthModal, type AuthMode } from '../auth/AuthModal'
import { CONDITION_COLOUR, WATER_SWATCH } from '../lib/ui'

/** Each card rises and fades in the first time it scrolls into view; its rows follow one by one. */
function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <motion.section
      className="glass rounded-[20px] p-6"
      initial={{ opacity: 0, y: 48, scale: 0.98 }}
      whileInView={{ opacity: 1, y: 0, scale: 1 }}
      // The huge top margin also reveals cards the reader jumped past, so nothing stays hidden above.
      viewport={{ once: true, amount: 0.15, margin: '10000px 0px 0px 0px' }}
      transition={{ duration: 0.6, ease: [0.2, 0.8, 0.2, 1] }}
    >
      <motion.h2
        className="font-display text-xl font-bold text-white"
        initial={{ opacity: 0, x: -16 }}
        whileInView={{ opacity: 1, x: 0 }}
        viewport={{ once: true, margin: '10000px 0px 0px 0px' }}
        transition={{ duration: 0.5, delay: 0.15 }}
      >
        {title}
      </motion.h2>
      <motion.div
        className="mt-3 space-y-3 text-sm leading-relaxed text-teal-50/85"
        initial={{ opacity: 0 }}
        whileInView={{ opacity: 1 }}
        viewport={{ once: true, margin: '10000px 0px 0px 0px' }}
        transition={{ duration: 0.6, delay: 0.25 }}
      >
        {children}
      </motion.div>
    </motion.section>
  )
}

/** Thin teal bar at the top that fills as you read down the page. */
function ReadingProgress() {
  const { scrollYProgress } = useScroll()
  const scaleX = useSpring(scrollYProgress, { stiffness: 120, damping: 25, restDelta: 0.001 })
  return <motion.div aria-hidden="true" className="fixed inset-x-0 top-0 z-50 h-1 origin-left bg-accent" style={{ scaleX }} />
}

const th = 'px-3 py-2 text-left text-xs font-semibold text-teal-50/70'
const td = 'border-t border-teal-100/10 px-3 py-2 align-top'

export default function DocsPage() {
  const [auth, setAuth] = useState<AuthMode | null>(null)
  return (
    <div className="min-h-full bg-ink-950 pb-16">
      <ReadingProgress />
      <TopBar onAuth={setAuth} />

      <main className="mx-auto mt-8 max-w-3xl space-y-5 px-4">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: [0.2, 0.8, 0.2, 1] }}>
          <h1 className="font-display text-3xl font-bold text-white">How LakeWatch works</h1>
          <p className="mt-2 text-teal-50/75">
            LakeWatch looks at Bengaluru&apos;s lakes using free satellite photos taken every few days by the European
            Sentinel-2 satellites. Here is what each number means and how the Good / Fair / Poor rating is decided.
          </p>
        </motion.div>

        <Section title="What we measure">
          <table className="w-full text-sm">
            <thead>
              <tr>
                <th className={th}>On the lake page</th>
                <th className={th}>In plain words</th>
                <th className={th}>How it is measured</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className={td}>Water area (ha)</td>
                <td className={td}>How much of the lake is open water. 1 hectare is about 1.4 football pitches.</td>
                <td className={td}>
                  Pixels inside the lake outline (plus 30 m) where MNDWI = (Green − SWIR) / (Green + SWIR) is above 0.
                </td>
              </tr>
              <tr>
                <td className={td}>Algae level</td>
                <td className={td}>How much green algae is in the water. A lot usually means sewage or fertiliser.</td>
                <td className={td}>NDCI (chlorophyll index): below 0.15 = Low, 0.15 to 0.35 = Moderate, above 0.35 = High.</td>
              </tr>
              <tr>
                <td className={td}>Turbidity</td>
                <td className={td}>How cloudy or muddy the water looks.</td>
                <td className={td}>NDTI (turbidity index): below −0.30 = Clear, −0.30 to −0.22 = Moderate, above −0.22 = Murky.</td>
              </tr>
              <tr>
                <td className={td}>Water colour</td>
                <td className={td}>The lake&apos;s colour from space.</td>
                <td className={td}>
                  <span className="flex flex-wrap gap-3">
                    {Object.entries(WATER_SWATCH).map(([name, c]) => (
                      <span key={name} className="inline-flex items-center gap-1.5">
                        <span className="h-3 w-3 rounded" style={{ background: c }} />
                        {name}
                      </span>
                    ))}
                  </span>
                  <span className="mt-1 block text-xs text-teal-50/60">
                    Decided from the blue, green and red-edge light and the algae and turbidity indexes.
                  </span>
                </td>
              </tr>
              <tr>
                <td className={td}>Greenness (NDVI)</td>
                <td className={td}>How leafy the land around the lakes is.</td>
                <td className={td}>NDVI = (Near-infrared − Red) / (Near-infrared + Red), shown from brown (bare) to green.</td>
              </tr>
            </tbody>
          </table>
          <p className="text-xs text-teal-50/60">
            The algae and turbidity cut-offs are tuned to the range seen across Bengaluru&apos;s lakes, which are all
            nutrient-rich; textbook cut-offs would put every lake in the same group. They will be refined as more data
            and field reports come in.
          </p>
          <p className="text-xs text-teal-50/60">
            Lakes almost fully covered by weeds (such as water hyacinth) show very little open water from space. When that
            happens, algae is set to High and turbidity to Murky.
          </p>
        </Section>

        <Section title="Good, Fair or Poor: the rating rule">
          <p>Each lake gets &ldquo;stress points&rdquo;. Fewer points means a healthier lake.</p>
          <table className="w-full text-sm">
            <thead>
              <tr>
                <th className={th}>Signal</th>
                <th className={th}>0 points</th>
                <th className={th}>1 point</th>
                <th className={th}>2 points</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className={td}>
                  Water area trend
                  <span className="block text-xs text-teal-50/55">average of the last 2 years vs the first 2</span>
                </td>
                <td className={td}>Steady or growing</td>
                <td className={td}>Shrunk up to 3%</td>
                <td className={td}>Shrunk more than 3%</td>
              </tr>
              <tr>
                <td className={td}>Algae level</td>
                <td className={td}>Low</td>
                <td className={td}>Moderate</td>
                <td className={td}>High</td>
              </tr>
              <tr>
                <td className={td}>Turbidity</td>
                <td className={td}>Clear</td>
                <td className={td}>Moderate</td>
                <td className={td}>Murky</td>
              </tr>
            </tbody>
          </table>
          <div className="flex flex-wrap gap-3 pt-1">
            {[
              ['Good', '0–1 points'],
              ['Fair', '2–3 points'],
              ['Poor', '4 or more points'],
            ].map(([c, p]) => (
              <span
                key={c}
                className="rounded-full px-3 py-1 text-xs font-semibold"
                style={{ color: CONDITION_COLOUR[c as 'Good'], background: `${CONDITION_COLOUR[c as 'Good']}22`, border: `1px solid ${CONDITION_COLOUR[c as 'Good']}66` }}
              >
                {c}: {p}
              </span>
            ))}
          </div>
        </Section>

        <Section title="When and how often">
          <p>
            Every year is measured over the same dry months, <strong>January to May</strong>, when Bengaluru has the fewest
            clouds. That keeps years fair to compare. Clouds and their shadows are removed using the satellite&apos;s own
            scene classification and the s2cloudless cloud-probability layer, then the clear days are blended (median).
          </p>
          <p>
            Each lake page shows the date of its data. Until the satellite pipeline has run for a lake, its numbers are
            marked <strong>Sample</strong>.
          </p>
        </Section>

        <Section title="Limits to keep in mind">
          <ul className="list-disc space-y-1 pl-5">
            <li>Satellite pixels are 10–20 m wide, so very small ponds and narrow edges are less accurate.</li>
            <li>Algae and turbidity are signals of water quality, not lab tests. They cannot detect chemicals or bacteria.</li>
            <li>Lake outlines come from OpenStreetMap volunteers and may be slightly out of date.</li>
          </ul>
        </Section>

        <Section title="Data sources and credits">
          <ul className="list-disc space-y-1 pl-5">
            <li>Satellite data: Copernicus Sentinel-2 (ESA), processed with Google Earth Engine. Contains modified Copernicus Sentinel data.</li>
            <li>Base map imagery: Sentinel-2 cloudless by EOX IT Services; close-up imagery © Esri, Maxar, Earthstar Geographics.</li>
            <li>Lake outlines, roads and place names: © OpenStreetMap contributors (via OpenFreeMap and the Overpass API).</li>
            <li>Weather: Open-Meteo.</li>
            <li>Photos: Wikimedia Commons (author and licence shown on every photo) and LakeWatch users (after moderation).</li>
          </ul>
        </Section>
      </main>
      <AnimatePresence>{auth && <AuthModal mode={auth} onModeChange={setAuth} onClose={() => setAuth(null)} />}</AnimatePresence>
    </div>
  )
}
