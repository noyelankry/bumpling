// The everyday things each week is compared with, in real millimetres, drawn from the top left down.

type Thing = {
  width: number
  height: number
  /** The silhouette, filled white. */
  shape: string
  /** Lines drawn on it. */
  lines?: string
  /** Mirrored, so its telling side shows when the rest runs off the screen. */
  flip?: true
}

const circle = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`
const box = (x: number, y: number, w: number, h: number, r: number) =>
  `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${2 * r - w}a${r} ${r} 0 0 1 ${-r} ${-r}v${2 * r - h}a${r} ${r} 0 0 1 ${r} ${-r}Z`
const heart = (x: number, y: number, s: number) =>
  `M${x} ${y + s}C${x - s} ${y + s * 0.3} ${x - s * 1.1} ${y - s * 0.2} ${x - s * 0.9} ${y - s * 0.55}C${x - s * 0.6} ${y - s} ${x - s * 0.15} ${y - s * 0.8} ${x} ${y - s * 0.4}C${x + s * 0.15} ${y - s * 0.8} ${x + s * 0.6} ${y - s} ${x + s * 0.9} ${y - s * 0.55}C${x + s * 1.1} ${y - s * 0.2} ${x + s} ${y + s * 0.3} ${x} ${y + s}Z`
const range = (n: number) => Array.from({ length: n }, (_, i) => i)
/** Short marks around a circle, from radius `from` to `to`. */
const spokes = (c: number, from: number, to: number, count: number) => range(count).map(i => {
  const a = (i / count) * 2 * Math.PI
  return `M${(c + from * Math.cos(a)).toFixed(2)} ${(c + from * Math.sin(a)).toFixed(2)}L${(c + to * Math.cos(a)).toFixed(2)} ${(c + to * Math.sin(a)).toFixed(2)}`
}).join('')

const coin = (d: number): Thing => ({ width: d, height: d, shape: circle(d / 2, d / 2, d / 2), lines: circle(d / 2, d / 2, d * 0.41) + heart(d / 2, d / 2, d * 0.17) })
const battery = (w: number, h: number): Thing => ({
  width: w,
  height: h,
  shape: `M${w * 0.32} 1.6V0H${w * 0.68}V1.6${box(0, 1.6, w, h - 1.6, 1.4)}`,
  lines: `M0 ${h * 0.3}H${w}M${w / 2} ${h * 0.13}v${w * 0.3}M${w * 0.35} ${h * 0.13 + w * 0.15}h${w * 0.3}M${w * 0.35} ${h * 0.92}h${w * 0.3}`,
})
const note = (s: number): Thing => ({ width: s, height: s, shape: `M0 0H${s}V${s * 0.78}L${s * 0.78} ${s}H0Z`, lines: `M${s} ${s * 0.78}H${s * 0.78}V${s}M${s * 0.16} ${s * 0.3}H${s * 0.8}M${s * 0.16} ${s * 0.48}H${s * 0.62}` })
const bankCard: Thing = { width: 85.6, height: 54, shape: box(0, 0, 85.6, 54, 3.5), lines: `${box(7, 17, 11, 9, 2)}M12.5 17v9M7 36h26M7 43h16` }

const stampEdge = (() => {
  const nick = 1.5
  const side = (n: number, dx: number, dy: number, bend: string) => range(n).map(() => `l${dx * nick * 0.5} ${dy * nick * 0.5}a${nick / 2} ${nick / 2} 0 0 ${bend} ${dx * nick} ${dy * nick}l${dx * nick * 0.5} ${dy * nick * 0.5}`).join('')
  return `M0 0${side(6, 1, 0, '0')}${side(7, 0, 1, '0')}${side(6, -1, 0, '0')}${side(7, 0, -1, '0')}Z`
})()

const THINGS: Record<number, Thing> = {
  6: { width: 5.4, height: 6.4, shape: `M1.5 1.8C1.6 0.4 3.8 0.4 3.9 1.8${circle(2.7, 3.9, 2.5)}`, lines: `M2.7 1.4V6.4${circle(1.5, 3.2, 0.4)}${circle(3.9, 3.2, 0.4)}${circle(1.6, 4.8, 0.4)}${circle(3.8, 4.8, 0.4)}` },
  7: { width: 11.5, height: 11.5, shape: circle(5.75, 5.75, 5.75), lines: circle(5.75, 5.75, 4.3) + [[4.5, 4.5], [7, 4.5], [4.5, 7], [7, 7]].map(([x, y]) => circle(x, y, 0.6)).join('') },
  8: coin(18),
  9: coin(24),
  10: { width: 15.8, height: 31.8, shape: box(0, 0, 15.8, 31.8, 0.8), lines: range(8).map(i => circle(3.9 + (i % 2) * 8, 3.9 + (i >> 1) * 8, 2.4)).join('') },
  11: { width: 42.7, height: 42.7, shape: circle(21.35, 21.35, 21.35), lines: range(7).flatMap(row => range(7).map(col => [6 + col * 5.1 + (row % 2) * 2.55, 6 + row * 5.1])).filter(([x, y]) => Math.hypot(x - 21.35, y - 21.35) < 17.5).map(([x, y]) => circle(x, y, 1.2)).join('') },
  12: bankCard,
  13: { width: 67, height: 67, shape: circle(33.5, 33.5, 33.5), lines: 'M10.5 9.2C26 20 26 47 10.5 57.8M56.5 9.2C41 20 41 47 56.5 57.8' },
  14: { width: 13, height: 15, shape: 'M1.2 12.4C0 8.4 0 4.4 1.4 2C4 -0.4 9 -0.4 11.6 2C13 4.4 13 8.4 11.8 12.4C9 15.6 4 15.6 1.2 12.4Z', lines: 'M2.6 13C4 10 9 10 10.4 13M3.4 4.6C3 6 3 7.4 3.1 8.6' },
  15: coin(18),
  16: { width: 18, height: 21, shape: stampEdge, lines: `M3 3.4H15V17.6H3Z${heart(9, 10.4, 3.4)}` },
  17: { width: 18, height: 24, shape: 'M0.6 22.6L3 6C4 -1.6 14 -1.6 15 6L17.4 22.6C17.6 24.4 0.4 24.4 0.6 22.6Z', lines: `M1.3 18.6C6 20 12 20 16.7 18.6${range(9).map(i => circle(5.6 + (i % 3) * 3.4, 5.4 + Math.floor(i / 3) * 4, 0.45)).join('')}` },
  18: { width: 12.5, height: 25, shape: 'M0.6 23C0.4 17 1.4 9 2.6 4.6C4 -1.4 8.5 -1.4 9.9 4.6C11.1 9 12.1 17 11.9 23C11.6 25.6 0.9 25.6 0.6 23Z', lines: 'M4.4 6.4C3.8 9 3.4 12 3.2 15M0.8 21.4C4 22.8 8.5 22.8 11.7 21.4' },
  19: { width: 30, height: 30, shape: circle(15, 15, 15), lines: circle(15, 15, 12) + spokes(15, 12.8, 14.4, 32) },
  20: { width: 9, height: 33, shape: '', lines: 'M2.2 9V26C2.2 29.6 7 29.6 7 26V5C7 -1 0 -1 0 5V27.6C0 34.4 9 34.4 9 27.6V9' },
  21: { width: 120, height: 35, shape: 'M0 0H120V35H0Z', lines: `${box(5, 5.5, 36, 24, 1)}${box(43, 5.5, 36, 24, 1)}${box(81, 5.5, 36, 24, 1)}${range(24).map(i => box(1.6 + i * 4.75, 1.3, 2.4, 2.4, 0.5) + box(1.6 + i * 4.75, 31.3, 2.4, 2.4, 0.5)).join('')}` },
  22: note(38),
  23: { width: 40, height: 40, shape: circle(20, 20, 20), lines: 'M7.4 14C9.4 9.8 12.8 7 17 6M12 31C17 34 24 34 29 31' },
  24: battery(10.5, 44.5),
  25: { width: 4.6, height: 46, shape: 'M1.2 7H3.4V46H1.2ZM2.3 0C4.2 1.4 4.6 3.4 4.4 5C4.2 8.6 0.4 8.6 0.2 5C0 3.4 0.4 1.4 2.3 0Z' },
  26: battery(14.5, 50.5),
  27: { width: 24, height: 53, shape: `M12 0C18.6 0 24 5.2 24 11.6C24 16.6 20.6 20.6 16 22.4V30L20 32.4L16 35L20 38L16 41V49L12.6 53L9 49V22.4C3.6 20.6 0 16.6 0 11.6C0 5.2 5.4 0 12 0Z`, lines: `${circle(12, 7, 3)}M12.4 24V47` },
  28: bankCard,
  29: { width: 57, height: 57, shape: box(0, 0, 57, 57, 3), lines: range(9).map(i => box(2 + (i % 3) * 18.3, 2 + Math.floor(i / 3) * 18.3, 16.4, 16.4, 2.4)).join('') },
  30: { flip: true, width: 72, height: 60, shape: `M7 0H39L46 8V60H0V8Z${box(53, 26, 18, 18, 1.5)}`, lines: `M0 8H46M23 0V8C32 -2 58 2 62 26M6 24C14 20 30 28 40 23${heart(62, 35, 4)}` },
  31: { width: 88, height: 63, shape: box(0, 0, 88, 63, 3.5), lines: heart(9, 9, 4) + heart(44, 31.5, 14) },
  32: { width: 61, height: 65, shape: 'M13 2H61C61 26 57 46 49 56H25C17 46 13 26 13 2ZM13.6 14C-4 10 -4 38 17.5 38L16 32C5 32 5 19 14 20ZM13 58H61C59 65 15 65 13 58Z', lines: 'M20 10C21 22 23 32 27 40' },
  33: { width: 16, height: 67, shape: box(0, 0, 16, 67, 2), lines: `M0 24H16M0 27H16M4 5V18M12 5V18M8 5V18${heart(8, 44, 4)}` },
  34: { width: 30, height: 70, shape: 'M0 12H-2V22H0ZM30 12H32V22H30ZM0 48H-2V59H0ZM30 48H32V59H30ZM5 3C10 -1 20 -1 25 3C30 6 30 14 29.4 24V60C29.4 70 24 70 15 70C6 70 0.6 70 0.6 60V24C0 14 0 6 5 3Z', lines: 'M5 24C10 20 20 20 25 24L23 32H7ZM7 54H23L25 60C20 63 10 63 5 60ZM5 28V56M25 28V56M5 7C6 5 8 4 10 4M25 7C24 5 22 4 20 4' },
  35: { width: 15, height: 72, shape: 'M1 1L6.8 26V72H1.6C0.6 60 -1.4 20 1 1ZM14 1L8.2 26V72H13.4C14.4 60 16.4 20 14 1Z', lines: 'M0.4 29H14.6M0.2 32H14.8M0.4 35H14.6M3.4 60V66M11.6 60V66' },
  36: note(76),
  37: { width: 91, height: 80, shape: `M12.3 30H6C-1.5 30 -1.5 50 6 50H12.3L11.5 45H7C4 45 4 35 7 35H11.5Z${circle(51, 40, 40)}`, lines: `${circle(51, 40, 35)}M27 30C33 20 43 15 55 17` },
  38: { width: 82, height: 76, shape: 'M7 20C6 6 14 0 23 0C34 0 41 8 40 20C39 28 41 34 48 35C58 36 68 32 76 24C84 40 82 58 70 68C56 78 28 78 16 68C4 58 4 46 13 39C9 35 7 28 7 20ZM7.4 15C4 13 0 15 0 18.5C0 24 5 26 8.6 25Z', lines: `${circle(18, 13, 1.8)}M34 50C40 62 58 60 64 46C56 44 44 44 34 50` },
  39: { flip: true, width: 56, height: 82, shape: 'M22 0H54V44C54 52 52 58 46 63L28 78C18 86 2 80 1 68C0 60 5 55 11 51C18 47 22 42 22 34Z', lines: 'M22 12H54M22 5H54M54 42C46 42 41 48 43 65M2 63C10 60 18 68 19 81' },
  40: { width: 63, height: 88, shape: box(0, 0, 63, 88, 3.5), lines: heart(8, 10, 4) + heart(31.5, 44, 14) + heart(55, 78, 4) },
}

export const thingOfWeek = (week: number): Thing => THINGS[week]
