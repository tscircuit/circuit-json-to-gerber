import { expect, test } from "bun:test"
import type { AnyCircuitElement } from "circuit-json"
import pcbStackup from "pcb-stackup"
import polygonClipping, { type Polygon } from "polygon-clipping"
import { Readable } from "stream"
import {
  convertSoupToExcellonDrillCommands,
  stringifyExcellonDrill,
} from "src/excellon-drill"
import { convertSoupToGerberCommands } from "src/gerber/convert-soup-to-gerber-commands"
import { stringifyGerberCommandLayers } from "src/gerber/stringify-gerber"

/**
 * Two boards in a tab-routed panel. Like tscircuit's <panel>, the routed
 * channel around each board is made of 2 mm rounded slots that run between the
 * tabs. The slots of neighbouring edges overlap at every board corner, and the
 * slots of the two boards overlap in the 3 mm gap between them.
 *
 * The routed channel must reach Edge.Cuts as non-overlapping closed loops. If
 * every slot is emitted as its own loop, the loops intersect, and viewers that
 * fill the profile with the even-odd rule (seen with JLCPCB's gerber viewer)
 * show the overlaps, i.e. the board corners and the gap between the boards,
 * as solid panel material instead of milled slots.
 */
const SLOT = 2
const BOARD_WIDTH = 24
const BOARD_HEIGHT = 16
const BOARD_GAP = 3
const TAB = 4
const boardCentersX = [
  -(BOARD_WIDTH + BOARD_GAP) / 2,
  (BOARD_WIDTH + BOARD_GAP) / 2,
]

const slot = (
  id: string,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): AnyCircuitElement =>
  ({
    type: "pcb_cutout",
    pcb_cutout_id: id,
    pcb_panel_id: "panel",
    shape: "rect",
    center: { x: (x1 + x2) / 2, y: (y1 + y2) / 2 },
    width: Math.abs(x2 - x1),
    height: Math.abs(y2 - y1),
    rotation: 0,
    corner_radius: SLOT / 2,
  }) as AnyCircuitElement

/** Slots around one board, leaving a tab in the middle of every edge. */
const boardSlots = (name: string, cx: number): AnyCircuitElement[] => {
  const left = cx - BOARD_WIDTH / 2
  const right = cx + BOARD_WIDTH / 2
  const bottom = -BOARD_HEIGHT / 2
  const top = BOARD_HEIGHT / 2
  return [
    // top and bottom edges: corner (past the corner by one slot width) to tab
    slot(`${name}_top_l`, left - SLOT, top, cx - TAB / 2, top + SLOT),
    slot(`${name}_top_r`, cx + TAB / 2, top, right + SLOT, top + SLOT),
    slot(`${name}_bot_l`, left - SLOT, bottom - SLOT, cx - TAB / 2, bottom),
    slot(`${name}_bot_r`, cx + TAB / 2, bottom - SLOT, right + SLOT, bottom),
    // left and right edges: corner to tab
    slot(`${name}_left_b`, left - SLOT, bottom - SLOT, left, -TAB / 2),
    slot(`${name}_left_t`, left - SLOT, TAB / 2, left, top + SLOT),
    slot(`${name}_right_b`, right, bottom - SLOT, right + SLOT, -TAB / 2),
    slot(`${name}_right_t`, right, TAB / 2, right + SLOT, top + SLOT),
  ]
}

const pad = (id: string, x: number, y: number): AnyCircuitElement =>
  ({
    type: "pcb_smtpad",
    pcb_smtpad_id: id,
    shape: "rect",
    layer: "top",
    x,
    y,
    width: 1.2,
    height: 1.6,
  }) as AnyCircuitElement

