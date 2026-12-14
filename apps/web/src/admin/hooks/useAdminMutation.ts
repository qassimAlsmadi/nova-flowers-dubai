import { useState } from 'react'
import { apiRequest } from '../lib/api'

export function useAdminMutation(csrfToken: string, onMutated: () => void) {
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')

  const mutate = async (path: string, method: 'POST' | 'PATCH', body: unknown) => {
    setNotice('')
    setError('')
    try {
      await apiRequest(path, { method, body: JSON.stringify(body) }, csrfToken)
      setNotice('تم حفظ التغيير.')
      onMutated()
      return true
    } catch (mutationError) {
      setError(mutationError instanceof Error ? mutationError.message : 'تعذر حفظ التغيير.')
      return false
    }
  }

  return { notice, error, mutate, setNotice, setError }
}
