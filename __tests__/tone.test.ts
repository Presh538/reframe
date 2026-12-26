import { toneOfPixels } from '@/lib/svg/tone'

const pixels = (...rgba: number[][]) => new Uint8ClampedArray(rgba.flat())

test('black artwork is dark, white is light, and empty space does not count', () => {
  expect(toneOfPixels(pixels([0, 0, 0, 255], [0, 0, 0, 0], [255, 255, 255, 0]))).toBe('dark')
  expect(toneOfPixels(pixels([255, 255, 255, 255], [0, 0, 0, 0]))).toBe('light')
})
test('colour, a mix, and nothing at all leave the background alone', () => {
  expect(toneOfPixels(pixels([208, 101, 35, 255]))).toBe('mixed')
  expect(toneOfPixels(pixels([0, 0, 0, 255], [255, 255, 255, 255]))).toBe('mixed')
  expect(toneOfPixels(pixels([0, 0, 0, 0]))).toBe('mixed')
})
