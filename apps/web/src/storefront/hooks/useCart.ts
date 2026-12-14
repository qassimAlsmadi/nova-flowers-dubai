import { useCallback, useEffect, useMemo, useState } from 'react'
import type { Product } from '@nova/shared'
import { readSavedCart, writeSavedCart } from '../lib/storage'

export function useCart(products: Product[]) {
  const [cart, setCart] = useState<Record<string, number>>(readSavedCart)

  useEffect(() => {
    writeSavedCart(cart)
  }, [cart])

  const count = useMemo(
    () => Object.values(cart).reduce((sum, quantity) => sum + quantity, 0),
    [cart],
  )

  const total = useMemo(
    () => products.reduce(
      (sum, product) => sum + (cart[String(product.id)] || 0) * product.price,
      0,
    ),
    [cart, products],
  )

  const add = useCallback((id: number | string) => {
    const productId = String(id)
    setCart((current) => ({ ...current, [productId]: (current[productId] || 0) + 1 }))
  }, [])

  const removeOne = useCallback((id: number | string) => {
    const productId = String(id)
    setCart((current) => {
      const next = { ...current }
      const quantity = (next[productId] || 0) - 1
      if (quantity > 0) next[productId] = quantity
      else delete next[productId]
      return next
    })
  }, [])

  const keepAvailable = useCallback((availableProducts: Product[]) => {
    setCart((current) => Object.fromEntries(
      Object.entries(current).filter(([id]) =>
        availableProducts.some((product) => String(product.id) === id),
      ),
    ))
  }, [])

  return { cart, count, total, add, removeOne, keepAvailable }
}
