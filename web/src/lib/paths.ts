export const paths = {
  home: '/',
  login: '/login',
  signUp: '/sign-up',
  forgotPassword: '/forgot-password',
  updatePassword: '/update-password',
  onboarding: '/onboarding',
  products: '/products',
} as const

export const DEFAULT_SIGNED_IN_PATH = paths.products
