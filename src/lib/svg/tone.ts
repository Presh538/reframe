export type Tone = 'dark' | 'light' | 'mixed'

const SIZE = 48

/** Judges RGBA pixels: which kind of background would hide them? Exported for tests. */
export function toneOfPixels(data: Uint8ClampedArray): Tone {
  let weight = 0
  let total = 0
  for (let i = 0; i < data.length; i += 4) {
    const alpha = data[i + 3] / 255
    if (alpha < 0.15) continue
    weight += alpha
    total += alpha * (0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]) / 255
  }
  if (weight === 0) return 'mixed'
  const mean = total / weight
  return mean < 0.2 ? 'dark' : mean > 0.85 ? 'light' : 'mixed'
}

/**
 * Whether artwork is dark or light overall, so it can be put on a background it
 * shows up on. Black logos are common and vanish on a dark canvas.
 */
export async function artworkTone(source: string): Promise<Tone> {
  try {
    const svg = new DOMParser().parseFromString(source, 'image/svg+xml').documentElement
    // An image without a size of its own is drawn as nothing in some browsers.
    svg.setAttribute('width', String(SIZE))
    svg.setAttribute('height', String(SIZE))
    const image = new Image()
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(svg))}`
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = SIZE
    const context = canvas.getContext('2d', { willReadFrequently: true })
    if (!context) return 'mixed'
    context.drawImage(image, 0, 0, SIZE, SIZE)
    return toneOfPixels(context.getImageData(0, 0, SIZE, SIZE).data)
  } catch {
    return 'mixed'
  }
}
