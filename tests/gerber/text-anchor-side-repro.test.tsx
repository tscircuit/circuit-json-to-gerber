import { expect, test } from "bun:test"
import { Circuit } from "@tscircuit/core"
import { Fragment, type ReactElement } from "react"
import {
  convertCircuitJsonToGerberCommands,
  stringifyGerberCommandLayers,
} from "src"

const anchors = [
  "top_left",
  "top_center",
  "top_right",
  "center_left",
  "center",
  "center_right",
  "bottom_left",
  "bottom_center",
  "bottom_right",
] as const

/** The side of its anchor that a text is on in the Gerber files */
const getSideOfAnchor = (textAtBoardCenter: ReactElement) => {
  const circuit = new Circuit()
  circuit.add(
    <board width={20} height={20}>
      {textAtBoardCenter}
    </board>,
  )
  const { Edge_Cuts, ...layers } = convertCircuitJsonToGerberCommands(
    circuit.getCircuitJson(),
  )
  const ink = Object.values(layers)
    .flat()
    .filter((c) => c.command_code === "D01" || c.command_code === "D02")
  expect(ink).not.toBeEmpty()
  const xs = ink.map((c) => c.x)
  const ys = ink.map((c) => c.y)

  const sides: string[] = []
  if (Math.min(...ys) > -1e-6) sides.push("above")
  if (Math.max(...ys) < 1e-6) sides.push("below")
  if (Math.min(...xs) > -1e-6) sides.push("right")
  if (Math.max(...xs) < 1e-6) sides.push("left")
  return sides.join(" ") || "centered"
}

/**
 * Where circuit-to-svg draws the text: [unrotated, rotated by 90 degrees].
 * Bottom text is mirrored about its anchor, so left and right trade places.
 */
const expectedSides = {
  top: {
    top_left: ["below right", "above right"],
    top_center: ["below", "right"],
    top_right: ["below left", "below right"],
    center_left: ["right", "above"],
    center: ["centered", "centered"],
    center_right: ["left", "below"],
    bottom_left: ["above right", "above left"],
    bottom_center: ["above", "left"],
    bottom_right: ["above left", "below left"],
  },
  bottom: {
    top_left: ["below left", "below right"],
    top_center: ["below", "right"],
    top_right: ["below right", "above right"],
    center_left: ["left", "below"],
    center: ["centered", "centered"],
    center_right: ["right", "above"],
    bottom_left: ["above left", "below left"],
    bottom_center: ["above", "left"],
    bottom_right: ["above right", "above left"],
  },
}

/**
 * BUG: where the Gerber files have it. Should be `expectedSides`. Both layers
 * are the same, as bottom text is mirrored in place, not about its anchor.
 */
const actualSides = {
  top_left: ["above right", "right"],
  top_center: ["above", "centered"],
  top_right: ["above left", "left"],
  center_left: ["left", "left"],
  center: ["centered", "centered"],
  center_right: ["right", "right"],
  bottom_left: ["below right", "right"],
  bottom_center: ["below", "centered"],
  bottom_right: ["below left", "left"],
}

for (const layer of ["top", "bottom"] as const) {
  test(`repro: silkscreen and copper text on the ${layer} layer are on the wrong side of their anchor`, async () => {
    // One label per anchor, each named after its anchor: unrotated on the left,
    // rotated by 90 degrees on the right. The lines cross at the anchors.
    const line = { layer, strokeWidth: 0.05 }
    const circuit = new Circuit()
    circuit.add(
      <board width={64} height={30}>
        <silkscreenline {...line} x1={-16} y1={-13} x2={-16} y2={13} />
        <silkscreenline {...line} x1={3} y1={0} x2={29} y2={0} />
        {anchors.map((anchor, i) => {
          const y = 12 - 3 * i
          const x = 4 + 3 * i
          const label = {
            text: anchor,
            anchorAlignment: anchor,
            layer,
            fontSize: 1.5,
          }
          return (
            <Fragment key={anchor}>
              <silkscreenline {...line} x1={-17} y1={y} x2={-15} y2={y} />
              <silkscreentext {...label} pcbX={-16} pcbY={y} />
              <silkscreenline {...line} x1={x} y1={-1} x2={x} y2={1} />
              <silkscreentext {...label} pcbX={x} pcbY={0} pcbRotation={90} />
            </Fragment>
          )
        })}
      </board>,
    )
    const circuitJson = circuit.getCircuitJson()

    await expect(
      stringifyGerberCommandLayers(
        convertCircuitJsonToGerberCommands(circuitJson),
      ),
    ).toMatchCircuitJsonPcbAndGerberSnapshot(
      import.meta.path,
      `text-anchor-side-${layer}`,
      circuitJson,
      [layer === "top" ? "F_SilkScreen" : "B_SilkScreen"],
      { panelWidth: 640, panelHeight: 300 },
    )

    // Capitals stand on the baseline, so no ink dips below the text box
    const text = { text: "TEXT", layer, fontSize: 1 }
    const silkscreenSides = Object.fromEntries(
      anchors.map((anchor) => [
        anchor,
        [0, 90].map((rotation) =>
          getSideOfAnchor(
            <silkscreentext
              {...text}
              anchorAlignment={anchor}
              pcbRotation={rotation}
            />,
          ),
        ),
      ]),
    )
    const copperSides = Object.fromEntries(
      anchors.map((anchor) => [
        anchor,
        [0, 90].map((rotation) =>
          getSideOfAnchor(
            <coppertext
              {...text}
              anchorAlignment={anchor}
              pcbRotation={rotation}
            />,
          ),
        ),
      ]),
    )
    for (const sides of [silkscreenSides, copperSides]) {
      expect(sides).toEqual(actualSides)
      expect(sides).not.toEqual(expectedSides[layer])
    }
  })
}

test("repro: fabrication text is on the wrong side of its anchor", () => {
  const fabricationAnchors = [
    "top_left",
    "top_right",
    "center",
    "bottom_left",
    "bottom_right",
  ] as const
  const sides = fabricationAnchors.map((anchor) =>
    getSideOfAnchor(
      <fabricationnotetext text="TEXT" anchorAlignment={anchor} />,
    ),
  )
  expect(sides).toEqual(fabricationAnchors.map((a) => actualSides[a][0]))
  expect(sides).not.toEqual(
    fabricationAnchors.map((a) => expectedSides.top[a][0]),
  )
})
