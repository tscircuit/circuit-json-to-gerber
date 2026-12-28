# Board thickness in the Gerber ZIP

The left panel renders the board and hole from [Circuit JSON](board.circuit.json).
The right panel reads the converter CLI's ZIP. The job file now carries
the input thickness of 0.8 mm in `GeneralSpecs.BoardThickness`.

![Four-layer board and the 13 ZIP entries including the 0.8 mm job file](../../__snapshots__/board-thickness.snap.svg)

Run `bun test tests/cli-output-path.test.ts -t "four-layer board"` to check
the visual and textual snapshots. This test runs offline.

## Separate JLCPCB quote comparison

The quote experiment used the original `tsci export` ZIP for this minimal
board and a copy with only `Gerber_job.gbrjob` added. That file specified
`GeneralSpecs.BoardThickness` of 0.8 mm. The CLI snapshot above covers the
converter alone. The upload ZIPs also contained assembly CSVs.

| Without a job file | With the 0.8 mm job file |
| --- | --- |
| [![JLCPCB selected 1.6 mm without a job file](jlc-without-job.png)](jlc-without-job.png) | [![JLCPCB selected 1.6 mm with a job file](jlc-with-job.png)](jlc-with-job.png) |

These separate fresh sessions produced byte-identical screenshots. Both detected
four layers and 30 × 40 mm, with **1.6 mm** selected. Adding the job file did
not change that selection in this experiment. Verify the thickness manually.
