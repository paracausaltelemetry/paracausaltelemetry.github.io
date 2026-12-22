// The test lab: runs the player's script on an input they chose, and compares
// it with what the reference solution does with the same input.
import { firstDifference, gradeCase, normalise, runCase } from "./check.js?v=bp10";

export function gradeLab(level, code, testCase) {
  const reference = runCase(level, level.solution, testCase);
  const expectFiles = Object.fromEntries(Object.keys(level.cases[0].expectFiles || {}).map((path) => [path, normalise(reference.vfs.read(path) ?? "")]));
  const result = gradeCase(level, code, { ...testCase, expect: normalise(reference.stdout), exit: reference.exit, expectFiles });
  // Input the reference cannot handle either says nothing about the player's script.
  return { ...result, referenceFailed: Boolean(reference.error) };
}

// Each file a script should have changed, with the first line that is wrong.
export const withDifferences = (fileDiffs) => fileDiffs.map((d) => ({ ...d, difference: firstDifference(d.expected, d.got ?? "") }));
