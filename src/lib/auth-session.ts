"use client"

import * as React from "react"
import {
  personalRepository,
  type PersonalUsuario,
  type RolUsuario,
} from "@/lib/repositories"

export interface SessionUser {
  id: string
  nombre: string
  cargo: string
  rol: RolUsuario
  username: string
}

const SESSION_STORAGE_KEY = "satelcom_active_user"
const LOGGED_OUT_KEY = "satelcom_logged_out"
const SESSION_EVENT_NAME = "satelcom_session_changed"

export const EMPTY_SESSION_USER: SessionUser = {
  id: "",
  nombre: "",
  cargo: "",
  rol: "Personal",
  username: "",
}

export function isExplicitlyLoggedOut(): boolean {
  if (typeof window === "undefined") return false
  try {
    return window.localStorage.getItem(LOGGED_OUT_KEY) === "true"
  } catch {
    return false
  }
}

export function getStoredSessionUser(): SessionUser | null {
  if (typeof window === "undefined") return null
  try {
    const raw = window.localStorage.getItem(SESSION_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as SessionUser
    if (!parsed || !parsed.nombre || !parsed.rol) return null
    return parsed
  } catch {
    return null
  }
}

export function setActiveSessionUser(user: PersonalUsuario | SessionUser): void {
  if (typeof window === "undefined") return
  const session: SessionUser = {
    id: user.id,
    nombre: user.nombre,
    cargo: user.cargo,
    rol: user.rol,
    username: user.username || user.nombre,
  }
  try {
    window.localStorage.removeItem(LOGGED_OUT_KEY)
    window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session))
    window.dispatchEvent(new Event(SESSION_EVENT_NAME))
  } catch {
    // ignore storage errors
  }
}

export function clearActiveSessionUser(): void {
  if (typeof window === "undefined") return
  try {
    window.localStorage.removeItem(SESSION_STORAGE_KEY)
    window.localStorage.setItem(LOGGED_OUT_KEY, "true")
    window.dispatchEvent(new Event(SESSION_EVENT_NAME))
  } catch {
    // ignore
  }
}

export function useSessionUser(): {
  user: SessionUser
  isAdmin: boolean
  setSessionUser: (u: PersonalUsuario | SessionUser) => void
} {
  const [user, setUser] = React.useState<SessionUser>(EMPTY_SESSION_USER)

  React.useEffect(() => {
    const stored = getStoredSessionUser()
    if (stored) {
      setUser(stored)
    } else if (!isExplicitlyLoggedOut()) {
      // Si aún no hay sesión guardada en localStorage, carga el primer usuario Admin real de Supabase
      void personalRepository.getAll().then((rows) => {
        if (!rows || rows.length === 0) return
        const adminRow = rows.find((r) => r.rol === "Admin") ?? rows[0]
        if (adminRow) {
          setActiveSessionUser(adminRow)
          setUser({
            id: adminRow.id,
            nombre: adminRow.nombre,
            cargo: adminRow.cargo,
            rol: adminRow.rol,
            username: adminRow.username || adminRow.nombre,
          })
        }
      })
    }

    const handleSync = () => {
      const current = getStoredSessionUser()
      setUser(current ?? EMPTY_SESSION_USER)
    }
    window.addEventListener(SESSION_EVENT_NAME, handleSync)
    window.addEventListener("storage", handleSync)
    return () => {
      window.removeEventListener(SESSION_EVENT_NAME, handleSync)
      window.removeEventListener("storage", handleSync)
    }
  }, [])

  return {
    user,
    isAdmin: user.rol === "Admin",
    setSessionUser: setActiveSessionUser,
  }
}
