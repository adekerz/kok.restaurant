/**
 * Сжатие снимка перед отправкой.
 *
 * Телефон отдаёт кадр на несколько мегабайт, а в логбуке нужен разборчивый
 * снимок блюда или поломки. Ужимаем до 800 px по длинной стороне прямо в
 * браузере: на телефонном интернете это разница между мгновением и минутой.
 */
export const PHOTO_MAX_SIDE = 800;
export const PHOTO_QUALITY = 0.75;

export async function compressPhoto(file: File): Promise<File> {
  // Не изображение или векторная картинка — отдаём как есть, пусть решает сервер.
  if (!file.type.startsWith("image/") || file.type === "image/svg+xml") {
    return file;
  }

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    return file;
  }

  const scale = Math.min(
    1,
    PHOTO_MAX_SIDE / Math.max(bitmap.width, bitmap.height),
  );
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) {
    bitmap.close();
    return file;
  }
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", PHOTO_QUALITY),
  );
  if (!blob) return file;

  return new File([blob], "photo.jpg", { type: "image/jpeg" });
}
