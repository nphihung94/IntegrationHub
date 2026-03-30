import { createFileRoute, Outlet, redirect } from '@tanstack/react-router'
import { useAuthStore } from '@/stores/auth-store'
import { authService } from '@/services/auth-service'
import { AppLayout } from '@/components/layout/app-layout'

export const Route = createFileRoute('/_authenticated')({
  beforeLoad: async () => {
    const { token, setToken, setUser } = useAuthStore.getState()
    if (!token) {
      try {
        const refreshData = await authService.refresh()
        setToken(refreshData.access_token)
        const me = await authService.getMe()
        setUser(me)
      } catch {
        throw redirect({ to: '/login' })
      }
    }
  },
  component: () => <AppLayout><Outlet /></AppLayout>,
})
