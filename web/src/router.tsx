import { createBrowserRouter } from 'react-router'
import { paths } from '@/lib/paths'
import { RootErrorBoundary } from '@/components/feedback/root-error-boundary'
import { AppLayout } from '@/components/layout/app-layout'
import { FullPageLoader } from '@/components/layout/full-page-loader'
import { GuestOnlyRoute } from '@/features/auth/guest-only-route'
import { HomeRedirect } from '@/features/auth/home-redirect'
import { ProtectedRoute } from '@/features/auth/protected-route'
import { NoTeamOnlyRoute, TeamRequiredRoute } from '@/features/teams/team-route-guard'

export const router = createBrowserRouter([
  {
    path: paths.home,
    Component: AppLayout,
    HydrateFallback: FullPageLoader,
    ErrorBoundary: RootErrorBoundary,
    children: [
      { index: true, Component: HomeRedirect },
      {
        Component: GuestOnlyRoute,
        children: [
          {
            path: paths.login,
            lazy: { Component: async () => (await import('@/pages/login-page')).LoginPage },
          },
          {
            path: paths.signUp,
            lazy: { Component: async () => (await import('@/pages/sign-up-page')).SignUpPage },
          },
        ],
      },
      {
        path: paths.forgotPassword,
        lazy: { Component: async () => (await import('@/pages/forgot-password-page')).ForgotPasswordPage },
      },
      {
        path: paths.updatePassword,
        lazy: { Component: async () => (await import('@/pages/update-password-page')).UpdatePasswordPage },
      },
      {
        Component: ProtectedRoute,
        children: [
          {
            Component: NoTeamOnlyRoute,
            children: [
              {
                path: paths.onboarding,
                lazy: { Component: async () => (await import('@/pages/onboarding-page')).OnboardingPage },
              },
            ],
          },
          {
            Component: TeamRequiredRoute,
            children: [
              {
                path: paths.products,
                lazy: { Component: async () => (await import('@/pages/products-page')).ProductsPage },
              },
            ],
          },
        ],
      },
      {
        path: '*',
        lazy: { Component: async () => (await import('@/pages/not-found-page')).NotFoundPage },
      },
    ],
  },
])
