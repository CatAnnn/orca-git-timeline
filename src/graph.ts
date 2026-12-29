import type { Commit } from './protocol.ts'

type Lane = { hash: string; color: number }
type Edge = { from: number; to: number; color: number }
export type Row = { column: number; color: number; width: number; incoming: Edge[]; outgoing: Edge[] }

// A slot stays occupied until its expected ancestor appears in topological order.
// Unused interior slots can take new branches without shifting unrelated lines.
export class Graph {
  lanes: (Lane | null)[] = []
  nextColor = 2
  step(commit: Commit, preferred?: number): Row {
    const lanes = this.lanes
    const incoming: Edge[] = [],
      outgoing: Edge[] = []
    let column = lanes.findIndex((l) => l?.hash === commit.hash)
    const free = () => {
      const i = lanes.indexOf(null)
      return i < 0 ? lanes.length : i
    }
    if (column < 0) column = free()
    const color = preferred ?? lanes[column]?.color ?? (column === 0 ? 0 : this.nextColor++)
    lanes.forEach((lane, i) => {
      if (!lane) return
      const edge = { from: i, to: i, color: lane.color }
      incoming.push(edge)
      if (i !== column) outgoing.push(edge)
    })
    let width = Math.max(column + 1, lanes.length)
    lanes[column] = null
    commit.parents.forEach((hash, index) => {
      let to = lanes.findIndex((l) => l?.hash === hash)
      if (to < 0) {
        to = index === 0 ? column : free()
        lanes[to] = { hash, color: index === 0 ? color : this.nextColor++ }
      } else if (index === 0 && to > column) {
        // The side branch reached this parent first. Bend it back into the
        // first-parent lane, keeping the main line straight and left aligned.
        const side = outgoing.find((e) => e.from === to)
        if (side) side.to = column
        lanes[to] = null
        to = column
        lanes[to] = { hash, color }
      }
      outgoing.push({ from: column, to, color: index === 0 ? color : lanes[to]!.color })
    })
    while (lanes.length && lanes.at(-1) === null) lanes.pop()
    width = Math.max(width, lanes.length)
    return { column, color, width, incoming, outgoing }
  }
}
