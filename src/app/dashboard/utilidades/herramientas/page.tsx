import { GeofenceJsonToWlp } from "@/components/herramientas/geofence-json-to-wlp"
import { IbuttonTransformer } from "@/components/herramientas/ibutton-transformer"
import { ToolPlaceholder } from "@/components/herramientas/tool-placeholder"
import { WlpGenerator } from "@/components/herramientas/wlp-generator"

export default function HerramientasPage() {
  return (
    <div className="h-full min-h-0 overflow-y-auto">
      <div className="grid content-start items-stretch gap-4 lg:grid-cols-2">
        <IbuttonTransformer />
        <WlpGenerator />
        <GeofenceJsonToWlp />
        <ToolPlaceholder />
      </div>
    </div>
  )
}
