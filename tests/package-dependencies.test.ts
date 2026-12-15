import { expect, test } from "bun:test"
import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import packageJson from "../package.json"

const collectTsFiles = (dir: string): string[] => {
  const results: string[] = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const fullPath = join(dir, entry.name)
    if (entry.isDirectory()) {
      results.push(...collectTsFiles(fullPath))
    } else if (entry.isFile() && /\.tsx?$/.test(entry.name)) {
      results.push(fullPath)
    }
  }
  return results
}

test("package does not require tscircuit as a peer or runtime dependency", () => {
  expect(packageJson.peerDependencies).not.toHaveProperty("tscircuit")
  expect(packageJson.dependencies).not.toHaveProperty("tscircuit")
  expect(packageJson.dependencies).toHaveProperty("@tscircuit/math-utils")

  const srcDir = join(import.meta.dir, "..", "src")
  for (const file of collectTsFiles(srcDir)) {
    const content = readFileSync(file, "utf8")
    expect(content).not.toMatch(/from\s+["']tscircuit(?:\/|["'])/)
    expect(content).not.toMatch(/require\(\s*["']tscircuit(?:\/|["'])/)
  }
})
