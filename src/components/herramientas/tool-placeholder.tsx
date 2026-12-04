import { Badge } from "@/components/ui/badge"
import { Clock, Wrench } from "lucide-react"

interface ToolPlaceholderProps {
  titulo?: string
  descripcion?: string
}

export function ToolPlaceholder({
  titulo = "Próxima Herramienta",
  descripcion = "Espacio reservado para futura utilidad.",
}: ToolPlaceholderProps) {
  return (
    <div className="flex min-h-[240px] flex-col items-center justify-center gap-2.5 rounded-xl border border-dashed bg-muted/15 p-6 text-center">
      <div className="flex size-9 items-center justify-center rounded-lg border bg-background text-muted-foreground shadow-2xs">
        <Wrench className="size-4" />
      </div>
      <div className="space-y-0.5">
        <p className="text-sm font-semibold text-foreground/80">{titulo}</p>
        <p className="text-xs text-muted-foreground">{descripcion}</p>
      </div>
      <Badge
        variant="secondary"
        className="mt-1 gap-1 text-[11px] text-muted-foreground"
      >
        <Clock className="size-3" />
        En proceso
      </Badge>
    </div>
  )
}