const circuitJson: AnyCircuitElement[] = [
  {
    type: "pcb_panel",
    pcb_panel_id: "panel",
    center: { x: 0, y: 0 },
    width: 2 * BOARD_WIDTH + BOARD_GAP + 14,
    height: BOARD_HEIGHT + 14,
    thickness: 1.6,
    covered_with_solder_mask: true,
  } as AnyCircuitElement,
  ...boardCentersX.map(
    (cx, index) =>
      ({
        type: "pcb_board",
        pcb_board_id: `board_${index}`,
        pcb_panel_id: "panel",
        center: { x: cx, y: 0 },
        width: BOARD_WIDTH,
        height: BOARD_HEIGHT,
        thickness: 1.6,
        num_layers: 2,
        material: "fr4",
      }) as AnyCircuitElement,
  ),
  ...boardCentersX.flatMap((cx, index) => boardSlots(`board_${index}`, cx)),
  ...boardCentersX.flatMap((cx, index) => [
    pad(`board_${index}_pad_1`, cx - 2, 0),
    pad(`board_${index}_pad_2`, cx + 2, 0),
  ]),
]

type Contour = Array<{ x: number; y: number }>

const getEdgeCutsContours = (edgeCutsGerber: string): Contour[] => {
  const contours: Contour[] = []
  let x = 0
  let y = 0
  for (const match of edgeCutsGerber.matchAll(
    /^(?:X(-?\d+))?(?:Y(-?\d+))?(?:I-?\d+J-?\d+)?D0([12])\*$/gm,
  )) {
    if (match[1] !== undefined) x = Number(match[1]) / 1e6
    if (match[2] !== undefined) y = Number(match[2]) / 1e6
    if (match[3] === "2") contours.push([])
    contours[contours.length - 1]!.push({ x, y })
  }
  return contours
}

const toPolygon = (contour: Contour): Polygon => [
  contour.map((point) => [point.x, point.y] as [number, number]),
]

/**
 * Edge.Cuts loops that overlap another loop. There must be none: the routed
 * channel has to be one closed loop wherever its slots overlap.
 */
const getOverlappingEdgeCutsLoops = (contours: Contour[]) => {
  // The first contour is the panel outline, which contains everything else.
  const loops = contours.slice(1)
  return loops.filter((loop, index) =>
    loops.some(
      (other, otherIndex) =>
        otherIndex !== index &&
        polygonClipping.intersection(toPolygon(loop), toPolygon(other)).length >
          0,
    ),
  )
}

/**
 * Renders the top of the panel with pcb-stackup, like the other gerber
 * snapshots, and marks every Edge.Cuts loop that overlaps another loop in red.
 */
const renderTopWithOverlappingEdgeLoopsMarked = async (
  gerberOutput: Record<string, string>,
) => {
  const stackup = await pcbStackup(
    Object.entries(gerberOutput).map(([filename, content]) => ({
      filename,
      gerber: Readable.from(content),
    })),
  )
  const overlappingLoops = getOverlappingEdgeCutsLoops(
    getEdgeCutsContours(gerberOutput.Edge_Cuts),
  )

  // The stackup SVG is drawn in micrometres with the y axis flipped
  const toMicrons = (valueMm: number) => Math.round(valueMm * 1000)
  const markers = overlappingLoops
    .map((contour) => {
      const d = contour
        .map(
          (point, index) =>
            `${index === 0 ? "M" : "L"}${toMicrons(point.x)} ${toMicrons(point.y)}`,
        )
        .join(" ")
      return `<path d="${d} Z" fill="#ff0000" fill-opacity="0.35" stroke="#ff0000" stroke-width="150"/>`
    })
    .join("")
  const label =
    overlappingLoops.length > 0
      ? `<text x="0" y="${toMicrons(-(BOARD_HEIGHT / 2 + 5))}" font-family="monospace" font-size="1100" text-anchor="middle" fill="#ff0000" stroke="none">${overlappingLoops.length} overlapping Edge.Cuts loop(s)</text>`
      : ""

  return stackup.top.svg.replace(
    /<\/svg>\s*$/,
    `<g transform="scale(1,-1)">${markers}</g>${label}</svg>`,
  )
}

test("overlapping panel routing slots are emitted as non-overlapping Edge.Cuts loops", async () => {
  const gerberOutput = {
    ...stringifyGerberCommandLayers(convertSoupToGerberCommands(circuitJson)),
    "drill_npth.drl": stringifyExcellonDrill(
      convertSoupToExcellonDrillCommands({ circuitJson, is_plated: false }),
    ),
  }

  await expect(
    await renderTopWithOverlappingEdgeLoopsMarked(gerberOutput),
  ).toMatchSvgSnapshot(import.meta.path, "overlapping-panel-cutouts-top")
})
