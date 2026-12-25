/**
 * A number, already in words, with its unit as Turkish writes it: "12,5 ppm", but "%9,4" and
 * "-%1,2" (a per cent sign stands before the number, after its sign, unspaced); the number alone
 * without a unit.
 */
const withUnit = (number: string, unit: string | undefined): string => {
  if (unit === undefined || unit === "") return number;
  return unit === "%"
    ? number.replace(/^[+\-−]?/u, (sign) => `${sign}%`)
    : `${number} ${unit}`;
};

export default withUnit;
