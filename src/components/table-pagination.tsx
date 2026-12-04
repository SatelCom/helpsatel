"use client"

import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

export interface TablePaginationProps {
  currentPage: number
  totalItems: number
  pageSize: number
  onPageChange: (page: number) => void
  onPageSizeChange?: (pageSize: number) => void
  pageSizeOptions?: number[]
}

export function TablePagination({
  currentPage,
  totalItems,
  pageSize,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = [10, 20],
}: TablePaginationProps) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize))
  const safePage = Math.min(Math.max(1, currentPage), totalPages)
  const startItem = totalItems === 0 ? 0 : (safePage - 1) * pageSize + 1
  const endItem = Math.min(safePage * pageSize, totalItems)

  const pages = Array.from({ length: totalPages }, (_, i) => i + 1)

  return (
    <div className="mt-2 flex shrink-0 flex-col items-center justify-between gap-2 border-t pt-2.5 sm:flex-row">
      <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
        <span>
          Mostrando <strong className="text-foreground">{startItem}</strong> a{" "}
          <strong className="text-foreground">{endItem}</strong> de{" "}
          <strong className="text-foreground">{totalItems}</strong> registros
        </span>
        {onPageSizeChange && (
          <div className="flex items-center gap-1.5">
            <span>Filas:</span>
            <Select
              value={String(pageSize)}
              onValueChange={(val) => {
                if (val) {
                  onPageSizeChange(Number(val))
                  onPageChange(1)
                }
              }}
            >
              <SelectTrigger size="sm" className="w-16">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectLabel>Filas</SelectLabel>
                  {pageSizeOptions.map((opt) => (
                    <SelectItem key={opt} value={String(opt)}>
                      {opt}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>
        )}
      </div>

      <Pagination className="mx-0 w-auto justify-end">
        <PaginationContent>
          <PaginationItem>
            <PaginationPrevious
              href="#"
              text="Anterior"
              aria-disabled={safePage <= 1}
              className={
                safePage <= 1 ? "pointer-events-none opacity-50" : undefined
              }
              onClick={(e) => {
                e.preventDefault()
                if (safePage > 1) onPageChange(safePage - 1)
              }}
            />
          </PaginationItem>

          {pages.map((p) => (
            <PaginationItem key={p}>
              <PaginationLink
                href="#"
                isActive={p === safePage}
                onClick={(e) => {
                  e.preventDefault()
                  onPageChange(p)
                }}
              >
                {p}
              </PaginationLink>
            </PaginationItem>
          ))}

          <PaginationItem>
            <PaginationNext
              href="#"
              text="Siguiente"
              aria-disabled={safePage >= totalPages}
              className={
                safePage >= totalPages
                  ? "pointer-events-none opacity-50"
                  : undefined
              }
              onClick={(e) => {
                e.preventDefault()
                if (safePage < totalPages) onPageChange(safePage + 1)
              }}
            />
          </PaginationItem>
        </PaginationContent>
      </Pagination>
    </div>
  )
}
