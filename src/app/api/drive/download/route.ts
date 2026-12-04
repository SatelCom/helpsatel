import { NextRequest, NextResponse } from "next/server"
import { getDriveAccessToken, isGoogleDriveConfigured } from "@/lib/google-drive"

export async function GET(req: NextRequest) {
  const fileId = req.nextUrl.searchParams.get("id")?.trim()
  const fileName = req.nextUrl.searchParams.get("name")?.trim() || "archivo"
  const isInline = req.nextUrl.searchParams.get("inline") === "1"

  if (!fileId) {
    return NextResponse.json(
      { error: "Falta el parámetro id del archivo." },
      { status: 400 }
    )
  }

  if (!isGoogleDriveConfigured()) {
    return NextResponse.json(
      { error: "Google Drive no está configurado." },
      { status: 400 }
    )
  }

  try {
    const token = await getDriveAccessToken()
    const res = await fetch(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media&supportsAllDrives=true`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
        cache: "no-store",
      }
    )

    if (!res.ok) {
      const errText = await res.text()
      return NextResponse.json(
        { error: `No se pudo descargar desde Google Drive: ${errText}` },
        { status: res.status }
      )
    }

    const contentType =
      res.headers.get("content-type") || "application/octet-stream"
    const encodedName = encodeURIComponent(fileName)
    const dispositionType = isInline ? "inline" : "attachment"

    return new NextResponse(res.body, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Content-Disposition": `${dispositionType}; filename="${fileName.replace(/"/g, "")}"; filename*=UTF-8''${encodedName}`,
        "Cache-Control": "no-store",
      },
    })
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Error inesperado al descargar el archivo.",
      },
      { status: 500 }
    )
  }
}
