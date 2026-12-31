import { cropOf, keepInside, MAX_ZOOM, START, zoomAround } from '../lib/cropMath'

const frame = { width: 300, height: 400 }
const portrait = { width: 1500, height: 3000 }
const landscape = { width: 4000, height: 2000 }

test('starts in the middle, as large as fits', () => {
  expect(cropOf(START, portrait, frame)).toEqual({ originX: 0, originY: 500, width: 1500, height: 2000 })
  expect(cropOf(START, landscape, frame)).toEqual({ originX: 1250, originY: 0, width: 1500, height: 2000 })
})

test('dragging the photo right or down shows what was left of or above it', () => {
  expect(cropOf({ x: 30, y: 0, zoom: 1 }, landscape, frame).originX).toBe(1100)
  expect(cropOf({ x: 0, y: 40, zoom: 1 }, portrait, frame).originY).toBe(300)
})

test('the frame is never left partly empty', () => {
  expect(keepInside({ x: 50, y: 999, zoom: 1 }, portrait, frame)).toEqual({ x: 0, y: 100, zoom: 1 })
  expect(keepInside({ x: 0, y: 0, zoom: 0.4 }, portrait, frame).zoom).toBe(1)
  expect(keepInside({ x: 0, y: 0, zoom: 99 }, portrait, frame).zoom).toBe(MAX_ZOOM)
  expect(cropOf({ x: -9999, y: -9999, zoom: 2 }, landscape, frame)).toEqual({ originX: 3250, originY: 1000, width: 750, height: 1000 })
})

test('zooming keeps the spot between the fingers in place', () => {
  const at = (v: { x: number; zoom: number }) => (60 - v.x) / v.zoom
  const before = { x: 10, y: -5, zoom: 1.5 }
  expect(at(zoomAround(before, 1.6, 60, 20))).toBeCloseTo(at(before))
  expect(zoomAround(before, 1.6, 60, 20).zoom).toBeCloseTo(2.4)
})

test('a crop always lies within the photo, in whole pixels', () => {
  for (const photo of [{ width: 1201, height: 1599 }, { width: 333, height: 2777 }, { width: 4031, height: 3023 }, { width: 90, height: 120 }]) {
    for (const zoom of [1, 1.37, 5]) for (const x of [-500, 13.3, 500]) {
      const c = cropOf({ x, y: -x, zoom }, photo, { width: 393, height: 524 })
      expect(Object.values(c).every(Number.isInteger)).toBe(true)
      expect(c.originX >= 0 && c.originY >= 0 && c.originX + c.width <= photo.width && c.originY + c.height <= photo.height).toBe(true)
      expect(Math.abs(c.width / c.height - 0.75)).toBeLessThan(0.02)
    }
  }
})
