export function stringField(value, label, { min = 1, max = 200 } = {}) {
  if (typeof value !== 'string') return `${label} must be a string`
  const normalized = value.trim()
  if (normalized.length < min || normalized.length > max) {
    return `${label} must contain ${min}-${max} characters`
  }
  return null
}

export function integerField(value, label, { min = 0, max = 1000000 } = {}) {
  return Number.isSafeInteger(value) && value >= min && value <= max
    ? null
    : `${label} must be an integer between ${min} and ${max}`
}

export function validateProduct(body, { partial = false } = {}) {
  const errors = []
  if (!partial || 'sku' in body) errors.push(stringField(body.sku, 'sku', { max: 40 }))
  if (!partial || 'name' in body) errors.push(stringField(body.name, 'name', { max: 120 }))
  if (!partial || 'category' in body) errors.push(stringField(body.category, 'category', { max: 80 }))
  if (!partial || 'priceCents' in body) errors.push(integerField(body.priceCents, 'priceCents'))
  if (!partial || 'quantity' in body) errors.push(integerField(body.quantity, 'quantity'))
  if (!partial || 'lowStockThreshold' in body) {
    errors.push(integerField(body.lowStockThreshold, 'lowStockThreshold'))
  }
  if ('image' in body) errors.push(stringField(body.image, 'image', { min: 0, max: 500 }))
  if ('active' in body && typeof body.active !== 'boolean') errors.push('active must be a boolean')
  return errors.filter(Boolean)
}

export function normalizePhone(value) {
  if (typeof value !== 'string') return ''
  return value.replace(/[\s()-]/g, '')
}

export function isValidPhone(value) {
  return /^\+?[0-9]{8,15}$/.test(value)
}
