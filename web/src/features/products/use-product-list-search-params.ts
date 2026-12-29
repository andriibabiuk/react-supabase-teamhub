import { useCallback, useEffect, useMemo } from 'react'
import { useSearchParams } from 'react-router'
import type { ProductStatus } from '@/types/api'
import { isProductStatus } from '@/features/products/product-status'

const FIRST_PAGE = 1
export const MAX_SEARCH_LENGTH = 200
export const MIN_CREATED_DATE = '1900-01-01'
export const MAX_CREATED_DATE = '2100-12-31'

const PARAM_NAMES = {
  page: 'page',
  status: 'status',
  search: 'search',
  createdFrom: 'createdFrom',
  createdTo: 'createdTo',
  createdBy: 'createdBy',
} as const

const DATE_ONLY_PATTERN = /^\d{4}-\d{2}-\d{2}$/
const GUID_PATTERN = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/

export type ProductListFilters = {
  status?: ProductStatus
  search?: string
  createdFrom?: string
  createdTo?: string
  createdBy?: string
}

type FilterName = keyof ProductListFilters

const FILTER_NAMES: FilterName[] = ['status', 'search', 'createdFrom', 'createdTo', 'createdBy']

type ProductListSearchState = {
  page: number
  filters: ProductListFilters
}

export type NavigationOptions = { replace?: boolean; flushSync?: boolean }

function readLatestSearchParams() {
  return new URLSearchParams(window.location.search)
}

function parsePage(rawPage: string | null) {
  if (rawPage === null || !/^\d+$/.test(rawPage)) return FIRST_PAGE
  const page = Number(rawPage)
  return Number.isSafeInteger(page) && page >= FIRST_PAGE ? page : FIRST_PAGE
}

export function normalizeSearch(rawSearch: string | null | undefined) {
  const search = rawSearch?.trim()
  return search && search.length <= MAX_SEARCH_LENGTH ? search : undefined
}

function parseDateOnly(rawDate: string | null) {
  if (rawDate === null || !DATE_ONLY_PATTERN.test(rawDate)) return undefined
  if (rawDate < MIN_CREATED_DATE || rawDate > MAX_CREATED_DATE) return undefined
  const date = new Date(`${rawDate}T00:00:00Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(rawDate) ? rawDate : undefined
}

function parseGuid(rawId: string | null) {
  return rawId !== null && GUID_PATTERN.test(rawId) ? rawId.toLowerCase() : undefined
}

function parseFilters(searchParams: URLSearchParams): ProductListFilters {
  const status = searchParams.get(PARAM_NAMES.status)
  return {
    status: isProductStatus(status) ? status : undefined,
    search: normalizeSearch(searchParams.get(PARAM_NAMES.search)),
    createdFrom: parseDateOnly(searchParams.get(PARAM_NAMES.createdFrom)),
    createdTo: parseDateOnly(searchParams.get(PARAM_NAMES.createdTo)),
    createdBy: parseGuid(searchParams.get(PARAM_NAMES.createdBy)),
  }
}

function writeState(searchParams: URLSearchParams, { page, filters }: ProductListSearchState) {
  const nextSearchParams = new URLSearchParams(searchParams)
  if (page === FIRST_PAGE) nextSearchParams.delete(PARAM_NAMES.page)
  else nextSearchParams.set(PARAM_NAMES.page, String(page))
  for (const filterName of FILTER_NAMES) {
    const value = filters[filterName]
    if (value) nextSearchParams.set(PARAM_NAMES[filterName], value)
    else nextSearchParams.delete(PARAM_NAMES[filterName])
  }
  return nextSearchParams
}

export function hasActiveFilters(filters: ProductListFilters) {
  return FILTER_NAMES.some((filterName) => filters[filterName] !== undefined)
}

export function isDateRangeInvalid({ createdFrom, createdTo }: ProductListFilters) {
  return Boolean(createdFrom && createdTo && createdFrom > createdTo)
}

export function useProductListSearchParams() {
  const [searchParams, setSearchParams] = useSearchParams()
  const searchParamsKey = searchParams.toString()

  const state = useMemo<ProductListSearchState>(() => {
    const currentSearchParams = new URLSearchParams(searchParamsKey)
    return { page: parsePage(currentSearchParams.get(PARAM_NAMES.page)), filters: parseFilters(currentSearchParams) }
  }, [searchParamsKey])

  useEffect(() => {
    const currentSearchParams = new URLSearchParams(searchParamsKey)
    const canonicalSearchParams = writeState(currentSearchParams, state)
    if (canonicalSearchParams.toString() !== searchParamsKey) {
      setSearchParams(canonicalSearchParams, { replace: true })
    }
  }, [searchParamsKey, setSearchParams, state])

  const setPage = useCallback(
    (page: number, options?: NavigationOptions) => {
      const latestSearchParams = readLatestSearchParams()
      setSearchParams(writeState(latestSearchParams, { page, filters: parseFilters(latestSearchParams) }), options)
    },
    [setSearchParams],
  )

  const setFilters = useCallback(
    (changedFilters: ProductListFilters, options?: NavigationOptions) => {
      const latestSearchParams = readLatestSearchParams()
      const filters = { ...parseFilters(latestSearchParams), ...changedFilters }
      setSearchParams(writeState(latestSearchParams, { page: FIRST_PAGE, filters }), options)
    },
    [setSearchParams],
  )

  const clearFilters = useCallback(
    () => setSearchParams(writeState(readLatestSearchParams(), { page: FIRST_PAGE, filters: {} })),
    [setSearchParams],
  )

  return { ...state, setPage, setFilters, clearFilters }
}
