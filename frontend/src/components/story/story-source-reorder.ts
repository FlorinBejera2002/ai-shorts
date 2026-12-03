export function clampIndex(index: number, count: number) {
  return Math.min(Math.max(index, 0), Math.max(count - 1, 0))
}

/** Items after one move from `from` to `to`, with the same clamping the order PATCH uses. */
export function moveItem<T>(items: readonly T[], from: number, to: number): T[] {
  const next = [...items]
  const [moved] = next.splice(from, 1)
  if (moved === undefined) return next
  next.splice(clampIndex(to, next.length + 1), 0, moved)
  return next
}

export interface Point {
  x: number
  y: number
}

/** Drop index for a pointer over the card grid: the cell whose centre is closest. */
export function nearestCell(centres: readonly Point[], pointer: Point) {
  let nearest = 0
  let shortest = Infinity
  centres.forEach((centre, index) => {
    const distance = Math.hypot(centre.x - pointer.x, centre.y - pointer.y)
    if (distance >= shortest) return
    nearest = index
    shortest = distance
  })
  return nearest
}

/** Saved asset indexes in the order shown while one of them is held over another cell. */
export function displayOrder(count: number, lift: { index: number; target: number } | null) {
  const order = Array.from({ length: count }, (_, index) => index)
  return lift ? moveItem(order, lift.index, lift.target) : order
}
