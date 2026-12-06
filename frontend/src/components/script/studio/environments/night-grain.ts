const GRAIN_SIZE = 128
const GRAIN_ALPHA = 0.09
/** A photographed night has its own sensor noise; the drawn people only need a trace of it to sit in the photo. */
export const PHOTO_GRAIN_ALPHA = 0.035

let grain: CanvasPattern | null | undefined

/** Sensor noise for the camera view of a night scene; drawn over the render, never over the studio. */
export function drawNightGrain(context: CanvasRenderingContext2D, width: number, height: number, alpha = GRAIN_ALPHA) {
  grain ??= createGrainPattern(context)
  if (!grain) return
  context.save()
  context.globalAlpha = alpha
  context.globalCompositeOperation = 'overlay'
  context.fillStyle = grain
  context.fillRect(0, 0, width, height)
  context.restore()
}

function createGrainPattern(context: CanvasRenderingContext2D): CanvasPattern | null {
  const canvas = document.createElement('canvas')
  canvas.width = GRAIN_SIZE
  canvas.height = GRAIN_SIZE
  const noise = canvas.getContext('2d')
  if (!noise) return null
  const pixels = noise.createImageData(GRAIN_SIZE, GRAIN_SIZE)
  for (let index = 0; index < pixels.data.length; index += 4) {
    const value = Math.random() * 255
    pixels.data[index] = value
    pixels.data[index + 1] = value
    pixels.data[index + 2] = value
    pixels.data[index + 3] = 255
  }
  noise.putImageData(pixels, 0, 0)
  return context.createPattern(canvas, 'repeat')
}
