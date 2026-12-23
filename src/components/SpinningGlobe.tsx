import { useEffect, useImperativeHandle, useMemo, useRef } from "react"
import type { Ref } from "react"
import {
  geoArea,
  geoCentroid,
  geoContains,
  geoDistance,
  geoOrthographic,
  geoPath,
} from "d3-geo"
import type { MultiPolygon as GeoMultiPolygon } from "geojson"
import type { Geometry } from "@/game/shapes"

const DONE = "#009999"
const EMPTY = "#ffffff"
const HILITE = "#f59e0b"
// Detalle de las costas en grados: normal, ampliado y muy ampliado.
const STEPS = [0.35, 0.1, 0.03]
const MAX_ZOOM = 12
const ZOOMED = 1.05 // a partir de aquí el globo deja de girar solo
const SKIP = new Set(["AQ"])
const SPEED = 9
const TILT = -18
const START = 15
const FRAME_MS = 32
const MAX_TILT = 70
const MAX_TILT_ZOOMED = 85
const FRICTION = 2.5
const MAX_VEL = 400
const TAP_PX = 8
const TAP_MS = 500
const SMALL_SR = 0.0006
const NEAR_RAD = 0.06

type Pos = number[]
type Poly = Pos[][]

interface Part {
  source: Poly
  levels: (Poly | undefined)[]
  center: [number, number]
  radius: number
}

interface Shape {
  code: string
  object: GeoMultiPolygon
  parts: Part[]
  centroid: [number, number]
  small: boolean
}

export interface GlobeHandle {
  zoomBy: (factor: number) => void
}

function thin(ring: Pos[], step: number): Pos[] {
  if (ring.length < 60) return ring
  const out = [ring[0]]
  let last = ring[0]
  for (let i = 1; i < ring.length - 1; i++) {
    const p = ring[i]
    if (Math.hypot(p[0] - last[0], p[1] - last[1]) >= step) {
      out.push(p)
      last = p
    }
  }
  out.push(ring[ring.length - 1])
  return out.length >= 4 ? out : ring
}

function fixPolygon(poly: Poly, step: number): Poly {
  const thinned = poly.map((ring) => thin(ring, step))
  const area = geoArea({ type: "Polygon", coordinates: thinned })
  return area > 2 * Math.PI ? thinned.map((ring) => [...ring].reverse()) : thinned
}

function makePart(source: Poly): Part {
  const coarse = fixPolygon(source, STEPS[0])
  const center = geoCentroid({ type: "Polygon", coordinates: coarse })
  let radius = 0
  for (const p of coarse[0]) {
    radius = Math.max(radius, geoDistance(center, [p[0], p[1]]))
  }
  return { source, levels: [coarse], center, radius }
}

// Las costas detalladas se calculan la primera vez que hacen falta.
function detail(part: Part, level: number): Poly {
  return (part.levels[level] ??= fixPolygon(part.source, STEPS[level]))
}

const levelFor = (zoom: number) => (zoom < 1.7 ? 0 : zoom < 4.5 ? 1 : 2)

function prepare(geometries: Record<string, Geometry>): Shape[] {
  const out: Shape[] = []
  for (const [code, g] of Object.entries(geometries)) {
    if (SKIP.has(code)) continue
    const polys = g.type === "Polygon" ? [g.coordinates] : g.coordinates
    const parts = polys.map(makePart)
    const object: GeoMultiPolygon = {
      type: "MultiPolygon",
      coordinates: parts.map((p) => detail(p, 0)),
    }
    out.push({
      code,
      object,
      parts,
      centroid: geoCentroid(object),
      small: geoArea(object) < SMALL_SR,
    })
  }
  return out
}

const clamp = (v: number, min: number, max: number) =>
  Math.min(max, Math.max(min, v))

interface Props {
  geometries: Record<string, Geometry>
  completed: string[]
  className?: string
  interactive?: boolean
  /** Grados por segundo; en negativo gira hacia la izquierda. */
  speed?: number
  selected?: string | null
  onSelect?: (code: string | null) => void
  /** Permite ampliar desde fuera, por ejemplo con botones. */
  handle?: Ref<GlobeHandle>
}

