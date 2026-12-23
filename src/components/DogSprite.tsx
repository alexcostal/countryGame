import type { CSSProperties } from "react"
import { DOG_ASPECT, DOG_FRAMES } from "@/data/dogSprite"

const SRC = `${import.meta.env.BASE_URL}perro-strip.png`

/** La perra corriendo en el sitio. `width` es cualquier medida CSS. */
export function DogSprite({ width }: { width: string }) {
  return (
    <div
      aria-hidden="true"
      className="dog-sprite"
      style={
        {
          width,
          aspectRatio: DOG_ASPECT,
          backgroundImage: `url(${SRC})`,
          backgroundSize: `${DOG_FRAMES * 100}% 100%`,
          "--dog-w": width,
          "--dog-n": DOG_FRAMES,
        } as CSSProperties
      }
    />
  )
}
