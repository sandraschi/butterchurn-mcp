import { Link, useSearchParams } from "react-router-dom";
import Visualizer from "../components/Visualizer";
import type {
  AudioEngineOptions,
  AudioInputMode,
} from "../visualizers/audio/useAudioEngine";
import { loadLastEngine, loadLastScene } from "../visualizers/registry";
import ShaderCanvas from "../visualizers/shader/ShaderCanvas";
import { getShaderScene } from "../visualizers/shader/scenes";
import type { VisualizerEngineId } from "../visualizers/types";

function parseAudioOptions(searchParams: URLSearchParams): AudioEngineOptions {
  const mode = searchParams.get("audio");
  let input: AudioInputMode = "beat";
  if (
    mode === "desktop" ||
    mode === "url" ||
    mode === "mic" ||
    mode === "beat"
  ) {
    input = mode;
  } else if (searchParams.get("audioUrl")) {
    input = "url";
  }
  const audioUrl = searchParams.get("audioUrl") ?? "";
  const t = Number(searchParams.get("t"));
  const audioStartSec = Number.isFinite(t) && t >= 0 ? t : 0;
  return { input, audioUrl, audioStartSec };
}

function ShaderFullscreen({
  sceneId,
  audioOptions,
}: {
  sceneId: string;
  audioOptions: AudioEngineOptions;
}) {
  const scene = getShaderScene(sceneId);

  return (
    <div className="relative w-full h-full bg-black">
      <ShaderCanvas
        sceneId={sceneId}
        className="h-full w-full"
        audioOptions={audioOptions}
      />
      <div className="absolute top-4 left-4 pointer-events-none space-y-1.5">
        <div className="bg-black/60 backdrop-blur-sm rounded-lg px-3 py-1.5 text-sm font-mono text-white/90">
          <span className="text-cyan-400">◆</span> {scene.name}
        </div>
        <div className="bg-black/60 backdrop-blur-sm rounded-lg px-3 py-1.5 text-xs font-mono text-white/60">
          GLSL · {audioOptions.input === "url" ? "track" : audioOptions.input}
        </div>
        <Link
          to="/toolbox?engine=shader"
          className="pointer-events-auto inline-block bg-black/60 backdrop-blur-sm rounded-lg px-3 py-1.5 text-xs text-cyan-300 hover:text-cyan-200"
        >
          ← Toolbox
        </Link>
      </div>
    </div>
  );
}

export default function VisualizerPage() {
  const [searchParams] = useSearchParams();
  const engine =
    (searchParams.get("engine") as VisualizerEngineId) || loadLastEngine();
  const audioOptions = parseAudioOptions(searchParams);

  if (engine === "shader") {
    const sceneId =
      searchParams.get("scene") || loadLastScene("shader") || "liquid-chrome";
    return <ShaderFullscreen sceneId={sceneId} audioOptions={audioOptions} />;
  }

  return (
    <div className="h-full w-full bg-black">
      <Visualizer />
    </div>
  );
}
