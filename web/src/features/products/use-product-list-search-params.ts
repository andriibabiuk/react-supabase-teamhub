import { useCallback, useEffect, useMemo } from 'react'
import { useSearchParams } from 'react-router'
import type { ProductStatus } from '@/types/api'
import { isProductStatus } from '@/features/products/product-status'

const PAGE_PARAM = 'page'
const STATUS_PARAM = 'status'
const FIRST_PAGE = 1

export type ProductListSearchState = {
  page: number
  status: ProductStatus | undefined
}

function parsePage(rawPage: string | null) {
  if (rawPage === null || !/^\d+$/.test(rawPage)) return FIRST_PAGE
  const page = Number(rawPage)
  return Number.isSafeInteger(page) && page >= FIRST_PAGE ? page : FIRST_PAGE
}

function parseStatus(rawStatus: string | null) {
  return isProductStatus(rawStatus) ? rawStatus : undefined
}

function writeState(searchParams: URLSearchParams, { page, status }: ProductListSearchState) {
  const nextSearchParams = new URLSearchParams(searchParams)
  if (page === FIRST_PAGE) nextSearchParams.delete(PAGE_PARAM)
  else nextSearchParams.set(PAGE_PARAM, String(page))
  if (status) nextSearchParams.set(STATUS_PARAM, status)
  else nextSearchParams.delete(STATUS_PARAM)
  return nextSearchParams
}

export function useProductListSearchParams() {
  const [searchParams, setSearchParams] = useSearchParams()
  const rawPage = searchParams.get(PAGE_PARAM)
  const rawStatus = searchParams.get(STATUS_PARAM)

  const state = useMemo<ProductListSearchState>(
    () => ({ page: parsePage(rawPage), status: parseStatus(rawStatus) }),
    [rawPage, rawStatus],
  )

  useEffect(() => {
    const canonicalSearchParams = writeState(searchParams, state)
    if (canonicalSearchParams.toString() !== searchParams.toString()) {
      setSearchParams(canonicalSearchParams, { replace: true })
    }
  }, [searchParams, setSearchParams, state])

  const setPage = useCallback(
    (page: number, options?: { replace?: boolean }) =>
      setSearchParams((current) => writeState(current, { page, status: parseStatus(current.get(STATUS_PARAM)) }), options),
    [setSearchParams],
  )

  const setStatus = useCallback(
    (status: ProductStatus | undefined) =>
      setSearchParams((current) => writeState(current, { page: FIRST_PAGE, status })),
    [setSearchParams],
  )

  return { ...state, setPage, setStatus }
}
