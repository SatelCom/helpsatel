"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import {
  clearActiveSessionUser,
  getStoredSessionUser,
  setActiveSessionUser,
  subscribeSessionStore,
} from "@/lib/auth-session"

type AuthStatus = "authenticated" | "unauthenticated"

function getClientAuthStatus(): AuthStatus {
  if (typeof window === "undefined") return "authenticated"
  const stored = getStoredSessionUser()
  return stored ? "authenticated" : "unauthenticated"
}

function getServerAuthStatus(): AuthStatus {
  // `src/proxy.ts` ya protege `/dashboard` redirigiendo a `/login` si no hay cookie de sesión.
  // Retornar "authenticated" en SSR permite renderizar el App Shell y evita que Next.js
  // descarte (`drop`) los segmentos durante la validación de instant navigation.
  return "authenticated"
}

export function AuthGuard({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const status = React.useSyncExternalStore(
    subscribeSessionStore,
    getClientAuthStatus,
    getServerAuthStatus
  )

  React.useEffect(() => {
    const stored = getStoredSessionUser()
    if (stored) {
      // Asegura que la cookie de sesión esté sincronizada con localStorage
      setActiveSessionUser(stored)
      return
    }
    // Limpia cualquier cookie huérfana y redirige sin mostrar el dashboard
    clearActiveSessionUser()
    router.replace("/login")
  }, [status, router])

  if (status === "unauthenticated") {
    return <div className="min-h-svh bg-background" />
  }

  return <>{children}</>
}
