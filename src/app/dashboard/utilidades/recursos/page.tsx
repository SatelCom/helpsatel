"use client"

import * as React from "react"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { BaseDialog } from "@/components/model/base-dialog"
import {
  createFolderAction,
  deleteItemAction,
  getDriveStatusAndItemsAction,
  renameItemAction,
  uploadFileAction,
} from "@/app/actions/drive"
import type { DriveItem } from "@/lib/google-drive"
import { useSessionUser } from "@/lib/auth-session"
import { recursoRepository } from "@/lib/repositories"
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Cloud,
  CloudUpload,
  Download,
  ExternalLink,
  Eye,
  File,
  FileArchive,
  FileImage,
  FileSpreadsheet,
  FileText,
  Folder,
  FolderOpen,
  FolderPlus,
  HardDrive,
  LayoutGrid,
  List,
  Loader2,
  Pencil,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  X,
} from "lucide-react"

type FolderCrumb = {
  id: string
  name: string
}

type PendingUploadFile = {
  id: string
  file: File
  customName: string
  status?: "pending" | "uploading" | "done" | "error"
}

type UploadQueueItem = {
  id: string
  fileName: string
  fileSize: number
  mimeType: string
  folderId: string
  folderName: string
  status: "pending" | "uploading" | "done" | "error"
  errorMessage?: string
}

function getFinalFileName(file: File, customName: string): string {
  const cleanName = customName.trim()
  const ext = file.name.includes(".") ? `.${file.name.split(".").pop()}` : ""
  if (!cleanName) return file.name
  if (ext && !cleanName.toLowerCase().endsWith(ext.toLowerCase())) {
    return `${cleanName}${ext}`
  }
  return cleanName
}

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return "—"
  const units = ["B", "KB", "MB", "GB"]
  let idx = 0
  let val = bytes
  while (val >= 1024 && idx < units.length - 1) {
    val /= 1024
    idx++
  }
  return `${val.toFixed(idx === 0 ? 0 : 1)} ${units[idx]}`
}

function formatDate(isoStr: string): string {
  try {
    const d = new Date(isoStr)
    return d.toLocaleDateString("es-PE", {
      year: "numeric",
      month: "short",
      day: "2-digit",
    })
  } catch {
    return isoStr.slice(0, 10)
  }
}

function getFileVisuals(name: string, mimeType: string) {
  const lower = name.toLowerCase()
  const mime = mimeType.toLowerCase()

  if (lower.endsWith(".pdf") || mime.includes("pdf")) {
    return {
      category: "PDF",
      label: "Documento PDF",
      icon: FileText,
      iconBg:
        "bg-rose-100 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800",
      badgeClass:
        "bg-rose-100 text-rose-700 border-rose-200 dark:bg-rose-950 dark:text-rose-300",
    }
  }
  if (
    lower.endsWith(".xls") ||
    lower.endsWith(".xlsx") ||
    lower.endsWith(".csv") ||
    mime.includes("spreadsheet") ||
    mime.includes("excel")
  ) {
    return {
      category: "EXCEL",
      label: "Hoja de Cálculo",
      icon: FileSpreadsheet,
      iconBg:
        "bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800",
      badgeClass:
        "bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-950 dark:text-emerald-300",
    }
  }
  if (
    lower.endsWith(".png") ||
    lower.endsWith(".jpg") ||
    lower.endsWith(".jpeg") ||
    lower.endsWith(".webp") ||
    mime.startsWith("image/")
  ) {
    return {
      category: "IMAGEN",
      label: "Imagen",
      icon: FileImage,
      iconBg:
        "bg-purple-100 text-purple-700 border-purple-200 dark:bg-purple-950/60 dark:text-purple-300 dark:border-purple-800",
      badgeClass:
        "bg-purple-100 text-purple-700 border-purple-200 dark:bg-purple-950 dark:text-purple-300",
    }
  }
  if (
    lower.endsWith(".zip") ||
    lower.endsWith(".rar") ||
    lower.endsWith(".7z") ||
    lower.endsWith(".bin") ||
    lower.endsWith(".cfg") ||
    mime.includes("zip") ||
    mime.includes("compressed")
  ) {
    return {
      category: "ARCHIVO",
      label: "Comprimido / Firmware",
      icon: FileArchive,
      iconBg:
        "bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800",
      badgeClass:
        "bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-950 dark:text-amber-300",
    }
  }
  if (
    lower.endsWith(".doc") ||
    lower.endsWith(".docx") ||
    lower.endsWith(".txt") ||
    mime.includes("word") ||
    mime.includes("document")
  ) {
    return {
      category: "DOC",
      label: "Documento",
      icon: FileText,
      iconBg:
        "bg-blue-100 text-blue-700 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800",
      badgeClass:
        "bg-blue-100 text-blue-700 border-blue-200 dark:bg-blue-950 dark:text-blue-300",
    }
  }

  return {
    category: "ARCHIVO",
    label: "Archivo General",
    icon: File,
    iconBg:
      "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-900 dark:text-slate-300 dark:border-slate-800",
    badgeClass:
      "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-900 dark:text-slate-300",
  }
}

