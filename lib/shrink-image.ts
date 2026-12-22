"use client";

/** Shrinks a phone photo before it is uploaded (a camera photo is often 4 MB or more). */
export async function shrinkImage(file: File, maxSide = 1800, quality = 0.85): Promise<File> {
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * scale);
    c.height = Math.round(bmp.height * scale);
    c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
    bmp.close();
    const webp = await new Promise<Blob | null>((res) => c.toBlob(res, "image/webp", quality));
    const out = webp && webp.type === "image/webp" ? webp : await new Promise<Blob | null>((res) => c.toBlob(res, "image/jpeg", quality));
    if (!out) return file;
    return new File([out], `photo.${out.type === "image/webp" ? "webp" : "jpg"}`, { type: out.type });
  } catch {
    return file;
  }
}
