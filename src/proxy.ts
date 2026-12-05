import { NextResponse } from "next/server"
import type { NextRequest } from "next/server"

const SESSION_COOKIE_NAME = "satelcom_session"

export function proxy(request: NextRequest) {
  const hasSession =
    request.cookies.get(SESSION_COOKIE_NAME)?.value === "1"
  const { pathname } = request.nextUrl

  if (pathname === "/" || pathname.startsWith("/dashboard")) {
    if (!hasSession) {
      return NextResponse.redirect(new URL("/login", request.url))
    }
  }

  if (pathname === "/login" && hasSession) {
    return NextResponse.redirect(new URL("/dashboard", request.url))
  }

  return NextResponse.next()
}

export const config = {
  matcher: ["/", "/dashboard", "/dashboard/:path*", "/login"],
}
