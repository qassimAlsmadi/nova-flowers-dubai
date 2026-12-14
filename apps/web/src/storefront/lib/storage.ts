const CART_KEY = 'nova-demo-cart'
const FAVORITES_KEY = 'nova-demo-favorites'

function isProductId(value: unknown): value is string | number {
  return (
    (typeof value === 'number' && Number.isSafeInteger(value)) ||
    (typeof value === 'string' && /^[0-9a-f-]{36}$/i.test(value)) ||
    (typeof value === 'string' && /^[0-9]+$/.test(value))
  )
}

export function readSavedCart(): Record<string, number> {
  const saved = window.localStorage.getItem(CART_KEY)
  if (!saved) return {}

  try {
    const parsed: unknown = JSON.parse(saved)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new TypeError('Saved cart must be a product quantity map')
    }

    return Object.fromEntries(
      Object.entries(parsed)
        .map(([id, quantity]) => [id, quantity] as const)
        .filter(([id, quantity]) =>
          isProductId(id) &&
          typeof quantity === 'number' &&
          Number.isSafeInteger(quantity) &&
          quantity > 0,
        ),
    )
  } catch (error) {
    console.error('Could not restore the local demo cart; clearing invalid saved data.', error)
    window.localStorage.removeItem(CART_KEY)
    return {}
  }
}

export function writeSavedCart(cart: Record<string, number>) {
  window.localStorage.setItem(CART_KEY, JSON.stringify(cart))
}

export function readSavedFavorites(): Set<string> {
  const saved = window.localStorage.getItem(FAVORITES_KEY)
  if (!saved) return new Set()

  try {
    const parsed: unknown = JSON.parse(saved)
    if (!Array.isArray(parsed)) {
      throw new TypeError('Saved favorites must be a list of product ids')
    }
    return new Set(parsed.filter(isProductId).map(String))
  } catch (error) {
    console.error('Could not restore the local demo favorites; clearing invalid saved data.', error)
    window.localStorage.removeItem(FAVORITES_KEY)
    return new Set()
  }
}

export function writeSavedFavorites(favorites: Set<string>) {
  window.localStorage.setItem(FAVORITES_KEY, JSON.stringify([...favorites]))
}
