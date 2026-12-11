import { createBrowserRouter, Navigate } from 'react-router'
import { AppLayout } from '@/components/layout/app-layout'
import { LoginPage } from '@/pages/login-page'
import { NotFoundPage } from '@/pages/not-found-page'
import { OnboardingPage } from '@/pages/onboarding-page'
import { ProductsPage } from '@/pages/products-page'

export const router = createBrowserRouter([
  {
    path: '/',
    Component: AppLayout,
    children: [
      { index: true, element: <Navigate to="/products" replace /> },
      { path: 'login', Component: LoginPage },
      { path: 'onboarding', Component: OnboardingPage },
      { path: 'products', Component: ProductsPage },
      { path: '*', Component: NotFoundPage },
    ],
  },
])
