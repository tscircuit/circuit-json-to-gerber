import { expect, test } from "bun:test"
import { board, rectangle } from "../fixtures/pcb-stiffeners"
import { convertCircuitJsonToGerberFiles } from "../../src"

test("exports the issue's bottom polyimide stiffener as a closed outline file", () => {
  const files = convertCircuitJsonToGerberFiles([board, rectangle])
  const stiffenerFile = files["B_Stiffener_polyimide.gbr"]

  expect(stiffenerFile).toContain("%TF.FileFunction,Other,Stiffener,Bot*%")
  expect(stiffenerFile).toContain("%TF.FilePolarity,Positive*%")
  expect(stiffenerFile).toContain("G04 Stiffener material: polyimide*")
  expect(stiffenerFile).toContain("G04 Stiffener thickness: 0.2 mm*")
  expect(stiffenerFile).toContain("%ADD10C,0.050000*%")
  expect(stiffenerFile).toContain(
    [
      "X-01000000Y-06000000D02*",
      "X001000000Y-06000000D01*",
      "X001000000Y-08000000D01*",
      "X-01000000Y-08000000D01*",
      "X-01000000Y-06000000D01*",
    ].join("\n"),
  )
  expect(stiffenerFile.endsWith("M02*")).toBe(true)
})

test("does not emit empty stiffener Gerber layers for degenerate outlines or non-positive rects", () => {
  const files = convertCircuitJsonToGerberFiles([
    board,
    {
      ...rectangle,
      pcb_stiffener_id: "stiffener_degenerate_poly",
      shape: "polygon",
      outline: [
        { x: 0, y: 0 },
        { x: 1, y: 0 },
      ],
    } as any,
    {
      ...rectangle,
      pcb_stiffener_id: "stiffener_zero_rect",
      material: "fr4",
      width: 0,
      height: 2,
    },
  ])

  expect(files["B_Stiffener_polyimide.gbr"]).toBeUndefined()
  expect(files["B_Stiffener_fr4.gbr"]).toBeUndefined()
})