export function SpinningGlobe({
  geometries,
  completed,
  className,
  interactive = false,
  speed = SPEED,
  selected = null,
  onSelect,
  handle,
}: Props) {
  const ref = useRef<HTMLCanvasElement>(null)
  const rot = useRef({ lon: START, lat: TILT, vel: 0 })
  const zoom = useRef({ now: 1, target: 1 })
  const zoomByRef = useRef<((factor: number) => void) | null>(null)
  const selectedRef = useRef<string | null>(null)
  const onSelectRef = useRef(onSelect)
  const drawRef = useRef<(() => void) | null>(null)
  const shapes = useMemo(() => prepare(geometries), [geometries])
  const done = useMemo(() => new Set(completed), [completed])

  useImperativeHandle(
    handle,
    () => ({ zoomBy: (factor) => zoomByRef.current?.(factor) }),
    [],
  )

  useEffect(() => {
    onSelectRef.current = onSelect
  }, [onSelect])

  useEffect(() => {
    selectedRef.current = selected
    drawRef.current?.()
  }, [selected])

  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext("2d")
    if (!canvas || !ctx) return

    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const size = canvas.clientWidth || 300
    canvas.width = size * dpr
    canvas.height = size * dpr
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

    const radius = size / 2 - 6
    const projection = geoOrthographic()
      .translate([size / 2, size / 2])
      .scale(radius)
      .clipAngle(90)
      .precision(1)
    const path = geoPath(projection, ctx)

    const ocean = ctx.createRadialGradient(
      size * 0.35,
      size * 0.3,
      0,
      size * 0.5,
      size * 0.5,
      radius * 1.1,
    )
    ocean.addColorStop(0, "#6fd6ff")
    ocean.addColorStop(0.55, "#1f93e6")
    ocean.addColorStop(1, "#0b5aa8")

    const shade = ctx.createRadialGradient(
      size * 0.38,
      size * 0.32,
      0,
      size * 0.5,
      size * 0.5,
      radius * 1.05,
    )
    shade.addColorStop(0, "rgba(255,255,255,0.28)")
    shade.addColorStop(0.45, "rgba(255,255,255,0)")
    shade.addColorStop(1, "rgba(3,20,71,0.5)")

    // Ángulo que se ve desde el centro del globo hasta el borde.
    const viewAngle = (z: number) => Math.asin(Math.min(1, 1 / z))

    function place() {
      const z = zoom.current.now
      projection
        .rotate([rot.current.lon, rot.current.lat, 0])
        .scale(radius * z)
        .clipAngle(z > 1 ? Math.min(90, (viewAngle(z) * 180) / Math.PI + 1) : 90)
    }

    function visibleParts(s: Shape): Poly[] {
      const z = zoom.current.now
      const center: [number, number] = [-rot.current.lon, -rot.current.lat]
      const reach = viewAngle(z) + 0.03
      const level = levelFor(z)
      return s.parts
        .filter((p) => geoDistance(center, p.center) < reach + p.radius)
        .map((p) => detail(p, level))
    }

    function shapeOf(s: Shape): GeoMultiPolygon {
      if (levelFor(zoom.current.now) === 0) return s.object
      return { type: "MultiPolygon", coordinates: visibleParts(s) }
    }

    function disc() {
      if (!ctx) return
      ctx.beginPath()
      ctx.arc(size / 2, size / 2, radius, 0, 2 * Math.PI)
    }

    function draw() {
      if (!ctx) return
      const z = zoom.current.now
      place()
      ctx.clearRect(0, 0, size, size)

      ctx.save()
      disc()
      if (z > 1) ctx.clip()
      ctx.fillStyle = ocean
      ctx.fill()

      ctx.lineWidth = 0.5
      ctx.lineJoin = "round"
      ctx.strokeStyle = "rgba(0,0,0,0.55)"
      for (const s of shapes) {
        const object = shapeOf(s)
        if (object.coordinates.length === 0) continue
        ctx.beginPath()
        path(object)
        ctx.fillStyle = done.has(s.code) ? DONE : EMPTY
        ctx.fill()
        ctx.stroke()
      }

      const chosen = selectedRef.current
      if (chosen) {
        const s = shapes.find((x) => x.code === chosen)
        if (s) {
          ctx.beginPath()
          path(shapeOf(s))
          ctx.lineWidth = 3
          ctx.lineJoin = "round"
          ctx.strokeStyle = HILITE
          ctx.stroke()
        }
      }
      ctx.restore()

      // De cerca la sombra se suaviza para que se lean bien los países.
      disc()
      ctx.globalAlpha = Math.max(0.3, 1 / z)
      ctx.fillStyle = shade
      ctx.fill()
      ctx.globalAlpha = 1
      ctx.lineWidth = 1.5
      ctx.strokeStyle = "rgba(255,255,255,0.55)"
      ctx.stroke()
    }

    drawRef.current = draw

    function toCanvas(clientX: number, clientY: number): [number, number] {
      if (!canvas) return [-1, -1]
      const rect = canvas.getBoundingClientRect()
      if (rect.width === 0 || rect.height === 0) return [-1, -1]
      return [
        ((clientX - rect.left) / rect.width) * size,
        ((clientY - rect.top) / rect.height) * size,
      ]
    }

    // Punto de la Tierra que hay bajo un punto del globo.
    function toEarth([x, y]: [number, number]): [number, number] | null {
      if (Math.hypot(x - size / 2, y - size / 2) > radius) return null
      place()
      const ll = projection.invert?.([x, y])
      return ll && Number.isFinite(ll[0]) && Number.isFinite(ll[1]) ? ll : null
    }

    function turn(dx: number, dy: number) {
      const z = zoom.current.now
      const r = rot.current
      const k = 180 / (Math.PI * radius * z)
      const zoomed = z > ZOOMED
      // Cerca de los polos hay que girar más para seguir al dedo.
      const lonK = zoomed ? k / Math.max(0.15, Math.cos((r.lat * Math.PI) / 180)) : k
      const max = zoomed ? MAX_TILT_ZOOMED : MAX_TILT
      r.lon += dx * lonK
      r.lat = clamp(r.lat - dy * k, -max, max)
      return dx * lonK
    }

    // Amplía dejando `earth` bajo el punto `at`.
    function zoomTo(z: number, at?: [number, number], earth?: [number, number] | null) {
      zoom.current.now = clamp(z, 1, MAX_ZOOM)
      zoom.current.target = zoom.current.now
      if (!at || !earth || zoom.current.now <= ZOOMED) return
      for (let i = 0; i < 3; i++) {
        place()
        const p = projection(earth)
        if (!p) return
        turn(at[0] - p[0], at[1] - p[1])
      }
    }

    function pick(clientX: number, clientY: number) {
      const ll = toEarth(toCanvas(clientX, clientY))
      if (!ll) {
        onSelectRef.current?.(null)
        return
      }

      let code: string | null = null
      for (const s of shapes) {
        if (geoContains(shapeOf(s), ll)) {
          code = s.code
          break
        }
      }
      if (!code) {
        let best = NEAR_RAD / zoom.current.now
        for (const s of shapes) {
          if (!s.small) continue
          const d = geoDistance(ll, s.centroid)
          if (d < best) {
            best = d
            code = s.code
          }
        }
      }
      onSelectRef.current?.(code)
    }

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches

    let dragging = false
    let pid = -1
    let lastX = 0
    let lastY = 0
    let lastT = 0
    let startX = 0
    let startY = 0
    let startT = 0
    let travel = 0
    const fingers = new Map<number, [number, number]>()
    let pinch: { dist: number; zoom: number; earth: [number, number] | null } | null =
      null

    const pinchNow = () => {
      const [a, b] = [...fingers.values()]
      return {
        dist: Math.max(1, Math.hypot(a[0] - b[0], a[1] - b[1])),
        mid: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] as [number, number],
      }
    }

    const down = (e: PointerEvent) => {
      fingers.set(e.pointerId, toCanvas(e.clientX, e.clientY))
      if (fingers.size === 2) {
        const { dist, mid } = pinchNow()
        pinch = { dist, zoom: zoom.current.now, earth: toEarth(mid) }
        rot.current.vel = 0
        canvas.setPointerCapture(e.pointerId)
        return
      }
      if (dragging) return
      dragging = true
      pid = e.pointerId
      lastX = e.clientX
      lastY = e.clientY
      lastT = performance.now()
      startX = e.clientX
      startY = e.clientY
      startT = lastT
      travel = 0
      rot.current.vel = 0
      canvas.setPointerCapture(e.pointerId)
    }

    const move = (e: PointerEvent) => {
      if (fingers.has(e.pointerId)) {
        fingers.set(e.pointerId, toCanvas(e.clientX, e.clientY))
      }
      if (pinch) {
        const { dist, mid } = pinchNow()
        zoomTo((pinch.zoom * dist) / pinch.dist, mid, pinch.earth)
        if (reduced) draw()
        return
      }
      if (!dragging || e.pointerId !== pid) return
      const now = performance.now()
      const dx = e.clientX - lastX
      const dy = e.clientY - lastY
      const dt = Math.max(1, now - lastT) / 1000
      const r = rot.current
      travel = Math.max(travel, Math.hypot(e.clientX - startX, e.clientY - startY))
      const turned = turn(dx, dy)
      r.vel = clamp(0.6 * r.vel + 0.4 * (turned / dt), -MAX_VEL, MAX_VEL)
      lastX = e.clientX
      lastY = e.clientY
      lastT = now
      if (reduced) draw()
    }

    // Al soltar un dedo del pellizco, el otro sigue arrastrando.
    const release = (e: PointerEvent) => {
      fingers.delete(e.pointerId)
      if (!pinch) return false
      if (fingers.size >= 2) return true
      pinch = null
      const [rest] = fingers.keys()
      dragging = rest !== undefined
      pid = rest ?? -1
      travel = Infinity
      rot.current.vel = 0
      const at = fingers.get(pid)
      if (at) {
        const rect = canvas.getBoundingClientRect()
        lastX = rect.left + (at[0] / size) * rect.width
        lastY = rect.top + (at[1] / size) * rect.height
        lastT = performance.now()
      }
      return true
    }

    const up = (e: PointerEvent) => {
      if (release(e)) return
      if (!dragging || e.pointerId !== pid) return
      dragging = false
      pid = -1
      const now = performance.now()
      if (travel < TAP_PX && now - startT < TAP_MS) {
        rot.current.vel = 0
        pick(e.clientX, e.clientY)
      } else if (reduced || now - lastT > 100) {
        rot.current.vel = 0
      }
    }

    const cancel = (e: PointerEvent) => {
      if (release(e)) return
      if (!dragging || e.pointerId !== pid) return
      dragging = false
      pid = -1
      rot.current.vel = 0
    }

    const wheel = (e: WheelEvent) => {
      e.preventDefault()
      const at = toCanvas(e.clientX, e.clientY)
      const lines = e.deltaMode === 1 ? 16 : 1
      const factor = Math.exp(-e.deltaY * lines * 0.0025)
      rot.current.vel = 0
      zoomTo(zoom.current.now * factor, at, toEarth(at))
      if (reduced) draw()
    }

    zoomByRef.current = (factor) => {
      rot.current.vel = 0
      const next = clamp(zoom.current.target * factor, 1, MAX_ZOOM)
      if (reduced) {
        zoomTo(next)
        draw()
      } else {
        zoom.current.target = next
      }
    }

    if (interactive) {
      canvas.addEventListener("wheel", wheel, { passive: false })
      canvas.addEventListener("pointerdown", down)
      canvas.addEventListener("pointermove", move)
      canvas.addEventListener("pointerup", up)
      canvas.addEventListener("pointercancel", cancel)
    }

    const cleanup = () => {
      canvas.removeEventListener("wheel", wheel)
      zoomByRef.current = null
      canvas.removeEventListener("pointerdown", down)
      canvas.removeEventListener("pointermove", move)
      canvas.removeEventListener("pointerup", up)
      canvas.removeEventListener("pointercancel", cancel)
      drawRef.current = null
    }

    if (reduced) {
      draw()
      return cleanup
    }

    let frame = 0
    let lastTime = 0
    let lastDraw = 0
    let drawn = ""
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick)
      const dt = lastTime ? Math.min(0.1, (now - lastTime) / 1000) : 0
      lastTime = now
      const zm = zoom.current
      if (zm.now !== zm.target) {
        zm.now += (zm.target - zm.now) * Math.min(1, dt * 12)
        if (Math.abs(zm.target - zm.now) < 0.002 * zm.target) zm.now = zm.target
      }
      const zoomed = zm.now > ZOOMED
      if (!dragging) {
        const r = rot.current
        const base = selectedRef.current || zoomed ? 0 : speed
        r.lon = (r.lon + (base + r.vel) * dt) % 360
        r.vel *= Math.exp(-FRICTION * dt)
        if (Math.abs(r.vel) < 0.01) r.vel = 0
        if (!zoomed) r.lat += (TILT - r.lat) * Math.min(1, dt * 1.2)
      }
      if (!dragging && now - lastDraw < FRAME_MS) return
      // Ampliado y quieto no hace falta volver a dibujar.
      const view = `${rot.current.lon},${rot.current.lat},${zm.now}`
      if (view === drawn) return
      drawn = view
      lastDraw = now
      draw()
    }
    frame = requestAnimationFrame(tick)

    return () => {
      cancelAnimationFrame(frame)
      cleanup()
    }
  }, [shapes, done, interactive, speed])

  return (
    <canvas
      ref={ref}
      className={className}
      style={interactive ? { touchAction: "none", cursor: "grab" } : undefined}
      role="img"
      aria-label="Globo terráqueo con los países que has completado en verde"
    />
  )
}