export default function RecursosPage() {
  const { isAdmin } = useSessionUser()
  const [localItems, setLocalItems] = React.useState<DriveItem[]>([])
  const [remoteItems, setRemoteItems] = React.useState<DriveItem[]>([])
  const [driveConnected, setDriveConnected] = React.useState(false)
  const [loading, setLoading] = React.useState(true)
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null)

  // Navegación por carpetas
  const [breadcrumbs, setBreadcrumbs] = React.useState<FolderCrumb[]>([
    { id: "root", name: "Drive Principal" },
  ])
  const currentFolder = breadcrumbs[breadcrumbs.length - 1]

  // Búsqueda, filtro, vista (Cards | Tabla) y selección múltiple
  const [search, setSearch] = React.useState("")
  const [typeFilter, setTypeFilter] = React.useState("Todos")
  const [viewMode, setViewMode] = React.useState<"cards" | "table">("cards")
  const [selectedIds, setSelectedIds] = React.useState<string[]>([])
  const [bulkDeleteDialogOpen, setBulkDeleteDialogOpen] = React.useState(false)
  const [bulkDeleting, setBulkDeleting] = React.useState(false)
  const [bulkDownloading, setBulkDownloading] = React.useState(false)

  // Dialog: Subir Archivos (1 o múltiples archivos con nombre editable por archivo)
  const [uploadDialogOpen, setUploadDialogOpen] = React.useState(false)
  const [pendingFiles, setPendingFiles] = React.useState<PendingUploadFile[]>([])
  const [uploading, setUploading] = React.useState(false)
  const [isDraggingFile, setIsDraggingFile] = React.useState(false)
  const [isDraggingOverWorkspace, setIsDraggingOverWorkspace] =
    React.useState(false)
  const [dragTargetFolder, setDragTargetFolder] =
    React.useState<FolderCrumb | null>(null)
  const [uploadQueue, setUploadQueue] = React.useState<UploadQueueItem[]>([])
  const [uploadTrayOpen, setUploadTrayOpen] = React.useState(false)
  const [uploadTrayMinimized, setUploadTrayMinimized] = React.useState(false)
  const fileInputRef = React.useRef<HTMLInputElement | null>(null)

  function handleFilesAdded(fileList: FileList | null) {
    if (!fileList || fileList.length === 0) return
    const incoming: PendingUploadFile[] = Array.from(fileList).map((file, idx) => {
      const baseName = file.name.includes(".")
        ? file.name.slice(0, file.name.lastIndexOf("."))
        : file.name
      return {
        id: `${file.name}-${file.size}-${Date.now()}-${idx}`,
        file,
        customName: baseName,
      }
    })
    setPendingFiles((prev) => [...prev, ...incoming])
    if (fileInputRef.current) {
      fileInputRef.current.value = ""
    }
  }

  function updatePendingFileName(id: string, newName: string) {
    setPendingFiles((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, customName: newName } : item
      )
    )
  }

  function removePendingFile(id: string) {
    setPendingFiles((prev) => prev.filter((item) => item.id !== id))
  }

  // Dialog: Crear Carpeta
  const [folderDialogOpen, setFolderDialogOpen] = React.useState(false)
  const [newFolderName, setNewFolderName] = React.useState("")

  // Dialog: Renombrar
  const [renameDialogOpen, setRenameDialogOpen] = React.useState(false)
  const [renamingItem, setRenamingItem] = React.useState<DriveItem | null>(null)
  const [renameValue, setRenameValue] = React.useState("")

  // Dialog: Confirmar Eliminación
  const [deleteDialogOpen, setDeleteDialogOpen] = React.useState(false)
  const [deletingItem, setDeletingItem] = React.useState<DriveItem | null>(null)

  // Dialog: Vista Previa en Modal (PDF / Imágenes)
  const [previewItem, setPreviewItem] = React.useState<DriveItem | null>(null)

  const fetchFolderContents = React.useCallback((folderId: string) => {
    return getDriveStatusAndItemsAction(folderId)
      .then((res) => {
        setDriveConnected(res.configured)
        if (res.configured) {
          setRemoteItems(res.items)
          if (res.error) setErrorMsg(res.error)
          return
        }
        if (recursoRepository.isConfigured()) {
          return recursoRepository.getByFolder(folderId).then((mapped) => {
            if (mapped) {
              setLocalItems((prev) => {
                const others = prev.filter((p) => p.parentId !== folderId)
                return [...others, ...mapped]
              })
            }
          })
        }
      })
      .catch(() => {
        setDriveConnected(false)
      })
      .finally(() => {
        setLoading(false)
      })
  }, [])

  const loadFolderContents = React.useCallback(
    async (folderId: string) => {
      setLoading(true)
      setErrorMsg(null)
      await fetchFolderContents(folderId)
    },
    [fetchFolderContents]
  )

  React.useEffect(() => {
    let active = true
    getDriveStatusAndItemsAction(currentFolder.id)
      .then((res) => {
        if (!active) return
        setDriveConnected(res.configured)
        if (res.configured) {
          setRemoteItems(res.items)
          if (res.error) setErrorMsg(res.error)
          return
        }
        if (recursoRepository.isConfigured()) {
          return recursoRepository
            .getByFolder(currentFolder.id)
            .then((mapped) => {
              if (!active || !mapped) return
              setLocalItems((prev) => {
                const others = prev.filter(
                  (p) => p.parentId !== currentFolder.id
                )
                return [...others, ...mapped]
              })
            })
        }
      })
      .catch(() => {
        if (active) setDriveConnected(false)
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    const unsubscribe = recursoRepository.subscribeFolder(
      currentFolder.id,
      (mapped) => {
        if (!driveConnected) {
          setLocalItems((prev) => {
            const others = prev.filter((p) => p.parentId !== currentFolder.id)
            return [...others, ...mapped]
          })
        }
      }
    )
    return () => {
      active = false
      unsubscribe()
    }
  }, [currentFolder.id, driveConnected])

  const activeItems = React.useMemo(() => {
    const source = driveConnected
      ? remoteItems
      : localItems.filter((item) => item.parentId === currentFolder.id)

    const q = search.trim().toLowerCase()
    return source.filter((item) => {
      if (q && !item.name.toLowerCase().includes(q)) return false
      if (typeFilter === "CARPETAS") return item.isFolder
      if (typeFilter === "ARCHIVOS") return !item.isFolder
      if (typeFilter === "PDF") {
        return !item.isFolder && getFileVisuals(item.name, item.mimeType).category === "PDF"
      }
      if (typeFilter === "EXCEL") {
        return !item.isFolder && getFileVisuals(item.name, item.mimeType).category === "EXCEL"
      }
      if (typeFilter === "IMAGEN") {
        return !item.isFolder && getFileVisuals(item.name, item.mimeType).category === "IMAGEN"
      }
      return true
    })
  }, [driveConnected, remoteItems, localItems, currentFolder.id, search, typeFilter])

  const folders = React.useMemo(
    () => activeItems.filter((i) => i.isFolder),
    [activeItems]
  )
  const files = React.useMemo(
    () => activeItems.filter((i) => !i.isFolder),
    [activeItems]
  )
  const previewableFiles = React.useMemo(
    () =>
      files.filter((f) => {
        const cat = getFileVisuals(f.name, f.mimeType).category
        return cat === "PDF" || cat === "IMAGEN"
      }),
    [files]
  )

  const currentFolderUploadingItems = React.useMemo(
    () =>
      uploadQueue.filter(
        (q) =>
          q.folderId === currentFolder.id &&
          (q.status === "uploading" || q.status === "pending")
      ),
    [uploadQueue, currentFolder.id]
  )

  const activeUploadsCount = React.useMemo(
    () =>
      uploadQueue.filter(
        (q) => q.status === "uploading" || q.status === "pending"
      ).length,
    [uploadQueue]
  )
  const doneUploadsCount = React.useMemo(
    () => uploadQueue.filter((q) => q.status === "done").length,
    [uploadQueue]
  )
  const errorUploadsCount = React.useMemo(
    () => uploadQueue.filter((q) => q.status === "error").length,
    [uploadQueue]
  )

  function enterFolder(folder: DriveItem) {
    setSearch("")
    setSelectedIds([])
    setPreviewItem(null)
    setLoading(true)
    setErrorMsg(null)
    setBreadcrumbs((prev) => [...prev, { id: folder.id, name: folder.name }])
  }

  function navigateToCrumb(index: number) {
    setSearch("")
    setSelectedIds([])
    setPreviewItem(null)
    setLoading(true)
    setErrorMsg(null)
    setBreadcrumbs((prev) => prev.slice(0, index + 1))
  }

  function goUpOneLevel() {
    if (breadcrumbs.length <= 1) return
    setSearch("")
    setSelectedIds([])
    setPreviewItem(null)
    setLoading(true)
    setErrorMsg(null)
    setBreadcrumbs((prev) => prev.slice(0, prev.length - 1))
  }

  function toggleSelectItem(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    )
  }

  const allVisibleSelected =
    activeItems.length > 0 &&
    activeItems.every((item) => selectedIds.includes(item.id))

  function toggleSelectAllVisible() {
    if (allVisibleSelected) {
      const visibleSet = new Set(activeItems.map((i) => i.id))
      setSelectedIds((prev) => prev.filter((id) => !visibleSet.has(id)))
    } else {
      const visibleIds = activeItems.map((i) => i.id)
      setSelectedIds((prev) => Array.from(new Set([...prev, ...visibleIds])))
    }
  }

  function openUploadDialog() {
    setPendingFiles([])
    setUploadDialogOpen(true)
  }

  function openCreateFolderDialog() {
    setNewFolderName("")
    setFolderDialogOpen(true)
  }

  function openRenameDialog(item: DriveItem) {
    setRenamingItem(item)
    setRenameValue(item.name)
    setRenameDialogOpen(true)
  }

  function openDeleteDialog(item: DriveItem) {
    if (!isAdmin) return
    setDeletingItem(item)
    setDeleteDialogOpen(true)
  }

  async function handleCreateFolder() {
    const trimmed = newFolderName.trim()
    if (!trimmed) return

    if (driveConnected) {
      setLoading(true)
      const res = await createFolderAction(trimmed, currentFolder.id)
      if (res.item) {
        setRemoteItems((prev) => [res.item!, ...prev])
        void recursoRepository.create({
          ...res.item,
          parentId: currentFolder.id,
        })
      } else if (res.error) {
        setErrorMsg(res.error)
      }
      setLoading(false)
      return
    }

    const newFolder: DriveItem = {
      id: `fld-${Date.now()}`,
      name: trimmed,
      mimeType: "application/vnd.google-apps.folder",
      isFolder: true,
      size: 0,
      modifiedTime: new Date().toISOString(),
      parentId: currentFolder.id,
    }
    setLocalItems((prev) => [newFolder, ...prev])
    void recursoRepository.create(newFolder)
  }

  async function executeUploadBatch(
    entries: PendingUploadFile[],
    targetFolder: FolderCrumb
  ) {
    if (entries.length === 0) return

    const queueEntries: UploadQueueItem[] = entries.map((entry) => ({
      id: entry.id,
      fileName: getFinalFileName(entry.file, entry.customName),
      fileSize: entry.file.size,
      mimeType: entry.file.type || "application/octet-stream",
      folderId: targetFolder.id,
      folderName: targetFolder.name,
      status: "pending",
    }))

    setUploadQueue((prev) => [...queueEntries, ...prev])
    setUploadTrayOpen(true)
    setUploadTrayMinimized(false)
    setUploading(true)

    for (const entry of entries) {
      const finalName = getFinalFileName(entry.file, entry.customName)

      setUploadQueue((prev) =>
        prev.map((q) =>
          q.id === entry.id ? { ...q, status: "uploading" } : q
        )
      )

      if (driveConnected) {
        const formData = new FormData()
        formData.append("file", entry.file)
        formData.append("customName", finalName)
        formData.append("parentFolderId", targetFolder.id)

        const res = await uploadFileAction(formData)
        if (res.item) {
          const uploadedItem = res.item
          if (targetFolder.id === currentFolder.id) {
            setRemoteItems((prev) => [uploadedItem, ...prev])
          }
          void recursoRepository.create({
            ...uploadedItem,
            parentId: targetFolder.id,
          })
          setUploadQueue((prev) =>
            prev.map((q) => (q.id === entry.id ? { ...q, status: "done" } : q))
          )
        } else {
          const errText = res.error || "Error al subir a Google Drive"
          setErrorMsg(errText)
          setUploadQueue((prev) =>
            prev.map((q) =>
              q.id === entry.id
                ? { ...q, status: "error", errorMessage: errText }
                : q
            )
          )
        }
      } else {
        await new Promise((r) => setTimeout(r, 500))
        const objectUrl =
          typeof URL !== "undefined"
            ? URL.createObjectURL(entry.file)
            : undefined
        const newFile: DriveItem = {
          id: `fil-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name: finalName,
          mimeType: entry.file.type || "application/octet-stream",
          isFolder: false,
          size: entry.file.size,
          modifiedTime: new Date().toISOString(),
          parentId: targetFolder.id,
          webViewLink: objectUrl,
          webContentLink: objectUrl,
        }
        void recursoRepository.create(newFile)
        setLocalItems((prev) => [newFile, ...prev])
        setUploadQueue((prev) =>
          prev.map((q) => (q.id === entry.id ? { ...q, status: "done" } : q))
        )
      }
    }

    setUploading(false)
  }

  async function handleUploadFile() {
    if (pendingFiles.length === 0) return
    const batch = [...pendingFiles]
    setPendingFiles([])
    await executeUploadBatch(batch, currentFolder)
  }

  function handleDirectDropFiles(
    fileList: FileList | null,
    targetFolder: FolderCrumb = currentFolder
  ) {
    if (!fileList || fileList.length === 0) return
    const incoming: PendingUploadFile[] = Array.from(fileList).map(
      (file, idx) => {
        const baseName = file.name.includes(".")
          ? file.name.slice(0, file.name.lastIndexOf("."))
          : file.name
        return {
          id: `drop-${file.name}-${file.size}-${Date.now()}-${idx}`,
          file,
          customName: baseName,
        }
      }
    )
    void executeUploadBatch(incoming, targetFolder)
  }

  async function handleRenameItem() {
    if (!renamingItem || !renameValue.trim()) return
    const updatedName = renameValue.trim()

    if (driveConnected) {
      const res = await renameItemAction(renamingItem.id, updatedName)
      if (res.ok) {
        setRemoteItems((prev) =>
          prev.map((i) =>
            i.id === renamingItem.id ? { ...i, name: updatedName } : i
          )
        )
        void recursoRepository.rename(renamingItem.id, updatedName)
      }
      return
    }

    setLocalItems((prev) =>
      prev.map((i) =>
        i.id === renamingItem.id ? { ...i, name: updatedName } : i
      )
    )
    void recursoRepository.rename(renamingItem.id, updatedName)
  }

  async function handleConfirmDelete() {
    if (!deletingItem) return
    const item = deletingItem
    setDeletingItem(null)

    if (driveConnected) {
      const res = await deleteItemAction(item.id)
      if (res.ok) {
        setRemoteItems((prev) => prev.filter((i) => i.id !== item.id))
        void recursoRepository.delete(item.id)
      } else {
        setErrorMsg(`No se pudo eliminar "${item.name}" de Google Drive.`)
      }
      return
    }

    setLocalItems((prev) =>
      prev.filter((i) => i.id !== item.id && i.parentId !== item.id)
    )
    setSelectedIds((prev) => prev.filter((id) => id !== item.id))
    void recursoRepository.delete(item.id)
  }

  async function handleConfirmBulkDelete() {
    if (selectedIds.length === 0) return
    const idsToDelete = [...selectedIds]
    setBulkDeleting(true)

    if (driveConnected) {
      await Promise.all(
        idsToDelete.map(async (id) => {
          const res = await deleteItemAction(id)
          if (res.ok) {
            void recursoRepository.delete(id)
          }
        })
      )
      const deletedSet = new Set(idsToDelete)
      setRemoteItems((prev) => prev.filter((i) => !deletedSet.has(i.id)))
    } else {
      const deletedSet = new Set(idsToDelete)
      setLocalItems((prev) =>
        prev.filter((i) => !deletedSet.has(i.id) && !deletedSet.has(i.parentId))
      )
      for (const id of idsToDelete) {
        void recursoRepository.delete(id)
      }
    }

    setSelectedIds([])
    setBulkDeleting(false)
    setBulkDeleteDialogOpen(false)
  }

  function getDownloadHref(file: DriveItem): string {
    if (driveConnected) {
      return `/api/drive/download?id=${encodeURIComponent(file.id)}&name=${encodeURIComponent(file.name)}`
    }
    return file.webContentLink || file.webViewLink || "#"
  }

  function getInlinePreviewHref(file: DriveItem): string {
    if (driveConnected) {
      return `/api/drive/download?id=${encodeURIComponent(file.id)}&name=${encodeURIComponent(file.name)}&inline=1`
    }
    return file.webViewLink || file.webContentLink || "#"
  }

  function togglePreviewItem(file: DriveItem) {
    setPreviewItem((prev) => (prev?.id === file.id ? null : file))
  }

  function triggerSingleDownload(file: DriveItem) {
    const href = getDownloadHref(file)
    if (!href || href === "#") return
    const a = document.createElement("a")
    a.href = href
    a.download = file.name
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
  }

  async function handleBulkDownload() {
    if (selectedIds.length === 0) return
    setBulkDownloading(true)
    try {
      const selectedSet = new Set(selectedIds)
      const chosenItems = activeItems.filter((item) => selectedSet.has(item.id))
      const filesToDownload: DriveItem[] = []

      for (const item of chosenItems) {
        if (!item.isFolder) {
          filesToDownload.push(item)
        } else if (driveConnected) {
          const sub = await getDriveStatusAndItemsAction(item.id)
          const subFiles = sub.items.filter((x) => !x.isFolder)
          filesToDownload.push(...subFiles)
        } else {
          const subFiles = localItems.filter(
            (x) => x.parentId === item.id && !x.isFolder
          )
          filesToDownload.push(...subFiles)
        }
      }

      for (let i = 0; i < filesToDownload.length; i++) {
        triggerSingleDownload(filesToDownload[i])
        if (i < filesToDownload.length - 1) {
          await new Promise((r) => setTimeout(r, 350))
        }
      }
    } finally {
      setBulkDownloading(false)
    }
  }

  function countChildItems(folderId: string): number {
    if (driveConnected) return 0
    return localItems.filter((i) => i.parentId === folderId).length
  }

  return (
    <div className="flex h-full min-h-0 flex-col gap-3 overflow-hidden">
      {/* Cabecera Principal */}
      <div className="flex shrink-0 flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight">
              Recursos y Archivos
            </h1>
            <Badge
              variant="outline"
              className="border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300"
            >
              <Cloud className="mr-1 size-3" />
              Google Drive Conectado
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground">
            Gestión de archivos en cards y organización por carpetas dentro de Google Drive.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {selectedIds.length > 0 && (
            <>
              <Button
                variant="outline"
                size="sm"
                onClick={handleBulkDownload}
                disabled={bulkDownloading}
                title="Descargar recursos seleccionados"
              >
                <Download className="size-3.5" />
                {bulkDownloading
                  ? "Descargando..."
                  : `Descargar (${selectedIds.length})`}
              </Button>
              {isAdmin && (
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => setBulkDeleteDialogOpen(true)}
                >
                  <Trash2 className="size-3.5" />
                  Eliminar ({selectedIds.length})
                </Button>
              )}
            </>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={() => loadFolderContents(currentFolder.id)}
            disabled={loading}
            title="Sincronizar con Google Drive"
          >
            <RefreshCw className={`size-3.5 ${loading ? "animate-spin" : ""}`} />
          </Button>
          <Button variant="outline" size="sm" onClick={openCreateFolderDialog}>
            <FolderPlus className="size-4" />
            Nueva Carpeta
          </Button>
          <Button size="sm" onClick={openUploadDialog}>
            <Upload className="size-4" />
            Subir Archivo
          </Button>
        </div>
      </div>

      {/* Barra de Navegación (Breadcrumbs de Carpetas) + Filtros */}
      <div className="flex shrink-0 flex-col gap-2 rounded-xl border bg-card p-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          {breadcrumbs.length > 1 && (
            <Button
              variant="ghost"
              size="icon-xs"
              onClick={goUpOneLevel}
              title="Subir un nivel"
              className="mr-1"
            >
              <ArrowLeft className="size-4" />
            </Button>
          )}
          <HardDrive className="size-4 text-primary" />
          {breadcrumbs.map((crumb, idx) => {
            const isLast = idx === breadcrumbs.length - 1
            return (
              <React.Fragment key={crumb.id}>
                {idx > 0 && (
                  <ChevronRight className="size-3.5 text-muted-foreground" />
                )}
                <button
                  type="button"
                  onClick={() => navigateToCrumb(idx)}
                  className={`cursor-pointer rounded-md px-2 py-0.5 text-xs transition-colors ${isLast
                    ? "bg-primary/10 font-bold text-primary"
                    : "font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
                    }`}
                >
                  {crumb.name}
                </button>
              </React.Fragment>
            )
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={toggleSelectAllVisible}
            disabled={activeItems.length === 0}
            className="w-40 justify-center"
            title={
              allVisibleSelected
                ? "Deseleccionar Todos"
                : "Seleccionar Todos los visibles"
            }
          >
            <Check className="size-3.5" />
            {allVisibleSelected ? "Deseleccionar todo" : "Seleccionar todo"}
          </Button>

          {/* Selector de Vista: Cards | Tabla */}
          <div className="inline-flex h-8 items-center rounded-lg border bg-muted/50 p-0.5">
            <button
              type="button"
              onClick={() => setViewMode("cards")}
              className={`inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md px-2.5 text-xs font-semibold transition-all ${viewMode === "cards"
                ? "bg-background text-foreground shadow-2xs"
                : "text-muted-foreground hover:text-foreground"
                }`}
              title="Vista en Cards"
            >
              <LayoutGrid className="size-3.5" />
              <span>Cards</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode("table")}
              className={`inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md px-2.5 text-xs font-semibold transition-all ${viewMode === "table"
                ? "bg-background text-foreground shadow-2xs"
                : "text-muted-foreground hover:text-foreground"
                }`}
              title="Vista en Tabla"
            >
              <List className="size-3.5" />
              <span>Tabla</span>
            </button>
          </div>

          <Select
            value={typeFilter}
            onValueChange={(val) => {
              if (val) setTypeFilter(val)
            }}
          >
            <SelectTrigger className="w-48">
              <span className="text-xs text-muted-foreground">Ver:</span>
              <span className="truncate font-medium">
                {typeFilter === "Todos"
                  ? "Todos los recursos"
                  : typeFilter === "CARPETAS"
                    ? "Solo Carpetas"
                    : typeFilter === "ARCHIVOS"
                      ? "Solo Archivos"
                      : typeFilter === "PDF"
                        ? "Documentos PDF"
                        : typeFilter === "EXCEL"
                          ? "Hojas de Cálculo"
                          : "Imágenes"}
              </span>
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectLabel>Filtrar Recursos</SelectLabel>
                <SelectItem value="Todos">Todos los recursos</SelectItem>
                <SelectItem value="CARPETAS">Solo Carpetas</SelectItem>
                <SelectItem value="ARCHIVOS">Solo Archivos</SelectItem>
                <SelectItem value="PDF">Documentos PDF</SelectItem>
                <SelectItem value="EXCEL">Hojas de Cálculo</SelectItem>
                <SelectItem value="IMAGEN">Imágenes</SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>

          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Buscar archivo o carpeta..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-8 pl-8 text-xs"
            />
          </div>
        </div>
      </div>

      {errorMsg && (
        <div className="shrink-0 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
          {errorMsg}
        </div>
      )}

      {/* Contenedor Dividido: Izquierda (Lista de Recursos) | Derecha (Panel de Vista Previa) */}
      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-hidden lg:flex-row">
        {/* Columna Izquierda: Contenedor Principal con Scroll Interno y Drag & Drop (Cards o Tabla) */}
        <div
          onDragOver={(e) => {
            e.preventDefault()
            e.stopPropagation()
            if (e.dataTransfer.types.includes("Files")) {
              e.dataTransfer.dropEffect = "copy"
              if (!isDraggingOverWorkspace) setIsDraggingOverWorkspace(true)
            }
          }}
          onDragLeave={(e) => {
            e.preventDefault()
            e.stopPropagation()
            const rect = e.currentTarget.getBoundingClientRect()
            const { clientX, clientY } = e
            if (
              clientX <= rect.left ||
              clientX >= rect.right ||
              clientY <= rect.top ||
              clientY >= rect.bottom
            ) {
              setIsDraggingOverWorkspace(false)
              setDragTargetFolder(null)
            }
          }}
          onDrop={(e) => {
            e.preventDefault()
            e.stopPropagation()
            const target = dragTargetFolder ?? currentFolder
            setIsDraggingOverWorkspace(false)
            setDragTargetFolder(null)
            if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
              handleDirectDropFiles(e.dataTransfer.files, target)
            }
          }}
          className="relative min-h-0 flex-1 overflow-y-auto pr-1"
        >
          {/* Overlay Estilo Google Drive al Arrastrar Archivos */}
          {isDraggingOverWorkspace && (
            <div className="pointer-events-none sticky inset-0 z-30 flex h-full min-h-[260px] w-full flex-col items-center justify-end rounded-xl border-2 border-dashed border-blue-500 bg-blue-500/10 p-6 backdrop-blur-[1px] transition-all">
              <div className="mb-4 flex items-center gap-3 rounded-full border border-blue-400/50 bg-blue-600 px-5 py-2.5 text-white shadow-xl">
                <CloudUpload className="size-5 animate-bounce" />
                <div className="text-left text-xs">
                  <p className="font-bold">
                    Suelta los archivos aquí para subirlos inmediatamente
                  </p>
                  <p className="text-[11px] text-blue-100">
                    Destino:{" "}
                    <span className="font-semibold underline">
                      {dragTargetFolder
                        ? dragTargetFolder.name
                        : currentFolder.name}
                    </span>
                  </p>
                </div>
              </div>
            </div>
          )}

          {loading ? (
            <div className="flex h-64 flex-col items-center justify-center gap-2 text-muted-foreground">
              <Loader2 className="size-7 animate-spin text-primary" />
              <p className="text-xs font-medium">
                Cargando recursos desde Google Drive...
              </p>
            </div>
          ) : folders.length === 0 &&
            files.length === 0 &&
            currentFolderUploadingItems.length === 0 ? (
            <div className="flex h-full min-h-[260px] flex-col items-center justify-center gap-3 rounded-xl border border-dashed bg-muted/10 p-8 text-center">
              <div className="flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
                <CloudUpload className="size-6" />
              </div>
              <div>
                <p className="text-sm font-semibold">
                  Esta carpeta está vacía
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Arrastra y suelta archivos directamente aquí o usa los botones inferiores.
                </p>
              </div>
              <div className="flex items-center gap-2 pt-1">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={openCreateFolderDialog}
                >
                  <FolderPlus className="size-4" />
                  Crear Carpeta Aquí
                </Button>
                <Button size="sm" onClick={openUploadDialog}>
                  <Upload className="size-4" />
                  Subir Archivo
                </Button>
              </div>
            </div>
          ) : viewMode === "table" ? (
            /* VISTA EN TABLA */
            <div className="overflow-hidden rounded-xl border bg-card shadow-xs">
              <Table className="min-w-[820px] table-fixed">
                <TableHeader>
                  <TableRow className="bg-muted/30">
                    <TableHead className="w-[46px] text-center">
                      <button
                        type="button"
                        onClick={toggleSelectAllVisible}
                        title={
                          allVisibleSelected
                            ? "Deseleccionar Todos"
                            : "Seleccionar Todos"
                        }
                        className={`inline-flex size-5 shrink-0 cursor-pointer items-center justify-center rounded border align-middle leading-none ${allVisibleSelected
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-muted-foreground/40 bg-background hover:border-primary"
                          }`}
                      >
                        <Check
                          className={`pointer-events-none size-3.5 shrink-0 ${allVisibleSelected ? "opacity-100" : "opacity-0"
                            }`}
                        />
                      </button>
                    </TableHead>
                    <TableHead className="w-[340px] text-xs font-bold uppercase">
                      Nombre del Recurso
                    </TableHead>
                    <TableHead className="w-[140px] text-center text-xs font-bold uppercase">
                      Tipo
                    </TableHead>
                    <TableHead className="w-[110px] text-center text-xs font-bold uppercase">
                      Tamaño
                    </TableHead>
                    <TableHead className="w-[130px] text-center text-xs font-bold uppercase">
                      Modificado
                    </TableHead>
                    <TableHead className="w-[150px] text-right text-xs font-bold uppercase">
                      Acciones
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {/* Filas en curso de subida estilo Google Drive */}
                  {currentFolderUploadingItems.map((upItem) => {
                    const vis = getFileVisuals(upItem.fileName, upItem.mimeType)
                    const IconComp = vis.icon
                    return (
                      <TableRow
                        key={upItem.id}
                        className="bg-blue-50/50 dark:bg-blue-950/25"
                      >
                        <TableCell className="text-center">
                          <Loader2 className="mx-auto size-4 animate-spin text-blue-600 dark:text-blue-400" />
                        </TableCell>
                        <TableCell>
                          <div className="flex min-w-0 flex-col gap-1">
                            <div className="flex min-w-0 items-center gap-2.5">
                              <div
                                className={`flex size-8 shrink-0 items-center justify-center rounded-lg border opacity-75 ${vis.iconBg}`}
                              >
                                <IconComp className="size-4" />
                              </div>
                              <span className="truncate text-sm font-semibold text-foreground">
                                {upItem.fileName}
                              </span>
                            </div>
                            <div className="h-1 w-full overflow-hidden rounded-full bg-blue-200/70 dark:bg-blue-900/50">
                              <div className="h-full w-2/3 animate-pulse rounded-full bg-blue-600 dark:bg-blue-400" />
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="text-center">
                          <Badge
                            variant="outline"
                            className="border-blue-300 bg-blue-100/80 text-[10px] font-bold text-blue-700 dark:border-blue-800 dark:bg-blue-950 dark:text-blue-300"
                          >
                            {upItem.status === "uploading"
                              ? "SUBIENDO..."
                              : "EN COLA"}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-center font-mono text-xs text-muted-foreground">
                          {formatBytes(upItem.fileSize)}
                        </TableCell>
                        <TableCell className="text-center text-xs font-medium text-blue-600 dark:text-blue-400">
                          Cargando...
                        </TableCell>
                        <TableCell className="text-right text-xs text-muted-foreground">
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-600 dark:text-blue-400">
                            <Loader2 className="size-3 animate-spin" />
                            Drive
                          </span>
                        </TableCell>
                      </TableRow>
                    )
                  })}

                  {activeItems.map((item) => {
                    const isSelected = selectedIds.includes(item.id)
                    const vis = getFileVisuals(item.name, item.mimeType)
                    const IconComp = item.isFolder ? Folder : vis.icon
                    const isDropTarget =
                      item.isFolder && dragTargetFolder?.id === item.id
                    return (
                      <TableRow
                        key={item.id}
                        onDragOver={(e) => {
                          if (
                            item.isFolder &&
                            e.dataTransfer.types.includes("Files")
                          ) {
                            e.preventDefault()
                            setDragTargetFolder({ id: item.id, name: item.name })
                          }
                        }}
                        onDragLeave={() => {
                          if (
                            item.isFolder &&
                            dragTargetFolder?.id === item.id
                          ) {
                            setDragTargetFolder(null)
                          }
                        }}
                        className={
                          isDropTarget
                            ? "bg-blue-50/60 dark:bg-blue-950/30"
                            : isSelected
                              ? "bg-primary/5 hover:bg-primary/10"
                              : item.isFolder
                                ? "cursor-pointer hover:bg-muted/50"
                                : undefined
                        }
                        onClick={() => {
                          if (item.isFolder) enterFolder(item)
                        }}
                      >
                        <TableCell
                          className="text-center"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={() => toggleSelectItem(item.id)}
                            className={`inline-flex size-5 shrink-0 cursor-pointer items-center justify-center rounded border align-middle leading-none ${isSelected
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-muted-foreground/40 bg-background hover:border-primary"
                              }`}
                          >
                            <Check
                              className={`pointer-events-none size-3.5 shrink-0 ${isSelected ? "opacity-100" : "opacity-0"
                                }`}
                            />
                          </button>
                        </TableCell>

                        <TableCell>
                          <div className="flex min-w-0 items-center gap-2.5">
                            <div
                              className={
                                item.isFolder
                                  ? "flex size-8 shrink-0 items-center justify-center rounded-lg border border-amber-200 bg-amber-50 text-amber-600 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-400"
                                  : `flex size-8 shrink-0 items-center justify-center rounded-lg border ${vis.iconBg}`
                              }
                            >
                              <IconComp className="size-4" />
                            </div>
                            <span
                              className={`truncate text-sm font-semibold ${item.isFolder
                                ? "text-foreground hover:text-primary hover:underline"
                                : "text-foreground"
                                }`}
                              title={item.name}
                            >
                              {item.name}
                            </span>
                          </div>
                        </TableCell>

                        <TableCell className="text-center">
                          {item.isFolder ? (
                            <Badge
                              variant="outline"
                              className="border-amber-200 bg-amber-50 text-[10px] font-bold text-amber-700 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-300"
                            >
                              CARPETA
                            </Badge>
                          ) : (
                            <Badge
                              variant="outline"
                              className={`text-[10px] font-bold ${vis.badgeClass}`}
                            >
                              {vis.category}
                            </Badge>
                          )}
                        </TableCell>

                        <TableCell className="text-center font-mono text-xs text-muted-foreground">
                          {item.isFolder ? "—" : formatBytes(item.size)}
                        </TableCell>

                        <TableCell className="text-center text-xs text-muted-foreground">
                          {formatDate(item.modifiedTime)}
                        </TableCell>

                        <TableCell
                          className="text-right"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="flex items-center justify-end gap-1">
                            {item.isFolder ? (
                              <Button
                                variant="ghost"
                                size="xs"
                                className="text-xs font-semibold text-primary"
                                onClick={() => enterFolder(item)}
                              >
                                <FolderOpen className="size-3.5" />
                                Abrir
                              </Button>
                            ) : (
                              <>
                                {(vis.category === "PDF" ||
                                  vis.category === "IMAGEN") && (
                                    <Button
                                      variant={
                                        previewItem?.id === item.id
                                          ? "default"
                                          : "ghost"
                                      }
                                      size="icon-xs"
                                      title={
                                        previewItem?.id === item.id
                                          ? "Cerrar vista previa"
                                          : "Abrir vista previa a la derecha"
                                      }
                                      onClick={() => togglePreviewItem(item)}
                                    >
                                      <Eye className="size-3.5" />
                                    </Button>
                                  )}
                                {item.webViewLink && (
                                  <Button
                                    variant="ghost"
                                    size="icon-xs"
                                    title="Abrir en Google Drive"
                                    render={
                                      <a
                                        href={item.webViewLink}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                      />
                                    }
                                  >
                                    <ExternalLink className="size-3.5" />
                                  </Button>
                                )}
                                <Button
                                  variant="ghost"
                                  size="icon-xs"
                                  title="Descargar archivo"
                                  onClick={() => triggerSingleDownload(item)}
                                >
                                  <Download className="size-3.5" />
                                </Button>
                              </>
                            )}
                            <Button
                              variant="ghost"
                              size="icon-xs"
                              onClick={() => openRenameDialog(item)}
                              title="Renombrar"
                            >
                              <Pencil className="size-3.5" />
                            </Button>
                            {isAdmin && (
                              <Button
                                variant="ghost"
                                size="icon-xs"
                                onClick={() => openDeleteDialog(item)}
                                title="Eliminar"
                                className="text-muted-foreground hover:text-destructive"
                              >
                                <Trash2 className="size-3.5" />
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </div>
          ) : (
            /* VISTA EN CARDS */
            <div className="flex flex-col gap-5 pb-4">
              {/* SECCIÓN 1: CARPETAS EN CARDS */}
              {folders.length > 0 && (
                <div className="flex flex-col gap-2.5">
                  <div className="flex items-center justify-between">
                    <h2 className="text-xs font-bold tracking-wider text-muted-foreground uppercase">
                      Carpetas ({folders.length})
                    </h2>
                  </div>

                  <div
                    className={`grid grid-cols-1 gap-3 ${previewItem
                      ? "sm:grid-cols-2"
                      : "sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4"
                      }`}
                  >
                    {folders.map((folder) => {
                      const count = countChildItems(folder.id)
                      const isSelected = selectedIds.includes(folder.id)
                      const isDropTarget = dragTargetFolder?.id === folder.id
                      return (
                        <Card
                          key={folder.id}
                          size="sm"
                          onDragOver={(e) => {
                            if (e.dataTransfer.types.includes("Files")) {
                              e.preventDefault()
                              setDragTargetFolder({
                                id: folder.id,
                                name: folder.name,
                              })
                            }
                          }}
                          onDragLeave={() => {
                            if (dragTargetFolder?.id === folder.id) {
                              setDragTargetFolder(null)
                            }
                          }}
                          className={`group cursor-pointer ${isDropTarget
                            ? "bg-blue-50/60 dark:bg-blue-950/30"
                            : isSelected
                              ? "bg-primary/5"
                              : ""
                            }`}
                          onClick={() => enterFolder(folder)}
                        >
                          <CardHeader className="pb-2">
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex min-w-0 items-center gap-2.5">
                                <div className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-amber-200 bg-amber-50 text-amber-600 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-400">
                                  <Folder className="size-5 fill-amber-500/20" />
                                </div>
                                <div className="min-w-0 flex-1">
                                  <CardTitle className="truncate text-sm font-bold group-hover:text-primary">
                                    {folder.name}
                                  </CardTitle>
                                  <CardDescription className="text-[11px]">
                                    {driveConnected
                                      ? `Modificado: ${formatDate(folder.modifiedTime)}`
                                      : `${count} ${count === 1 ? "elemento" : "elementos"} • ${formatDate(folder.modifiedTime)}`}
                                  </CardDescription>
                                </div>
                              </div>

                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  toggleSelectItem(folder.id)
                                }}
                                title={
                                  isSelected
                                    ? "Deseleccionar carpeta"
                                    : "Seleccionar carpeta"
                                }
                                className={`inline-flex size-5 shrink-0 cursor-pointer items-center justify-center rounded border align-middle leading-none ${isSelected
                                  ? "border-primary bg-primary text-primary-foreground"
                                  : "border-muted-foreground/40 bg-background hover:border-primary"
                                  }`}
                              >
                                <Check
                                  className={`pointer-events-none size-3.5 shrink-0 ${isSelected ? "opacity-100" : "opacity-0"
                                    }`}
                                />
                              </button>
                            </div>
                          </CardHeader>

                          <CardFooter
                            className="flex items-center justify-between py-2"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <Button
                              variant="ghost"
                              size="xs"
                              className="text-xs font-semibold text-primary"
                              onClick={() => enterFolder(folder)}
                            >
                              <FolderOpen className="size-3.5" />
                              Abrir carpeta
                            </Button>

                            <div className="flex items-center gap-1">
                              <Button
                                variant="ghost"
                                size="icon-xs"
                                onClick={() => openRenameDialog(folder)}
                                title="Renombrar carpeta"
                              >
                                <Pencil className="size-3.5" />
                              </Button>
                              {isAdmin && (
                                <Button
                                  variant="ghost"
                                  size="icon-xs"
                                  onClick={() => openDeleteDialog(folder)}
                                  title="Eliminar carpeta"
                                  className="text-muted-foreground hover:text-destructive"
                                >
                                  <Trash2 className="size-3.5" />
                                </Button>
                              )}
                            </div>
                          </CardFooter>
                        </Card>
                      )
                    })}
                  </div>
                </div>
              )}

              {/* SECCIÓN 2: ARCHIVOS EN CARDS */}
              {(files.length > 0 || currentFolderUploadingItems.length > 0) && (
                <div className="flex flex-col gap-2.5">
                  <div className="flex items-center justify-between">
                    <h2 className="text-xs font-bold tracking-wider text-muted-foreground uppercase">
                      Archivos en {currentFolder.name} ({files.length})
                    </h2>
                  </div>

                  <div
                    className={`grid grid-cols-1 gap-3 ${previewItem
                      ? "sm:grid-cols-2"
                      : "sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4"
                      }`}
                  >
                    {/* Cards en curso de subida estilo Google Drive */}
                    {currentFolderUploadingItems.map((upItem) => {
                      const vis = getFileVisuals(upItem.fileName, upItem.mimeType)
                      const IconComp = vis.icon
                      return (
                        <Card
                          key={upItem.id}
                          size="sm"
                          className="flex flex-col justify-between bg-blue-50/40 dark:bg-blue-950/20"
                        >
                          <CardHeader className="pb-2">
                            <div className="flex items-start justify-between gap-2">
                              <div
                                className={`flex size-10 shrink-0 items-center justify-center rounded-lg border opacity-75 ${vis.iconBg}`}
                              >
                                <IconComp className="size-5" />
                              </div>
                              <Badge
                                variant="outline"
                                className="border-blue-300 bg-blue-100/80 text-[10px] font-bold text-blue-700 dark:border-blue-800 dark:bg-blue-950 dark:text-blue-300"
                              >
                                <Loader2 className="mr-1 size-3 animate-spin" />
                                {upItem.status === "uploading"
                                  ? "SUBIENDO..."
                                  : "EN COLA"}
                              </Badge>
                            </div>

                            <div className="mt-2 min-w-0">
                              <CardTitle
                                className="line-clamp-2 text-sm font-bold leading-snug"
                                title={upItem.fileName}
                              >
                                {upItem.fileName}
                              </CardTitle>
                              <CardDescription className="mt-1 flex items-center gap-1.5 text-[11px]">
                                <span>{vis.label}</span>
                                <span>•</span>
                                <span className="font-mono font-medium">
                                  {formatBytes(upItem.fileSize)}
                                </span>
                              </CardDescription>
                            </div>
                          </CardHeader>

                          <CardContent className="py-1">
                            <div className="flex flex-col gap-1.5 rounded-md bg-blue-100/50 px-2.5 py-1.5 text-[11px] dark:bg-blue-900/30">
                              <div className="flex items-center justify-between text-blue-700 dark:text-blue-300">
                                <span className="font-medium">
                                  Subiendo a Google Drive...
                                </span>
                                <Loader2 className="size-3 animate-spin" />
                              </div>
                              <div className="h-1.5 w-full overflow-hidden rounded-full bg-blue-200 dark:bg-blue-950">
                                <div className="h-full w-2/3 animate-pulse rounded-full bg-blue-600 dark:bg-blue-400" />
                              </div>
                            </div>
                          </CardContent>
                        </Card>
                      )
                    })}

                    {files.map((file) => {
                      const vis = getFileVisuals(file.name, file.mimeType)
                      const IconComp = vis.icon
                      const isSelected = selectedIds.includes(file.id)
                      const isPreviewActive = previewItem?.id === file.id
                      return (
                        <Card
                          key={file.id}
                          size="sm"
                          className={`flex flex-col justify-between ${isPreviewActive || isSelected ? "bg-primary/5" : ""
                            }`}
                        >
                          <CardHeader className="pb-2">
                            <div className="flex items-start justify-between gap-2">
                              <div
                                className={`flex size-10 shrink-0 items-center justify-center rounded-lg border ${vis.iconBg}`}
                              >
                                <IconComp className="size-5" />
                              </div>
                              <div className="flex items-center gap-1.5">
                                <Badge
                                  variant="outline"
                                  className={`text-[10px] font-bold ${vis.badgeClass}`}
                                >
                                  {vis.category}
                                </Badge>
                                <button
                                  type="button"
                                  onClick={() => toggleSelectItem(file.id)}
                                  title={
                                    isSelected
                                      ? "Deseleccionar archivo"
                                      : "Seleccionar archivo"
                                  }
                                  className={`inline-flex size-5 shrink-0 cursor-pointer items-center justify-center rounded border align-middle leading-none ${isSelected
                                    ? "border-primary bg-primary text-primary-foreground"
                                    : "border-muted-foreground/40 bg-background hover:border-primary"
                                    }`}
                                >
                                  <Check
                                    className={`pointer-events-none size-3.5 shrink-0 ${isSelected ? "opacity-100" : "opacity-0"
                                      }`}
                                  />
                                </button>
                              </div>
                            </div>

                            <div className="mt-2 min-w-0">
                              <CardTitle
                                className="line-clamp-2 text-sm font-bold leading-snug"
                                title={file.name}
                              >
                                {file.name}
                              </CardTitle>
                              <CardDescription className="mt-1 flex items-center gap-1.5 text-[11px]">
                                <span>{vis.label}</span>
                                <span>•</span>
                                <span className="font-mono font-medium">
                                  {formatBytes(file.size)}
                                </span>
                              </CardDescription>
                            </div>
                          </CardHeader>

                          <CardContent className="py-1">
                            <div className="flex items-center justify-between rounded-md bg-muted/50 px-2.5 py-1 text-[11px] text-muted-foreground">
                              <span>Subido / Modificado</span>
                              <span className="font-medium text-foreground">
                                {formatDate(file.modifiedTime)}
                              </span>
                            </div>
                          </CardContent>

                          <CardFooter className="flex items-center justify-between gap-1 py-2">
                            <div className="flex items-center gap-1">
                              {(vis.category === "PDF" ||
                                vis.category === "IMAGEN") && (
                                  <Button
                                    variant={isPreviewActive ? "default" : "outline"}
                                    size="xs"
                                    title={
                                      isPreviewActive
                                        ? "Ocultar vista previa"
                                        : "Ver vista previa en el panel derecho"
                                    }
                                    onClick={() => togglePreviewItem(file)}
                                  >
                                    <Eye className="size-3" />
                                    {isPreviewActive ? "Ver" : "Ver"}
                                  </Button>
                                )}
                              {file.webViewLink && (
                                <Button
                                  variant="outline"
                                  size="xs"
                                  render={
                                    <a
                                      href={file.webViewLink}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                    />
                                  }
                                >
                                  <ExternalLink className="size-3" />
                                  Abrir
                                </Button>
                              )}
                              <Button
                                variant="ghost"
                                size="xs"
                                title="Descargar archivo"
                                onClick={() => triggerSingleDownload(file)}
                              >
                                <Download className="size-3" />
                              </Button>
                            </div>

                            <div className="flex items-center gap-1">
                              <Button
                                variant="ghost"
                                size="icon-xs"
                                onClick={() => openRenameDialog(file)}
                                title="Cambiar nombre del archivo"
                              >
                                <Pencil className="size-3.5" />
                              </Button>
                              {isAdmin && (
                                <Button
                                  variant="ghost"
                                  size="icon-xs"
                                  onClick={() => openDeleteDialog(file)}
                                  title="Eliminar archivo"
                                  className="text-muted-foreground hover:text-destructive"
                                >
                                  <Trash2 className="size-3.5" />
                                </Button>
                              )}
                            </div>
                          </CardFooter>
                        </Card>
                      )
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Columna Derecha: Panel de Vista Previa Dividido */}
        {previewItem && (
          <div className="flex h-[480px] w-full shrink-0 flex-col overflow-hidden rounded-xl border bg-card shadow-sm lg:h-full lg:w-[48%] xl:w-[50%]">
            {/* Cabecera del Panel Derecho */}
            {(() => {
              const vis = getFileVisuals(previewItem.name, previewItem.mimeType)
              const PreviewIcon = vis.icon
              const currentIdx = previewableFiles.findIndex(
                (f) => f.id === previewItem.id
              )
              const hasPrev = currentIdx > 0
              const hasNext =
                currentIdx >= 0 && currentIdx < previewableFiles.length - 1
              return (
                <div className="flex shrink-0 items-center justify-between gap-2 border-b bg-muted/30 px-3.5 py-2.5">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <div
                      className={`flex size-8 shrink-0 items-center justify-center rounded-lg border ${vis.iconBg}`}
                    >
                      <PreviewIcon className="size-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p
                          className="truncate text-xs font-bold text-foreground"
                          title={previewItem.name}
                        >
                          {previewItem.name}
                        </p>
                        <Badge
                          variant="outline"
                          className={`shrink-0 text-[10px] font-bold ${vis.badgeClass}`}
                        >
                          {vis.category}
                        </Badge>
                      </div>
                      <p className="text-[11px] text-muted-foreground">
                        {vis.label} • {formatBytes(previewItem.size)} •{" "}
                        {formatDate(previewItem.modifiedTime)}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    {previewableFiles.length > 1 && (
                      <div className="mr-1 flex items-center gap-0.5 rounded-md border bg-background px-1 py-0.5">
                        <Button
                          variant="ghost"
                          size="icon-xs"
                          disabled={!hasPrev}
                          title="Archivo anterior"
                          onClick={() => {
                            if (hasPrev) {
                              setPreviewItem(previewableFiles[currentIdx - 1])
                            }
                          }}
                        >
                          <ChevronLeft className="size-3.5" />
                        </Button>
                        <span className="px-1 font-mono text-[10px] text-muted-foreground">
                          {currentIdx + 1}/{previewableFiles.length}
                        </span>
                        <Button
                          variant="ghost"
                          size="icon-xs"
                          disabled={!hasNext}
                          title="Archivo siguiente"
                          onClick={() => {
                            if (hasNext) {
                              setPreviewItem(previewableFiles[currentIdx + 1])
                            }
                          }}
                        >
                          <ChevronRight className="size-3.5" />
                        </Button>
                      </div>
                    )}
                    {previewItem.webViewLink && (
                      <Button
                        variant="outline"
                        size="xs"
                        title="Abrir en Google Drive"
                        render={
                          <a
                            href={previewItem.webViewLink}
                            target="_blank"
                            rel="noopener noreferrer"
                          />
                        }
                      >
                        <ExternalLink className="size-3" />
                        Abrir
                      </Button>
                    )}
                    <Button
                      variant="outline"
                      size="icon-xs"
                      title="Descargar archivo"
                      onClick={() => triggerSingleDownload(previewItem)}
                    >
                      <Download className="size-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      title="Cerrar vista previa"
                      onClick={() => setPreviewItem(null)}
                      className="text-muted-foreground hover:text-foreground"
                    >
                      <X className="size-4" />
                    </Button>
                  </div>
                </div>
              )
            })()}

            {/* Cuerpo del Visor en el Panel Derecho */}
            <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-auto bg-muted/20 p-2">
              {getFileVisuals(previewItem.name, previewItem.mimeType)
                .category === "IMAGEN" ? (
                <div className="flex h-full w-full items-center justify-center overflow-auto p-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    key={previewItem.id}
                    src={getInlinePreviewHref(previewItem)}
                    alt={previewItem.name}
                    className="max-h-full max-w-full rounded-lg border bg-background object-contain shadow-xs"
                  />
                </div>
              ) : (
                <iframe
                  key={previewItem.id}
                  title={previewItem.name}
                  src={getInlinePreviewHref(previewItem)}
                  className="h-full w-full rounded-lg border bg-white"
                  allow="autoplay"
                />
              )}
            </div>
          </div>
        )}
      </div>

      {/* DIALOG 1: SUBIR UNO O VARIOS ARCHIVOS CON NOMBRE PERSONALIZADO */}
      <BaseDialog
        open={uploadDialogOpen}
        onOpenChange={setUploadDialogOpen}
        title="Subir Archivos a Recursos"
        description={`Se guardarán dentro de la carpeta "${currentFolder.name}".`}
        submitLabel={
          uploading
            ? "Subiendo..."
            : pendingFiles.length > 1
              ? `Subir ${pendingFiles.length} Archivos`
              : "Subir Archivo"
        }
        onSubmit={handleUploadFile}
      >
        <div className="grid gap-4">
          <div className="rounded-lg border bg-muted/40 px-3 py-2 text-xs">
            <span className="text-muted-foreground">Carpeta destino: </span>
            <span className="font-semibold text-foreground">
              {breadcrumbs.map((b) => b.name).join(" / ")}
            </span>
          </div>

          <div className="grid gap-1.5">
            <div className="flex flex-col gap-0.5">
              <Label htmlFor="recurso-file">
                Subir Archivos <span className="text-destructive">*</span>
              </Label>
              <span className="text-xs text-muted-foreground">
                Arrastra y suelta uno o varios archivos o explora tu equipo
              </span>
            </div>

            <input
              ref={fileInputRef}
              id="recurso-file"
              type="file"
              multiple
              required={pendingFiles.length === 0}
              className="sr-only"
              onChange={(e) => handleFilesAdded(e.target.files)}
            />

            <div
              onDragOver={(e) => {
                e.preventDefault()
                e.stopPropagation()
                setIsDraggingFile(true)
              }}
              onDragLeave={(e) => {
                e.preventDefault()
                e.stopPropagation()
                setIsDraggingFile(false)
              }}
              onDrop={(e) => {
                e.preventDefault()
                e.stopPropagation()
                setIsDraggingFile(false)
                handleFilesAdded(e.dataTransfer.files)
              }}
              onClick={() => fileInputRef.current?.click()}
              className={`flex cursor-pointer flex-col items-center justify-center gap-2.5 rounded-xl border-2 border-dashed px-6 py-6 text-center transition-colors ${isDraggingFile
                ? "border-primary bg-primary/5"
                : pendingFiles.length > 0
                  ? "border-emerald-300 bg-emerald-50/30 dark:border-emerald-800 dark:bg-emerald-950/20"
                  : "border-muted-foreground/25 bg-muted/15 hover:border-muted-foreground/40 hover:bg-muted/30"
                }`}
            >
              <div className="flex size-11 items-center justify-center rounded-xl bg-muted text-foreground shadow-2xs">
                <CloudUpload className="size-5" />
              </div>

              <div className="flex flex-col gap-0.5">
                <p className="text-sm font-semibold text-foreground">
                  {pendingFiles.length > 0
                    ? `${pendingFiles.length} ${pendingFiles.length === 1 ? "archivo seleccionado" : "archivos seleccionados"}`
                    : "Subir archivos"}
                </p>
                <p className="text-xs text-muted-foreground">
                  PDF, Excel, Word, PNG, JPG o ZIP (puedes elegir varios a la vez)
                </p>
              </div>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  fileInputRef.current?.click()
                }}
                className="mt-1 inline-flex items-center justify-center rounded-lg bg-zinc-900 px-4 py-1.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
              >
                {pendingFiles.length > 0 ? "Agregar Más Archivos" : "Explorar Archivos"}
              </button>
            </div>
          </div>

          {pendingFiles.length > 0 && (
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-foreground">
                  Archivos a subir ({pendingFiles.length}) — Puedes editar cada nombre:
                </span>
                {pendingFiles.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setPendingFiles([])}
                    className="cursor-pointer text-[11px] font-medium text-destructive hover:underline"
                  >
                    Quitar Todos
                  </button>
                )}
              </div>

              <div className="flex max-h-48 flex-col gap-2 overflow-y-auto pr-1">
                {pendingFiles.map((entry) => {
                  const finalName = getFinalFileName(entry.file, entry.customName)
                  const vis = getFileVisuals(entry.file.name, entry.file.type)
                  const IconComp = vis.icon
                  return (
                    <div
                      key={entry.id}
                      className="flex flex-col gap-1.5 rounded-lg border bg-card p-2.5 shadow-2xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2">
                          <div
                            className={`flex size-7 shrink-0 items-center justify-center rounded-md border ${vis.iconBg}`}
                          >
                            <IconComp className="size-3.5" />
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-foreground">
                              {finalName}
                            </p>
                            <p className="text-[10px] text-muted-foreground">
                              Original: {entry.file.name} • {formatBytes(entry.file.size)}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5">
                          {entry.status === "uploading" && (
                            <Badge variant="outline" className="text-[10px]">
                              <Loader2 className="mr-1 size-3 animate-spin" />
                              Subiendo...
                            </Badge>
                          )}
                          {entry.status === "done" && (
                            <Badge
                              variant="outline"
                              className="border-emerald-300 bg-emerald-50 text-[10px] text-emerald-700"
                            >
                              <Check className="mr-1 size-3" />
                              Subido
                            </Badge>
                          )}
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-xs"
                            onClick={() => removePendingFile(entry.id)}
                            title="Quitar archivo de la lista"
                            className="shrink-0 text-muted-foreground hover:text-destructive"
                          >
                            <Trash2 className="size-3.5" />
                          </Button>
                        </div>
                      </div>

                      <Input
                        value={entry.customName}
                        onChange={(e) =>
                          updatePendingFileName(entry.id, e.target.value)
                        }
                        placeholder="Nombre personalizado del archivo"
                        className="h-7 text-xs"
                        required
                      />
                    </div>
                  )
                })}
              </div>
            </div>
          )}
        </div>
      </BaseDialog>

      {/* DIALOG 2: CREAR NUEVA CARPETA (TAMBIÉN DENTRO DE SUBCARPETAS) */}
      <BaseDialog
        open={folderDialogOpen}
        onOpenChange={setFolderDialogOpen}
        title="Crear Nueva Carpeta"
        description={`Se creará dentro de "${currentFolder.name}".`}
        submitLabel="Crear Carpeta"
        onSubmit={handleCreateFolder}
      >
        <div className="grid gap-4">
          <div className="rounded-lg border bg-muted/40 px-3 py-2 text-xs">
            <span className="text-muted-foreground">Ubicación: </span>
            <span className="font-semibold text-foreground">
              {breadcrumbs.map((b) => b.name).join(" / ")}
            </span>
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="folder-name">
              Nombre de la carpeta <span className="text-destructive">*</span>
            </Label>
            <Input
              id="folder-name"
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              placeholder="Ej. Certificados SUTRAN 2026"
              required
              autoFocus
            />
          </div>
        </div>
      </BaseDialog>

      {/* DIALOG 3: RENOMBRAR ARCHIVO O CARPETA */}
      <BaseDialog
        open={renameDialogOpen}
        onOpenChange={setRenameDialogOpen}
        title={
          renamingItem?.isFolder ? "Renombrar Carpeta" : "Renombrar Archivo"
        }
        description="Actualiza el nombre que se muestra en la tarjeta y en Google Drive."
        submitLabel="Guardar Nombre"
        onSubmit={handleRenameItem}
      >
        <div className="grid gap-1.5">
          <Label htmlFor="rename-input">Nuevo nombre</Label>
          <Input
            id="rename-input"
            value={renameValue}
            onChange={(e) => setRenameValue(e.target.value)}
            required
            autoFocus
          />
        </div>
      </BaseDialog>

      {/* DIALOG 4: CONFIRMAR ELIMINACIÓN DE CARPETA O ARCHIVO */}
      <BaseDialog
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        title={
          deletingItem?.isFolder ? "Eliminar Carpeta" : "Eliminar Archivo"
        }
        description="¿Estás seguro de que deseas eliminar este elemento? Esta acción no se puede deshacer."
        submitLabel="Sí, Eliminar"
        submitVariant="destructive"
        onSubmit={handleConfirmDelete}
      >
        {deletingItem && (
          <div className="flex items-center gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-destructive/20 bg-destructive/10 text-destructive">
              {deletingItem.isFolder ? (
                <Folder className="size-5" />
              ) : (
                <File className="size-5" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold text-foreground">
                {deletingItem.name}
              </p>
              <p className="text-xs text-muted-foreground">
                {deletingItem.isFolder
                  ? "Carpeta y todo su contenido en Google Drive"
                  : `Archivo • ${formatBytes(deletingItem.size)}`}
              </p>
            </div>
          </div>
        )}
      </BaseDialog>

      {/* DIALOG 5: CONFIRMAR ELIMINACIÓN MÚLTIPLE */}
      <BaseDialog
        open={bulkDeleteDialogOpen}
        onOpenChange={setBulkDeleteDialogOpen}
        title={`Eliminar ${selectedIds.length} ${selectedIds.length === 1 ? "elemento" : "elementos"}`}
        description="¿Estás seguro de que deseas eliminar Todos los archivos y carpetas seleccionados? Esta acción no se puede deshacer."
        submitLabel={
          bulkDeleting
            ? "Eliminando..."
            : `Sí, Eliminar (${selectedIds.length})`
        }
        submitVariant="destructive"
        onSubmit={handleConfirmBulkDelete}
      >
        <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-xs">
          <p className="font-semibold text-destructive">
            Se eliminarán {selectedIds.length}{" "}
            {selectedIds.length === 1
              ? "recurso seleccionado"
              : "recursos seleccionados"}{" "}
            de Google Drive y de la base de datos.
          </p>
        </div>
      </BaseDialog>

      {/* PANEL FLOTANTE DE CARGA ESTILO GOOGLE DRIVE (ESQUINA INFERIOR DERECHA) */}
      {uploadTrayOpen && uploadQueue.length > 0 && (
        <div className="fixed right-5 bottom-5 z-50 flex w-80 flex-col overflow-hidden rounded-xl border bg-card shadow-2xl sm:w-96">
          {/* Cabecera del Panel Flotante */}
          <div className="flex items-center justify-between bg-zinc-900 px-3.5 py-2.5 text-white dark:bg-zinc-800">
            <div className="flex items-center gap-2 text-xs font-semibold">
              {activeUploadsCount > 0 ? (
                <>
                  <Loader2 className="size-4 shrink-0 animate-spin text-blue-400" />
                  <span>
                    Subiendo {activeUploadsCount}{" "}
                    {activeUploadsCount === 1 ? "elemento" : "elementos"}...
                  </span>
                </>
              ) : errorUploadsCount > 0 ? (
                <>
                  <AlertCircle className="size-4 shrink-0 text-amber-400" />
                  <span>
                    {doneUploadsCount}{" "}
                    {doneUploadsCount === 1 ? "completada" : "completadas"} •{" "}
                    {errorUploadsCount} con error
                  </span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="size-4 shrink-0 text-emerald-400" />
                  <span>
                    {doneUploadsCount}{" "}
                    {doneUploadsCount === 1
                      ? "carga completada"
                      : "cargas completadas"}
                  </span>
                </>
              )}
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setUploadTrayMinimized((prev) => !prev)}
                className="cursor-pointer rounded p-1 text-zinc-300 transition-colors hover:bg-zinc-700 hover:text-white"
                title={uploadTrayMinimized ? "Expandir" : "Minimizar"}
              >
                {uploadTrayMinimized ? (
                  <ChevronUp className="size-4" />
                ) : (
                  <ChevronDown className="size-4" />
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  setUploadTrayOpen(false)
                  if (activeUploadsCount === 0) {
                    setUploadQueue([])
                  }
                }}
                className="cursor-pointer rounded p-1 text-zinc-300 transition-colors hover:bg-zinc-700 hover:text-white"
                title="Cerrar panel de cargas"
              >
                <X className="size-4" />
              </button>
            </div>
          </div>

          {/* Lista de Archivos en Cola / Subidos */}
          {!uploadTrayMinimized && (
            <div className="flex max-h-64 flex-col divide-y overflow-y-auto bg-card">
              {uploadQueue.map((item) => {
                const vis = getFileVisuals(item.fileName, item.mimeType)
                const IconComp = vis.icon
                return (
                  <div
                    key={item.id}
                    className="flex flex-col gap-1.5 px-3.5 py-2.5 text-xs transition-colors hover:bg-muted/40"
                  >
                    <div className="flex items-center justify-between gap-2.5">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <div
                          className={`flex size-7 shrink-0 items-center justify-center rounded-md border ${vis.iconBg}`}
                        >
                          <IconComp className="size-3.5" />
                        </div>
                        <div className="min-w-0">
                          <p
                            className="truncate font-semibold text-foreground"
                            title={item.fileName}
                          >
                            {item.fileName}
                          </p>
                          <p className="truncate text-[10px] text-muted-foreground">
                            En {item.folderName} • {formatBytes(item.fileSize)}
                          </p>
                        </div>
                      </div>

                      <div className="shrink-0">
                        {item.status === "uploading" ? (
                          <div
                            className="flex items-center gap-1 text-[11px] font-medium text-blue-600 dark:text-blue-400"
                            title="Subiendo a Google Drive..."
                          >
                            <Loader2 className="size-4 animate-spin" />
                          </div>
                        ) : item.status === "pending" ? (
                          <span className="text-[10px] font-medium text-muted-foreground">
                            En cola...
                          </span>
                        ) : item.status === "done" ? (
                          <div
                            className="flex size-5 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 dark:bg-emerald-950/80 dark:text-emerald-400"
                            title="Subido correctamente"
                          >
                            <Check className="size-3.5" />
                          </div>
                        ) : (
                          <div
                            className="flex size-5 items-center justify-center rounded-full bg-rose-100 text-rose-600 dark:bg-rose-950/80 dark:text-rose-400"
                            title={item.errorMessage || "Error en la subida"}
                          >
                            <AlertCircle className="size-3.5" />
                          </div>
                        )}
                      </div>
                    </div>

                    {item.status === "uploading" && (
                      <div className="h-1 w-full overflow-hidden rounded-full bg-blue-100 dark:bg-blue-950">
                        <div className="h-full w-2/3 animate-pulse rounded-full bg-blue-600 dark:bg-blue-400" />
                      </div>
                    )}

                    {item.status === "error" && item.errorMessage && (
                      <p className="text-[10px] font-medium text-rose-600 dark:text-rose-400">
                        {item.errorMessage}
                      </p>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
