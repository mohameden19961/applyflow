/** Whole-number axis ticks from 0 up to a round number at or above `max`. */
export function axisTicks(max: number, targetSteps = 4): number[] {
  const rough = Math.max(1, max / targetSteps);
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 5, 10].map((factor) => factor * magnitude).find((size) => size >= rough) ?? 1;
  const count = Math.max(1, Math.ceil(max / step));
  return Array.from({ length: count + 1 }, (_, index) => index * step);
}
