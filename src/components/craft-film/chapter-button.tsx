import { useEffect, useRef, useState } from "react";
import type { Rive } from "@rive-app/canvas";

interface ChapterButtonProps {
  label: string;
  onNext: () => void;
  reducedMotion: boolean;
}

export function ChapterButton({
  label,
  onNext,
  reducedMotion,
}: ChapterButtonProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const runtime = useRef<Rive | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    let disposed = false;
    let instance: Rive | null = null;
    async function load(element: HTMLCanvasElement) {
      try {
        const { Rive, RuntimeLoader } = await import("@rive-app/canvas");
        if (disposed) return;
        RuntimeLoader.setWasmUrl(
          new URL("@rive-app/canvas/rive.wasm", import.meta.url).href,
        );
        RuntimeLoader.setWasmFallbackUrl(
          new URL("@rive-app/canvas/rive_fallback.wasm", import.meta.url).href,
        );
        instance = new Rive({
          src: "/film/woven-mark.riv",
          canvas: element,
          stateMachine: "Chapter",
          autoplay: false,
          shouldDisableRiveListeners: true,
          enableRiveAssetCDN: false,
          onLoad: () => {
            if (disposed || !instance) return;
            instance.resizeDrawingSurfaceToCanvas(
              Math.min(window.devicePixelRatio || 1, 2),
            );
            runtime.current = instance;
            setReady(true);
          },
          onLoadError: () => {
            if (!disposed) setReady(false);
          },
        });
      } catch {
        if (!disposed) setReady(false);
      }
    }
    void load(element);
    return () => {
      disposed = true;
      runtime.current = null;
      instance?.cleanup();
    };
  }, []);
  return (
    <button
      type="button"
      className="film-chapter-button"
      onClick={() => {
        if (!reducedMotion && runtime.current) {
          runtime.current.reset({ stateMachine: "Chapter", autoplay: false });
          runtime.current.play("Chapter");
        }
        onNext();
      }}
    >
      <span className="film-mark" aria-hidden="true">
        <canvas ref={canvas} width={48} height={48} data-loaded={ready} />
        {!ready && <span>→</span>}
      </span>
      {label}
    </button>
  );
}
