"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { createRoot } from "@react-three/fiber";
import {
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
} from "motion/react";
import { translator, type Locale } from "@/lib/i18n";
import { Vessel } from "./vessel";

type Props = { locale: Locale; onReady: () => void; onFailure: () => void };

export default function Turntable({ locale, onReady, onFailure }: Props) {
  const { t } = translator(locale);
  const stage = useRef<HTMLDivElement>(null);
  const angle = useMotionValue(-0.19);
  const reduced = useReducedMotion();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const host = stage.current;
    if (!host) return;
    const canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    const context = canvas.getContext("webgl2", {
      alpha: true,
      antialias: true,
      powerPreference: "low-power",
    });
    if (!context) {
      onFailure();
      return;
    }
    host.append(canvas);
    const root = createRoot(canvas);
    let closed = false;
    const resized = new ResizeObserver(() => {
      const rect = host.getBoundingClientRect();
      if (!closed && scene) scene.getState().setSize(rect.width, rect.height);
    });
    const lost = () => {
      if (!closed) onFailure();
    };
    canvas.addEventListener("webglcontextlost", lost);
    let scene: ReturnType<typeof root.render> | undefined;
    async function show() {
      await root.configure({
        gl: {
          context: context!,
          alpha: true,
          antialias: true,
          powerPreference: "low-power",
        },
        dpr: [1, 1.5],
        frameloop: "demand",
        size: host!.getBoundingClientRect(),
        camera: { position: [0, 0.38, 4.8], fov: 36, near: 0.1, far: 12 },
        onCreated: (state) => {
          if (closed) return;
          state.camera.lookAt(0, 0.04, 0);
          setReady(true);
          onReady();
        },
      });
      if (closed) return;
      scene = root.render(<Vessel angle={angle} />);
      resized.observe(host!);
    }
    show().catch(lost);
    return () => {
      closed = true;
      resized.disconnect();
      canvas.removeEventListener("webglcontextlost", lost);
      root.unmount();
      canvas.remove();
      angle.stop();
    };
  }, [angle, onFailure, onReady]);

  function turn(direction: number) {
    const target = angle.get() + (direction * Math.PI) / 4;
    angle.stop();
    if (reduced) angle.set(target);
    else animate(angle, target, { duration: 0.26, ease: "easeOut" });
  }

  function rotateByKey(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    turn(event.key === "ArrowLeft" ? -1 : 1);
  }

  return (
    <div className="exhibit-turntable">
      <motion.div
        ref={stage}
        className="exhibit-viewport"
        aria-hidden="true"
        onPanStart={() => angle.stop()}
        onPan={(_, info) => angle.set(angle.get() + info.delta.x * 0.012)}
      />
      <div
        className="exhibit-controls"
        hidden={!ready}
        role="group"
        aria-label={t("Turn the coffee pot", "ጀበናውን አዙር")}
      >
        <button
          type="button"
          className="exhibit-turn"
          onKeyDown={rotateByKey}
          onClick={() => turn(-1)}
          aria-label={t("Turn left", "ወደ ግራ አዙር")}
        >
          <span aria-hidden="true">←</span>
        </button>
        <span>
          {t("Drag the pot or use the arrows", "ጀበናውን ይጎትቱ ወይም ቀስቶቹን ይጫኑ")}
        </span>
        <button
          type="button"
          className="exhibit-turn"
          onKeyDown={rotateByKey}
          onClick={() => turn(1)}
          aria-label={t("Turn right", "ወደ ቀኝ አዙር")}
        >
          <span aria-hidden="true">→</span>
        </button>
      </div>
    </div>
  );
}
