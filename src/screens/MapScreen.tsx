import { useMemo, useRef, useState } from "react"
import { ArrowLeft, Minus, Plus } from "lucide-react"
import { COUNTRIES } from "@/data/countries"
import { CountrySheet } from "@/components/CountrySheet"
import { SpinningGlobe } from "@/components/SpinningGlobe"
import type { GlobeHandle } from "@/components/SpinningGlobe"
import { completedCodes, loadRecords } from "@/game/storage"
import { useGeometries } from "@/game/useGeometries"
import { TripsPanel } from "@/components/TripsPanel"

const BY_CODE = new Map(COUNTRIES.map((c) => [c.code, c]))

type Mode = "globe" | "trips"

const globeBtn =
  "flex h-11 w-11 items-center justify-center rounded-xl bg-white/10 text-white active:bg-white/20"

function tab(active: boolean) {
  return `h-10 flex-1 rounded-full text-sm font-medium ${active ? "bg-white text-[#0e2250]" : "text-white/80 active:bg-white/10"
    }`
}

export default function MapScreen({ onBack }: { onBack: () => void }) {
  const geometries = useGeometries()
  const [records] = useState(loadRecords)
  const completed = useMemo(() => completedCodes(records), [records])
  const [selected, setSelected] = useState<string | null>(null)
  const [mode, setMode] = useState<Mode>("globe")

  const globe = useRef<GlobeHandle>(null)
  const failed = geometries !== null && Object.keys(geometries).length === 0
  const ready = geometries !== null && !failed

  function switchMode(next: Mode) {
    setSelected(null)
    setMode(next)
  }

  const country = selected ? BY_CODE.get(selected) : undefined

  return (
    <main className="flex h-dvh flex-col gap-3 bg-[#0e2250] px-4 pt-[calc(env(safe-area-inset-top)_+_1rem)] pb-[calc(env(safe-area-inset-bottom)_+_1rem)] text-white">
      <header className="flex items-center gap-3">
        <button
          type="button"
          onClick={onBack}
          aria-label="Volver"
          className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10 active:bg-white/20"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div className="flex-1">
          <h1 className="text-xl font-semibold">Mapamundi</h1>
          <p className="text-sm text-sky-200/70">
            {completed.length} de {COUNTRIES.length} países
          </p>
        </div>
      </header>

      <div className="flex gap-1 rounded-full border border-white/15 p-1">
        <button
          type="button"
          onClick={() => switchMode("globe")}
          className={tab(mode === "globe")}
        >
          Globo
        </button>
        <button
          type="button"
          onClick={() => switchMode("trips")}
          className={tab(mode === "trips")}
        >
          Viajes
        </button>
      </div>

      {geometries === null && (
        <p className="p-4 text-sm text-sky-200/80">Cargando mapa…</p>
      )}
      {failed && (
        <p className="p-4 text-sm text-sky-200/80">No se pudo cargar el mapa.</p>
      )}

      {ready && mode === "globe" && (
        <div className="relative flex min-h-0 flex-1 flex-col items-center justify-center gap-3">
          <div className="aspect-square w-[min(92vw,420px)]">
            <SpinningGlobe
              geometries={geometries}
              completed={completed}
              interactive
              handle={globe}
              selected={selected}
              onSelect={(code) => setSelected(code && BY_CODE.has(code) ? code : null)}
              className="block aspect-square w-full"
            />
          </div>
          <div className="absolute right-0 top-0 flex flex-col gap-2">
            <button
              type="button"
              aria-label="Acercar"
              className={globeBtn}
              onClick={() => globe.current?.zoomBy(1.8)}
            >
              <Plus className="h-5 w-5" />
            </button>
            <button
              type="button"
              aria-label="Alejar"
              className={globeBtn}
              onClick={() => globe.current?.zoomBy(1 / 1.8)}
            >
              <Minus className="h-5 w-5" />
            </button>
          </div>
          {!country && (
            <p className="text-center text-xs text-white/50">
              Arrastra para girar · pellizca para ampliar · toca un país
            </p>
          )}
          {country && selected && (
            <CountrySheet
              country={country}
              record={records[selected]}
              onClose={() => setSelected(null)}
            />
          )}
        </div>
      )}

      {ready && mode === "trips" && (
        <div className="min-h-0 flex-1 overflow-y-auto">
          <TripsPanel geometries={geometries} />
        </div>
      )}
    </main>
  )
}