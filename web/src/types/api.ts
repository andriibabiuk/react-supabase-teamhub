import type { Enums } from '@/types/database.types'

export type ProductStatus = Enums<'product_status'>

export type Team = {
  id: string
  name: string
  inviteCode: string
  createdAt: string
}

export type TeamMember = {
  id: string
  fullName: string | null
  avatarUrl: string | null
}

export type TeamWithMembers = Team & {
  members: TeamMember[]
}

type ProductAuthor = {
  id: string
  fullName: string | null
  avatarUrl: string | null
}

export type Product = {
  id: string
  teamId: string
  title: string
  description: string | null
  imagePath: string | null
  imageUrl: string | null
  status: ProductStatus
  createdBy: string | null
  author: ProductAuthor | null
  createdAt: string
  updatedAt: string
  deletedAt: string | null
}

export type ProductPage = {
  items: Product[]
  page: number
  pageSize: number
  total: number
}

export type ProductListParams = {
  page?: number
  pageSize?: number
  status?: ProductStatus
  createdFrom?: string
  createdTo?: string
  createdBy?: string
  search?: string
}

export type CreateTeamInput = {
  name: string
}

export type JoinTeamInput = {
  inviteCode: string
}

export type CreateProductInput = {
  title: string
  description?: string | null
  imagePath?: string | null
}

export type UpdateProductInput = Partial<CreateProductInput> & {
  updatedAt: string
}

export type PublishProductInput = Pick<UpdateProductInput, 'updatedAt'>

export type ApiSuccessBody<T> = {
  data: T
}

export type ApiErrorBody = {
  error: {
    code: string
    message: string
    details?: unknown
  }
}
