"use client"

import { cn } from "cn"
import { type VariantProps } from "class-variance-authority"
import { Badge, badgeVariants } from "@/components/ui/badge"

export type BadgeVariant = VariantProps<typeof badgeVariants>["variant"]

export type BadgeOption = {
  value: string
  label?: string
  variant?: BadgeVariant
}

export interface StatusBadgeSelectProps {
  value: string
  options: BadgeOption[]
  onChange: (newValue: string) => void
  className?: string
}

export function StatusBadgeSelect({
  value,
  options,
  onChange,
  className,
}: StatusBadgeSelectProps) {
  const currentIndex = options.findIndex((opt) => opt.value === value)
  const currentOption = currentIndex >= 0 ? options[currentIndex] : options[0]
  const variant: BadgeVariant = currentOption?.variant ?? "outline"

  function handleCycle() {
    if (options.length === 0) return
    const nextIndex = (currentIndex + 1) % options.length
    onChange(options[nextIndex].value)
  }

  return (
    <Badge
      variant={variant}
      render={<button type="button" onClick={handleCycle} />}
      title="Clic para cambiar al siguiente estado"
      className={cn(
        "min-w-26 cursor-pointer justify-center text-center select-none active:scale-95",
        className
      )}
    >
      {currentOption?.label ?? value}
    </Badge>
  )
}
