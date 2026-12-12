import { expect, test } from "bun:test"
import type { AnyCircuitElement } from "circuit-json"
import { convertSoupToGerberCommands } from "src/gerber/convert-soup-to-gerber-commands"
import { stringifyGerberCommandLayers } from "src/gerber/stringify-gerber"

const circuitJson = [
  {
    type: "pcb_board",
    pcb_board_id: "pcb_board_0",
    center: { x: 0, y: 0 },
    width: 24,
    height: 12,
    num_layers: 2,
  },
  {
    type: "pcb_silkscreen_text",
    pcb_silkscreen_text_id: "silk_multiline_text",
    text: "REV A\n2026\nMIT",
    font: "tscircuit2024",
    font_size: 2,
    layer: "top",
    anchor_position: { x: 0, y: 3 },
    anchor_alignment: "center",
  } as AnyCircuitElement,
] as AnyCircuitElement[]

/** Y of every stroke endpoint plotted on a layer, in mm. */
const getPlottedYs = (gerber: string) =>
  [...gerber.matchAll(/^X-?\d+Y(-?\d+)D0[12]\*$/gm)].map(
    (match) => Number(match[1]) / 1e6,
  )

test("silkscreen text with line breaks is plotted on separate lines", async () => {
  const gerberOutput = stringifyGerberCommandLayers(
    convertSoupToGerberCommands(circuitJson),
  )

  await expect(gerberOutput).toMatchCircuitJsonPcbAndGerberSnapshot(
    import.meta.path,
    "multiline-silkscreen-text-repro",
    circuitJson,
    ["F_SilkScreen"],
    {
      colors: {
        F_SilkScreen: "#f3f3f3",
      },
      backgroundColor: "#111111",
    },
  )

  // Three lines at a 2mm pitch span about 4mm more than one line of
  // 1.4mm tall capitals, so the strokes must cover well over one line.
  const ys = getPlottedYs(gerberOutput.F_SilkScreen)
  expect(ys.length).toBeGreaterThan(0)
  expect(Math.max(...ys) - Math.min(...ys)).toBeGreaterThan(4)

  // Each line is centered on the anchor, so no stroke may run wider than
  // the longest line ("REV A").
  const xs = [
    ...gerberOutput.F_SilkScreen.matchAll(/^X(-?\d+)Y-?\d+D0[12]\*$/gm),
  ].map((match) => Number(match[1]) / 1e6)
  expect(Math.max(...xs) - Math.min(...xs)).toBeLessThan(8)
})

test("multi-line knockout text clears a box around every line", () => {
  const gerberOutput = stringifyGerberCommandLayers(
    convertSoupToGerberCommands([
      circuitJson[0],
      {
        ...circuitJson[1],
        is_knockout: true,
        knockout_padding: { left: 0.5, right: 0.5, top: 0.5, bottom: 0.5 },
      } as AnyCircuitElement,
    ]),
  )

  const [knockoutRegion] =
    gerberOutput.F_SilkScreen.match(/G36\*[\s\S]*?G37\*/)!
  const ys = getPlottedYs(knockoutRegion)
  // Two extra lines at a 2mm pitch, 1.4mm capitals, 0.5mm padding each side.
  expect(Math.max(...ys) - Math.min(...ys)).toBeCloseTo(4 + 1.4 + 1, 5)
})
