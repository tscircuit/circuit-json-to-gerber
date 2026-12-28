import { expect, test } from "bun:test"
import { Resvg } from "@resvg/resvg-js"
import { pcb_solder_paste } from "circuit-json"
import { convertCircuitJsonToGerberFiles } from "src/convert-circuit-json-to-gerber-files"
import { renderGerberFileSvg } from "tests/fixtures/render-gerber-file-svg"

const square = (r: number, cx: number) => [
  { x: cx - r, y: -r },
  { x: cx + r, y: -r },
  { x: cx + r, y: r },
  { x: cx - r, y: r },
]

// Both fixtures span x = -4 to 4 mm. Read the opacity of the rendered
// stencil along its midline, well away from antialiased edges.
const samplePaste = async (file: string, positions: number[]) => {
  const { svg } = await renderGerberFileSvg(file, "paste", "#34c8c8")
  const image = new Resvg(svg, {
    fitTo: { mode: "width", value: 160 },
  }).render()
  const pixels = image.pixels
  const row = Math.floor(image.height / 2)
  return positions.map((x) => {
    const column = (x + 4) * 20
    return pixels[4 * (row * image.width + column) + 3]
  })
}

for (const layer of ["top", "bottom"] as const) {
  const name = layer === "top" ? "F_Paste" : "B_Paste"
  const frame = (r: number, cx = 0) =>
    pcb_solder_paste.parse({
      type: "pcb_solder_paste",
      layer,
      shape: "polygon",
      points: square(r, cx),
      holes: [square(r - 1, cx)],
    })

  test(`polygon paste holes preserve nested ${layer} apertures in either order`, async () => {
    const center = pcb_solder_paste.parse({
      type: "pcb_solder_paste",
      layer,
      shape: "circle",
      x: 0,
      y: 0,
      radius: 0.5,
    })
    const elements = [center, frame(2), frame(4)]
    for (const input of [elements, [...elements].reverse()]) {
      const file = convertCircuitJsonToGerberFiles(input)[`${name}.gbr`]
      // From the center outward: dot, gap, inner frame, gap, outer frame.
      expect(await samplePaste(file, [0, 0.75, 1.5, 2.5, 3.5])).toEqual([
        255, 0, 255, 0, 255,
      ])
      if (input === elements && layer === "top") {
        await expect({ F_Paste: file }).toMatchGerberLayerOverlaySnapshot(
          import.meta.path,
          "paste-islands",
          ["F_Paste"],
          { colors: { F_Paste: "#34c8c8" }, backgroundColor: "#111111" },
        )
      }
    }
  })

  test(`overlapping ${layer} paste frames retain both interior bars`, async () => {
    const files = convertCircuitJsonToGerberFiles([frame(3, -1), frame(3, 1)])
    // Each frame has a bar inside the other's hole. Neither draw order
    // preserves both if the two holes are cleared independently.
    expect(await samplePaste(files[`${name}.gbr`], [-1.5, 0, 1.5])).toEqual([
      255, 0, 255,
    ])
  })
}
