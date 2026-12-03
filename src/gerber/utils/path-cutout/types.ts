import type { PcbCutoutRect, Point } from "circuit-json"

export type PathCutoutSlot =
  | { kind: "rect"; cutout: PcbCutoutRect }
  | { kind: "polygon"; rings: Point[][] }

export type PolylineSegment = {
  start: Point
  end: Point
  startDist: number
  endDist: number
  length: number
}
