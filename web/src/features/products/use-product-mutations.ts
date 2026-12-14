import { useMutation, useQueryClient } from '@tanstack/react-query'
import { productsApi } from '@/lib/api'
import type { Product, UpdateProductInput } from '@/types/api'
import { productQueryKeys } from '@/features/products/product-query-keys'
import { removeProductImage, uploadProductImage } from '@/features/products/product-image-storage'
import type { ProductFormValues } from '@/features/products/product-schemas'
import { useMyTeam } from '@/features/teams/use-my-team'

const TEAM_NOT_LOADED_MESSAGE = 'Your team is still loading. Try again in a moment.'

export type UpdateProductVariables = {
  product: Product
  values: ProductFormValues
}

function useInvalidateProductLists() {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: productQueryKeys.lists() })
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

  return useMutation({
    mutationFn: ({ product, values }: UpdateProductVariables) =>
      saveWithUploadedImage(teamId, values.imageFile, (uploadedImagePath) => {
        const input: UpdateProductInput = {
          title: values.title,
          description: toNullableDescription(values.description),
          ...getImagePatch(product, values, uploadedImagePath),
        }
        return productsApi.update(product.id, input)
      }),
    onSuccess: (updatedProduct, { product }) => {
      if (product.imagePath && updatedProduct.imagePath !== product.imagePath) {
        void removeProductImage(product.imagePath)
      }
      return invalidateProductLists()
    },
  })
}

export function usePublishProduct() {
  const invalidateProductLists = useInvalidateProductLists()
  return useMutation({ mutationFn: productsApi.publish, onSuccess: invalidateProductLists })
}

export function useDeleteProduct() {
  const invalidateProductLists = useInvalidateProductLists()
  return useMutation({ mutationFn: productsApi.remove, onSuccess: invalidateProductLists })
}
