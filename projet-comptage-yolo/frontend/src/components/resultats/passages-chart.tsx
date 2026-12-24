import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis } from 'recharts'
import type { Passage } from '@/api/types'

const BUCKET_SECONDS = 10

interface Bucket {
  key: string
  count: number
}

function bucketize(passages: Passage[]): Bucket[] {
  const buckets = new Map<number, number>()
  for (const passage of passages) {
    const bucket = Math.floor(passage.t_s / BUCKET_SECONDS)
    buckets.set(bucket, (buckets.get(bucket) ?? 0) + 1)
  }
  const maxBucket = Math.max(0, ...buckets.keys())
  return Array.from({ length: maxBucket + 1 }, (_, bucket) => {
    const totalSeconds = bucket * BUCKET_SECONDS
    const minutes = Math.floor(totalSeconds / 60)
    const seconds = totalSeconds % 60
    return { key: `${minutes}:${String(seconds).padStart(2, '0')}`, count: buckets.get(bucket) ?? 0 }
  })
}

/** « Passages par tranche de 10 s » : barre maximale en jaune, pic indiqué (F04). */
export function PassagesChart({ passages }: { passages: Passage[] }) {
  const buckets = bucketize(passages)
  const peak = buckets.reduce((best, bucket) => (bucket.count > best.count ? bucket : best), buckets[0])

  return (
    <div className="flex flex-col gap-2">
      <span className="text-[13px] text-mut">
        Pic à {peak.key} : {peak.count} véhicules
      </span>
      <div style={{ width: '100%', height: 160 }}>
        <ResponsiveContainer>
          <BarChart data={buckets} margin={{ top: 8, right: 0, left: 0, bottom: 0 }}>
            <XAxis
              dataKey="key"
              tick={{ fontSize: 11, fontFamily: 'var(--font-mono)', fill: 'var(--mut)' }}
              axisLine={{ stroke: 'var(--ln)' }}
              tickLine={false}
              interval="preserveStartEnd"
            />
            <Tooltip
              cursor={{ fill: 'var(--s2)' }}
              contentStyle={{ background: 'var(--s1)', border: '1px solid var(--ln)', borderRadius: 10, fontSize: 13 }}
            />
            <Bar dataKey="count" radius={[4, 4, 0, 0]}>
              {buckets.map((bucket) => (
                <Cell key={bucket.key} fill={bucket.key === peak.key ? 'var(--lane)' : 'var(--s3)'} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
