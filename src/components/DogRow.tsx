import type { CSSProperties } from "react"
import { DogSprite } from "@/components/DogSprite"
import { DOG_ASPECT } from "@/data/dogSprite"

const DOG_H = 40
const DOG_W = Math.round(DOG_H * DOG_ASPECT)

export function DogRow({ durationMs }: { durationMs: number }) {
  return (
    <li
      role="status"
      aria-label="Comprobando…"
      className="relative h-11 overflow-hidden rounded-xl border bg-background"
    >
      <div
        className="dog-run absolute bottom-0.5"
        style={
          {
            width: DOG_W,
            height: DOG_H,
            "--dog-w": `${DOG_W}px`,
            animationDuration: `${durationMs}ms`,
          } as CSSProperties
        }
      >
        <DogSprite width={`${DOG_W}px`} />
      </div>
    </li>
  )
}