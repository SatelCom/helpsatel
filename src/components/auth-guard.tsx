"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import {
  getStoredSessionUser,
  isExplicitlyLoggedOut,
  setActiveSessionUser,
} from "@/lib/auth-session"
import { personalRepository } from "@/lib/repositories"

export function AuthGuard({ children }: { children: React.ReactNode }) {
  const router = useRouter()

  React.useEffect(() => {
    const verifyAccess = () => {
      if (isExplicitlyLoggedOut()) {
        router.replace("/login")
        return
      }
      const stored = getStoredSessionUser()
      if (!stored) {
        void personalRepository.getAll().then((rows) => {
          if (!rows || rows.length === 0) {
            router.replace("/login")
            return
          }
          const anyWithAccess = rows.some((r) => r.tieneAcceso && r.activo)
          if (anyWithAccess) {
            router.replace("/login")
          } else {
            const fallback = rows.find((r) => r.rol === "Admin") ?? rows[0]
            if (fallback) setActiveSessionUser(fallback)
          }
        })
      }
    }

    verifyAccess()
    window.addEventListener("satelcom_session_changed", verifyAccess)
    window.addEventListener("storage", verifyAccess)
    return () => {
      window.removeEventListener("satelcom_session_changed", verifyAccess)
      window.removeEventListener("storage", verifyAccess)
    }
  }, [router])

  return <>{children}</>
}
