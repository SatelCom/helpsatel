"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import {
  clearActiveSessionUser,
  getStoredSessionUser,
  setActiveSessionUser,
  subscribeSessionStore,
} from "@/lib/auth-session"

type AuthStatus = "checking" | "authenticated" | "unauthenticated"

function getClientAuthStatus(): AuthStatus {
  if (typeof window === "undefined") return "checking"
  const stored = getStoredSessionUser()
  return stored ? "authenticated" : "unauthenticated"
}

function getServerAuthStatus(): AuthStatus {
  return "checking"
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

  if (status !== "authenticated") {
    return <div className="min-h-svh bg-background" />
  }

  return <>{children}</>
}
