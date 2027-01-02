import type { AnyCircuitElement } from "circuit-json"
import {
  convertCircuitJsonToExcellonDrillCommandLayers,
  stringifyExcellonDrill,
} from "./excellon-drill"
import { stringifyGerberCommandLayers } from "./gerber"
import { buildGerberLayers } from "./gerber/convert-soup-to-gerber-commands"

export type GerberFileMap = Record<string, string>

/**
 * Converts Circuit JSON into a complete, filesystem-neutral set of Gerber and
 * Excellon files. Consumers can write this map to disk, a ZIP archive, or any
 * other storage implementation without reproducing conversion options.
 */
export const convertCircuitJsonToGerberFiles = (
  circuitJson: AnyCircuitElement[],
  options: { flip_y_axis?: boolean } = {},
): GerberFileMap => {
  const { flip_y_axis = false } = options
  const { layers, layerCount, size } = buildGerberLayers(circuitJson, {
    flip_y_axis,
  })
  const gerberFiles = Object.fromEntries(
    Object.entries(stringifyGerberCommandLayers(layers)).map(
      ([layerName, contents]) => [`${layerName}.gbr`, contents],
    ),
  )
  const drillCommandLayers = convertCircuitJsonToExcellonDrillCommandLayers({
    circuitJson,
    flip_y_axis,
  })
  const drillFiles = Object.fromEntries(
    Object.entries(drillCommandLayers).map(([fileName, commands]) => [
      fileName,
      stringifyExcellonDrill(commands),
    ]),
  )

  const files: GerberFileMap = { ...gerberFiles, ...drillFiles }
  const boards = circuitJson.filter((element) => element.type === "pcb_board")
  const thickness = boards[0]?.thickness
  // BoardThickness applies to the entire job, including every board on a panel.
  if (
    typeof thickness === "number" &&
    Number.isFinite(thickness) &&
    thickness > 0 &&
    boards.every((board) => board.thickness === thickness)
  ) {
    files["Gerber_job.gbrjob"] = JSON.stringify(
      {
        GeneralSpecs: {
          BoardThickness: thickness,
          Size: size,
          // Do not advertise a single stackup for inconsistent board inputs.
          LayerNumber:
            Number.isInteger(layerCount) &&
            boards.every((board) => board.num_layers === layerCount)
              ? layerCount
              : undefined,
        },
      },
      null,
      2,
    )
  }
  return files
}
