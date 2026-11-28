// Signed documents can carry an absolute site URL. Render its local media route
// so a preview deployment can also serve its own stored records.
export function craftPhotoPath(reference: string): string | null {
  try {
    const path = new URL(reference, "https://tibeb.invalid").pathname;
    return /^\/(?:demo|api\/media)\/[\w.-]+$/.test(path) ? path : null;
  } catch {
    return null;
  }
}
