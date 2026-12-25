export type Answer = number | number[];
export const scale = ["1", "2", "3", "4", "5"];
export function valid(kind: string, a: Answer) {
  const index = (v: number) => Number.isInteger(v) && v >= 0 && v < 3;
  if (kind === "multi")
    return (
      Array.isArray(a) &&
      a.length > 0 &&
      a.every(index) &&
      new Set(a).size === a.length
    );
  if (typeof a !== "number") return false;
  return kind === "scale"
    ? Number.isInteger(a) && a >= 0 && a < 5
    : kind === "single" && index(a);
}
export function agreement(key: Answer, a: Answer, kind = "single") {
  if (kind === "scale") return 1 - Math.abs(Number(key) - Number(a)) / 4;
  if (Array.isArray(key) && Array.isArray(a))
    return (
      key.filter((v) => a.includes(v)).length / new Set([...key, ...a]).size
    );
  return Number(key === a);
}
export function display(options: string[], a: Answer) {
  return (Array.isArray(a) ? a : [a]).map((i) => options[i]).join(", ");
}
export function toggleChoice(list: number[], i: number) {
  return list.includes(i) ? list.filter((v) => v !== i) : [...list, i].sort();
}
export const themes = ["Rose", "Sage", "Lavender"];
export const slugPattern = /^[a-z0-9][a-z0-9-]{2,39}$/;
