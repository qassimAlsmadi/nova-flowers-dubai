import { useCallback, useEffect, useState } from 'react'
import type { Product } from '@nova/shared'
import { readSavedFavorites, writeSavedFavorites } from '../lib/storage'

export function useFavorites() {
  const [favorites, setFavorites] = useState<Set<string>>(readSavedFavorites)

  useEffect(() => {
    writeSavedFavorites(favorites)
  }, [favorites])

  const toggle = useCallback((id: number | string) => {
    const productId = String(id)
    setFavorites((current) => {
      const next = new Set(current)
      if (next.has(productId)) next.delete(productId)
      else next.add(productId)
      return next
    })
  }, [])

  const keepAvailable = useCallback((availableProducts: Product[]) => {
    setFavorites((current) => new Set([...current].filter((id) =>
      availableProducts.some((product) => String(product.id) === id),
    )))
  }, [])

  return { favorites, toggle, keepAvailable }
}
