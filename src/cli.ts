#!/usr/bin/env node

import { program } from "commander"
import { readFile } from "node:fs/promises"
import { createWriteStream, statSync } from "node:fs"
import { basename, dirname, join, resolve } from "node:path"
import { pipeline } from "node:stream/promises"
import archiver from "archiver"
import { convertCircuitJsonToGerberFiles } from "./"

function outputMatchesInput(input: string, output: string): boolean {
  if (resolve(output) === resolve(input)) return true

  // Different paths can name one file, including through a linked directory.
  const target = statSync(output, { bigint: true, throwIfNoEntry: false })
  if (!target) return false
  const source = statSync(input, { bigint: true })
  return source.dev === target.dev && source.ino === target.ino
}

program
  .name("circuit-to-gerber")
  .description("Convert circuit JSON files to Gerber/Excellon files")
  .argument("<input>", "Input circuit JSON file (*.circuit.json)")
  .option(
    "-o, --output <file>",
    "Output ZIP file (defaults to input.gerbers.zip)",
  )
  .action(async (input, options) => {
    try {
      const outputPath =
        options.output ||
        join(
          dirname(input),
          `${basename(input).replace(/(?:\.circuit)?\.json$/i, "")}.gerbers.zip`,
        )
      if (outputMatchesInput(input, outputPath)) {
        throw new Error(
          "output path would overwrite the input file. Use --output to specify a different file.",
        )
      }

      // Read and parse input JSON
      const circuitJson = JSON.parse(await readFile(input, "utf8"))

      const gerberFiles = convertCircuitJsonToGerberFiles(circuitJson)

      // Create output ZIP file
      const output = createWriteStream(outputPath)
      const archive = archiver("zip", { zlib: { level: 9 } })

      for (const [filename, content] of Object.entries(gerberFiles)) {
        archive.append(content, { name: filename })
      }

      await Promise.all([pipeline(archive, output), archive.finalize()])

      console.log(`Created ${outputPath}`)
    } catch (err) {
      console.error("Error:", (err as Error).message)
      process.exit(1)
    }
  })

program.parse()
