/** Bildet av skiltet som base64. Serveren tar imot inntil 700 000 tegn, så store bilder krympes til de får plass. */
export function somPng(l: HTMLCanvasElement, maks = 650_000): string {
  let png = l.toDataURL('image/png').split(',')[1];
  for (let s = 0.85; png.length > maks && s > 0.2; s *= 0.85) {
    const u = document.createElement('canvas'); u.width = Math.round(l.width * s); u.height = Math.round(l.height * s);
    u.getContext('2d')!.drawImage(l, 0, 0, u.width, u.height);
    png = u.toDataURL('image/png').split(',')[1];
  }
  return png;
}
