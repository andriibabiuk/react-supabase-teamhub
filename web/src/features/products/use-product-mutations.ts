import { useMutation, useQueryClient } from '@tanstack/react-query'
import { isApiError, productsApi } from '@/lib/api'
import type { Product, UpdateProductInput } from '@/types/api'
import { productQueryKeys } from '@/features/products/product-query-keys'
import { removeProductImage, uploadProductImage } from '@/features/products/product-image-storage'
import type { ProductFormValues } from '@/features/products/product-schemas'
import { useMyTeam } from '@/features/teams/use-my-team'

const TEAM_NOT_LOADED_MESSAGE = 'Your team is still loading. Try again in a moment.'
const PRODUCT_CHANGED_ERROR_CODE = 'PRODUCT_CHANGED'
const STALE_PRODUCT_ERROR_CODES = new Set([
  PRODUCT_CHANGED_ERROR_CODE,
  'PRODUCT_NOT_EDITABLE',
  'INVALID_STATUS_TRANSITION',
  'NOT_FOUND',
])

type UpdateProductVariables = {
  product: Product
  values: ProductFormValues
}

export function isProductChangedError(error: unknown) {
  return isApiError(error) && error.code === PRODUCT_CHANGED_ERROR_CODE
}

function useInvalidateProductLists() {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: productQueryKeys.lists() })
}

function useRefreshProductListsOnStaleError() {
  const invalidateProductLists = useInvalidateProductLists()
  return (error: Error) => {
    if (isApiError(error) && STALE_PRODUCT_ERROR_CODES.has(error.code)) void invalidateProductLists()
  }
}

function useTeamId() {
  const { data: team } = useMyTeam()
  return team?.id
}

async function saveWithUploadedImage<T>(
  teamId: string | undefined,
  imageFile: File | null,
  save: (uploadedImagePath: string | undefined) => Promise<T>,
) {
  if (!imageFile) return save(undefined)
  if (!teamId) throw new Error(TEAM_NOT_LOADED_MESSAGE)
  const uploadedImagePath = await uploadProductImage(teamId, imageFile)
  try {
    return await save(uploadedImagePath)
  } catch (error) {
    await removeProductImage(uploadedImagePath)
    throw error
  }
}

function toNullableDescription(description: string) {
  return description === '' ? null : description
}

function getImagePatch(product: Product, values: ProductFormValues, uploadedImagePath: string | undefined) {
  if (uploadedImagePath) return { imagePath: uploadedImagePath }
  if (!values.keepCurrentImage && product.imagePath) return { imagePath: null }
  return {}
}

export function useCreateProduct() {
  const teamId = useTeamId()
  const invalidateProductLists = useInvalidateProductLists()

  return useMutation({
    mutationFn: (values: ProductFormValues) =>
      saveWithUploadedImage(teamId, values.imageFile, (uploadedImagePath) =>
        productsApi.create({
          title: values.title,
          description: toNullableDescription(values.description),
          imagePath: uploadedImagePath ?? null,
        }),
      ),
    onSuccess: invalidateProductLists,
  })
}

export function useUpdateProduct() {
  const teamId = useTeamId()
  const invalidateProductLists = useInvalidateProductLists()
  const refreshOnStaleError = useRefreshProductListsOnStaleError()

  return useMutation({
    mutationFn: ({ product, values }: UpdateProductVariables) =>
      saveWithUploadedImage(teamId, values.imageFile, (uploadedImagePath) => {
        const input: UpdateProductInput = {
          updatedAt: product.updatedAt,
          title: values.title,
          description: toNullableDescription(values.description),
          ...getImagePatch(product, values, uploadedImagePath),
        }
        return productsApi.update(product.id, input)
      }),
    onSuccess: invalidateProductLists,
    onError: refreshOnStaleError,
  })
}

export function usePublishProduct() {
  const invalidateProductLists = useInvalidateProductLists()
  const refreshOnStaleError = useRefreshProductListsOnStaleError()
  return useMutation({
    mutationFn: ({ id, updatedAt }: Product) => productsApi.publish(id, { updatedAt }),
    onSuccess: invalidateProductLists,
    onError: refreshOnStaleError,
  })
}

export function useDeleteProduct() {
  const invalidateProductLists = useInvalidateProductLists()
  const refreshOnStaleError = useRefreshProductListsOnStaleError()
  return useMutation({
    mutationFn: ({ id }: Product) => productsApi.remove(id),
    onSuccess: invalidateProductLists,
    onError: refreshOnStaleError,
  })
}
