import { useCallback, useMemo, useState } from 'react'
import { DEFAULT_CATEGORIES, loadStoredCategories, mergeCategories, saveStoredCategories } from '@/lib/constants'

export function useCategories(extraCategories: string[] = []) {
  const [storedVersion, setStoredVersion] = useState(0)

  const categories = useMemo(() => {
    void storedVersion
    return mergeCategories(loadStoredCategories(), extraCategories)
  }, [extraCategories, storedVersion])

  const addCategory = useCallback((name: string): string | null => {
    const trimmed = name.trim()
    if (!trimmed) return null

    const exists = [...DEFAULT_CATEGORIES, ...loadStoredCategories()].some(
      (cat) => cat.toLowerCase() === trimmed.toLowerCase(),
    )
    if (exists) return null

    const updated = [...loadStoredCategories(), trimmed].sort((a, b) =>
      a.localeCompare(b, 'id'),
    )
    saveStoredCategories(updated)
    setStoredVersion((v) => v + 1)
    return trimmed
  }, [])

  return { categories, addCategory }
}
