import type { Draft } from "./model";

function webp(canvas: HTMLCanvasElement, quality: number) {
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (blob) => {
        if (blob?.type === "image/webp") resolve(blob);
        else reject(new Error("WEBP_UNAVAILABLE"));
      },
      "image/webp",
      quality,
    ),
  );
}

export async function compressPhoto(
  file: File,
): Promise<Exclude<Draft["photo"], "sample" | null>> {
  if (
    !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
    file.size > 20_000_000
  )
    throw new Error("INVALID_PHOTO");
  const image = new Image(),
    url = URL.createObjectURL(file);
  try {
    image.src = url;
    await image.decode();
    let length = Math.min(
      1200,
      Math.max(image.naturalWidth, image.naturalHeight),
    );
    const canvas = document.createElement("canvas"),
      context = canvas.getContext("2d");
    if (!context || !length) throw new Error("INVALID_PHOTO");
    while (length >= 1) {
      const scale = length / Math.max(image.naturalWidth, image.naturalHeight);
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      for (const quality of [0.83, 0.6, 0.42]) {
        const blob = await webp(canvas, quality);
        if (blob.size <= 150_000) {
          const reader = new FileReader();
          const data = await new Promise<string>((resolve, reject) => {
            reader.onload = () =>
              resolve(String(reader.result).split(",")[1] ?? "");
            reader.onerror = () => reject(new Error("PHOTO_READ_FAILED"));
            reader.readAsDataURL(blob);
          });
          return { contentType: "image/webp", data };
        }
      }
      length = Math.floor(length * 0.72);
    }
    throw new Error("PHOTO_TOO_LARGE");
  } finally {
    URL.revokeObjectURL(url);
  }
}
