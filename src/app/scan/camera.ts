type Detector = {
  detect: (image: HTMLVideoElement) => Promise<{ rawValue: string }[]>;
};
type DetectorClass = {
  new (options: { formats: string[] }): Detector;
  getSupportedFormats?(): Promise<string[]>;
};
type Reader = (video: HTMLVideoElement) => Promise<string | null>;

async function nativeDetector(): Promise<Detector | null> {
  const Detector = (window as Window & { BarcodeDetector?: DetectorClass })
    .BarcodeDetector;
  if (!Detector) return null;
  try {
    const formats = await Detector.getSupportedFormats?.();
    if (formats && !formats.includes("qr_code")) return null;
    return new Detector({ formats: ["qr_code"] });
  } catch {
    return null;
  }
}

async function fallbackReader(): Promise<Reader> {
  const { default: jsQR } = await import("jsqr");
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("No canvas reader");
  return async (video) => {
    const ratio = Math.min(
      1,
      680 / Math.max(video.videoWidth, video.videoHeight),
    );
    const width = Math.round(video.videoWidth * ratio);
    const height = Math.round(video.videoHeight * ratio);
    if (!width || !height) return null;
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    ctx.drawImage(video, 0, 0, width, height);
    return (
      jsQR(ctx.getImageData(0, 0, width, height).data, width, height)?.data ??
      null
    );
  };
}

export type CameraFailure = "denied" | "missing" | "busy";
export function cameraFailure(error: unknown): CameraFailure {
  const name =
    error instanceof Error || error instanceof DOMException ? error.name : "";
  if (name === "NotAllowedError" || name === "SecurityError") return "denied";
  if (name === "NotFoundError" || name === "OverconstrainedError")
    return "missing";
  return "busy";
}

export async function startCamera(
  video: HTMLVideoElement,
  signal: AbortSignal,
  onReady: () => void,
  onCode: (text: string) => void,
  onStopped: () => void,
) {
  if (!navigator.mediaDevices?.getUserMedia)
    throw new DOMException("Camera unavailable", "NotFoundError");
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: false,
    video: {
      facingMode: { ideal: "environment" },
      width: { ideal: 960 },
      height: { ideal: 720 },
    },
  });
  let frameTimer: ReturnType<typeof setTimeout> | undefined;
  const stop = () => {
    clearTimeout(frameTimer);
    for (const track of stream.getTracks()) track.stop();
    if (video.srcObject === stream) video.srcObject = null;
  };
  if (signal.aborted) {
    stop();
    return;
  }
  signal.addEventListener("abort", stop, { once: true });
  try {
    video.srcObject = stream;
    await video.play();
    let detector = await nativeDetector();
    let fallback: Reader | undefined;
    async function scan() {
      if (signal.aborted) return;
      try {
        if (video.readyState >= 2 && video.videoWidth > 0) {
          let value: string | null = null;
          if (detector) {
            try {
              value = (await detector.detect(video))[0]?.rawValue ?? null;
            } catch {
              detector = null;
            }
          }
          if (!detector) {
            fallback ??= await fallbackReader();
            if (signal.aborted) return;
            value = await fallback(video);
          }
          if (!signal.aborted && value) onCode(value);
        }
        if (!signal.aborted)
          frameTimer = setTimeout(() => {
            void scan();
          }, 200);
      } catch {
        if (!signal.aborted) {
          stop();
          onStopped();
        }
      }
    }
    if (!signal.aborted) {
      stream.getVideoTracks()[0]?.addEventListener(
        "ended",
        () => {
          if (!signal.aborted) {
            stop();
            onStopped();
          }
        },
        { once: true },
      );
      onReady();
      void scan();
    }
  } catch (error) {
    stop();
    throw error;
  }
}
