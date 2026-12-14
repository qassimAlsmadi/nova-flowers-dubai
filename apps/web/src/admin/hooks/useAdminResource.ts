import { useEffect, useState } from 'react'
import { apiRequest } from '../lib/api'

export function useAdminResource<T>(path: string, refreshKey = 0, enabled = true) {
  const [result, setResult] = useState<{ key: string; data?: T; error?: string } | null>(null)
  const key = `${path}:${refreshKey}`

  useEffect(() => {
    let active = true
    if (!enabled) return () => { active = false }
    apiRequest<T>(path)
      .then((value) => {
        if (active) setResult({ key, data: value })
      })
      .catch((requestError: unknown) => {
        if (active) {
          setResult({
            key,
            error: requestError instanceof Error ? requestError.message : 'تعذر تحميل البيانات.',
          })
        }
      })
    return () => { active = false }
  }, [path, key, enabled])

  const current = result?.key === key ? result : null
  return { data: current?.data ?? null, loading: enabled && !current, error: current?.error ?? '' }
}
