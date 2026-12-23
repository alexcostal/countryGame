import { useState } from "react"
import CompleteScreen from "@/screens/CompleteScreen"
import GameScreen from "@/screens/GameScreen"
import Gallery from "@/screens/Gallery"
import HomeScreen from "@/screens/HomeScreen"
import MapScreen from "@/screens/MapScreen"
import SettingsScreen from "@/screens/SettingsScreen"
import ContinentLab from "@/screens/ContinentLab"

type Screen = "home" | "game" | "settings" | "map" | "final"

const params = new URLSearchParams(window.location.search)
const START: Screen =
  import.meta.env.DEV && params.has("final") ? "final" : "home"

export default function App() {
  const [screen, setScreen] = useState<Screen>(START)
  const goHome = () => setScreen("home")
  const goGlobe = () => setScreen("map")

  if (import.meta.env.DEV && params.has("galeria")) return <Gallery />

  if (import.meta.env.DEV && params.has("continentes")) {
    return <ContinentLab />
  }

  if (screen === "game") {
    return <GameScreen onHome={goHome} onGlobe={goGlobe} />
  }
  if (screen === "final") {
    return <CompleteScreen onGlobe={goGlobe} onHome={goHome} />
  }
  if (screen === "settings") return <SettingsScreen onBack={goHome} />
  if (screen === "map") return <MapScreen onBack={goHome} />
  return (
    <HomeScreen
      onPlay={() => setScreen("game")}
      onSettings={() => setScreen("settings")}
      onProgress={() => setScreen("map")}
    />
  )
}