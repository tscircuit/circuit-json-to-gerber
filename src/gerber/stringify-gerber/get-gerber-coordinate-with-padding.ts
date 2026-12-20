/**
 * Retrieves the Gerber coordinate with padding.
 *
 * Example Gerber coordinate strings:
 * full string: X110550000Y-85000000D03*
 * formatted coordinate for X: 110550000
 *
 * Example inputs/outputs:
 * input: 110.55
 * output: 110550000
 *
 * @param coordinate_mm - The coordinate value in millimeters.
 * @returns The Gerber coordinate with padding.
 */
export const getGerberCoordinateWithPadding = (
  coordinate_mm: number,
): string => {
  if (!Number.isFinite(coordinate_mm)) {
    throw new RangeError(
      `Gerber coordinate must be finite, got ${coordinate_mm}`,
    )
  }
  const rounded_um = Math.round(coordinate_mm * 1000000)
  const isNegative = rounded_um < 0
  let coordinate_str = isNegative ? `${rounded_um}` : `${Math.abs(rounded_um)}`
  // add left padding
  while (coordinate_str.length < 9) {
    if (isNegative) {
      coordinate_str = `-0${coordinate_str.slice(1)}`
    } else {
      coordinate_str = `0${coordinate_str}`
    }
  }
  return coordinate_str
}
