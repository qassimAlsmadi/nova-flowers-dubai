const apiBase = import.meta.env.VITE_API_BASE_URL ?? ''

export async function apiRequest<T>(
  path: string,
  init: RequestInit = {},
  csrfToken?: string,
): Promise<T> {
  const headers = new Headers(init.headers)
  if (init.body) headers.set('Content-Type', 'application/json')
  if (csrfToken) headers.set('X-CSRF-Token', csrfToken)
  const response = await fetch(`${apiBase}${path}`, { ...init, headers, credentials: 'include' })
  const contentType = response.headers.get('content-type') ?? ''
  if (!contentType.includes('application/json')) {
    throw new Error('استجابة خادم API غير صالحة. تحقق من عنوان الخدمة وإعداد النشر.')
  }
  const payload = await response.json() as T & { error?: { message?: string } }
  if (!response.ok) throw new Error(payload.error?.message ?? 'تعذر إكمال الطلب.')
  return payload
}
