export const streets = [-264, -216, -162, -108, -54, 0, 54, 108, 162, 216, 264]
export const bridges = [-258, -162, -54, 54, 162, 258]
export const banks = [178, 200]
export const lots = streets.slice(1).map((end, i) => {
  const start = streets[i]
  return [start + (start === 0 ? 13 : 9), end - (end === 0 ? 13 : 9)]
})

export function district(x, z) {
  if (x > 160 && x < 218) return '运河石桥'
  if (z < -215) return '铁路货场'
  if (Math.abs(x) < 33 && Math.abs(z) < 31) return '中央纪念广场'
  if (Math.abs(x) < 15) return '电车大道'
  return x < 0 ? '西区商街' : '东区庭院'
}
export function inRiver(x, z) {
  return x > banks[0] && x < banks[1] && !bridges.some((t) => Math.abs(z - t) < 8)
}
