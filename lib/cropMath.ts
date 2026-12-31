// Where a photo sits behind the crop frame. Pure math, no app imports.
export type Size = { width: number; height: number }
/** `x` and `y` move the photo's middle away from the frame's; `zoom` 1 just fills the frame. */
export type CropView = { x: number; y: number; zoom: number }
/** In the photo's own pixels. */
export type Crop = { originX: number; originY: number; width: number; height: number }

export const START: CropView = { x: 0, y: 0, zoom: 1 }
export const MAX_ZOOM = 5

const limit = (value: number, most: number) => Math.min(most, Math.max(-most, value))

/** The photo's size on screen at zoom 1. */
export function filling(photo: Size, frame: Size): Size {
  const scale = Math.max(frame.width / photo.width, frame.height / photo.height)
  return { width: photo.width * scale, height: photo.height * scale }
}

/** Keeps the frame full: no empty edges. */
export function keepInside(view: CropView, photo: Size, frame: Size): CropView {
  const zoom = Math.min(MAX_ZOOM, Math.max(1, view.zoom))
  const shown = filling(photo, frame)
  return {
    zoom,
    x: limit(view.x, (shown.width * zoom - frame.width) / 2),
    y: limit(view.y, (shown.height * zoom - frame.height) / 2),
  }
}

/** Zooms while the spot at `x`, `y` (from the frame's middle) stays put. */
export function zoomAround(view: CropView, by: number, x: number, y: number): CropView {
  const zoom = Math.min(MAX_ZOOM, Math.max(1, view.zoom * by))
  const real = zoom / view.zoom
  return { zoom, x: x - (x - view.x) * real, y: y - (y - view.y) * real }
}

export function cropOf(view: CropView, photo: Size, frame: Size): Crop {
  const { x, y, zoom } = keepInside(view, photo, frame)
  const scale = (filling(photo, frame).width / photo.width) * zoom
  const width = Math.min(photo.width, Math.round(frame.width / scale))
  const height = Math.min(photo.height, Math.round(frame.height / scale))
  const start = (full: number, part: number, moved: number) => Math.min(full - part, Math.max(0, Math.round((full - part) / 2 - moved / scale)))
  return { originX: start(photo.width, width, x), originY: start(photo.height, height, y), width, height }
}
