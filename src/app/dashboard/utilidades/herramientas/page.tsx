import { IbuttonTransformer } from "@/components/herramientas/ibutton-transformer"
import { ToolPlaceholder } from "@/components/herramientas/tool-placeholder"
import { WlpGenerator } from "@/components/herramientas/wlp-generator"

export default function HerramientasPage() {
  return (
    <div className="h-full min-h-0 overflow-y-auto">
      <div className="grid content-start items-stretch gap-4 lg:grid-cols-2">
        <IbuttonTransformer />
        <WlpGenerator />
        <ToolPlaceholder />
        <ToolPlaceholder />
      </div>
    </div>
  )
}
