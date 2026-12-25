import type { Analysis } from "../mobile/src/types";
export function analysisParams(): Record<string, string>;
export function readTask(task: unknown):
  | { status: "completed"; result: Analysis }
  | { status: "failed"; error: string; terminal: true }
  | { status: "queued" | "processing" };
