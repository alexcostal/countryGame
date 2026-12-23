import { COUNTRIES } from "@/data/countries"
import { Confetti } from "@/components/Confetti"
import { DogSprite } from "@/components/DogSprite"
import { SpinningGlobe } from "@/components/SpinningGlobe"
import { useGeometries } from "@/game/useGeometries"

interface Props {
  onGlobe: () => void
  onHome: () => void
}

const ALL = COUNTRIES.map((c) => c.code)
const GLOBE = "min(84vw, 360px, 38dvh)"
const DOG = `calc(${GLOBE} * 0.46)`
// Negativo: el suelo va hacia la izquierda y la perra avanza a la derecha.
const GLOBE_SPEED = -16

const primary =
  "flex h-14 w-full items-center justify-center rounded-full bg-neutral-900 px-7 text-base font-medium text-white transition-transform active:scale-[0.98]"
const secondary =
  "flex h-12 w-full items-center justify-center rounded-full border border-neutral-300 bg-white/70 text-sm font-medium text-neutral-800 active:bg-neutral-100"

export default function CompleteScreen({ onGlobe, onHome }: Props) {
  const geometries = useGeometries()
  const ready = geometries !== null && Object.keys(geometries).length > 0

  return (
    <main
      className="relative flex min-h-dvh flex-col items-center gap-5 overflow-x-hidden bg-[#fafaf8] px-5 pt-[calc(env(safe-area-inset-top)_+_1.5rem)] pb-[calc(env(safe-area-inset-bottom)_+_1.5rem)] text-neutral-900 select-none"
      style={{
        backgroundImage:
          "linear-gradient(rgba(0,0,0,0.045) 1px, transparent 1px), linear-gradient(90deg, rgba(0,0,0,0.045) 1px, transparent 1px)",
        backgroundSize: "36px 36px",
      }}
    >
      <Confetti count={70} />

      <div className="text-center">
        <h1 className="text-[min(2.25rem,9vw)] leading-tight font-semibold tracking-[-0.03em]">
          ¡Mundo <span className="text-[#009999]">completado</span>!
        </h1>
        <p className="mt-2 text-sm text-neutral-500">
          Has acertado los {COUNTRIES.length} países y sus capitales.
        </p>
      </div>

      <div className="flex w-full flex-1 items-center justify-center">
        {geometries !== null && (
          <div className="reveal-in flex flex-col items-center">
            {/* El margen baja las patas hasta el borde del globo. */}
            <div className="relative z-10 -mb-4">
              <DogSprite width={DOG} />
            </div>
            <div className="aspect-square" style={{ width: GLOBE }}>
              {ready && (
                <SpinningGlobe
                  geometries={geometries}
                  completed={ALL}
                  speed={GLOBE_SPEED}
                  className="block aspect-square w-full"
                />
              )}
            </div>
          </div>
        )}
      </div>

      <div className="flex w-full max-w-md flex-col gap-3">
        <button type="button" onClick={onGlobe} className={primary}>
          Ver globo
        </button>
        <button type="button" onClick={onHome} className={secondary}>
          Inicio
        </button>
      </div>
    </main>
  )
}
