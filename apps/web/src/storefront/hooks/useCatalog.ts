import { useEffect, useState } from 'react'
import { DEMO_PRODUCTS } from '@nova/shared'
import type { Product } from '@nova/shared'
import { fetchLiveCatalog, isApiConfigured } from '../lib/api'
import { assetUrl } from '../lib/assets'

export function useCatalog() {
  const [products, setProducts] = useState<Product[]>(() =>
    isApiConfigured ? [] : DEMO_PRODUCTS.map((product) => ({
      ...product,
      image: assetUrl(product.image),
    })),
  )
  const [mode, setMode] = useState<'demo' | 'live'>(isApiConfigured ? 'live' : 'demo')
  const [error, setError] = useState('')
  const [synced, setSynced] = useState(!isApiConfigured)

  useEffect(() => {
    if (!isApiConfigured) return
    let active = true
    fetchLiveCatalog()
      .then((liveProducts) => {
        if (!active) return
        setProducts(liveProducts.map((product) => ({
          ...product,
          image: assetUrl(product.image),
        })))
        setMode('live')
        setSynced(true)
      })
      .catch((requestError: unknown) => {
        if (!active) return
        setProducts([])
        setError(
          requestError instanceof Error ? requestError.message : 'تعذر تحميل كتالوج المتجر.',
        )
      })
    return () => { active = false }
  }, [])

  return { products, mode, error, synced }
}
