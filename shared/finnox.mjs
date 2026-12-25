import { normalizeFinnox } from "./domain.mjs";

// Only the attachment is analyzed. Diary text and self-reports are not parameters.
export function analysisParams() {
  return {
    language: "zh",
    fields: JSON.stringify({
      topics: "list:内容中明确出现的话题，用简短主题标签表示",
      mentioned_events:
        "list:用具体短句概括内容中的关键事件，不补充未出现的情境，不推断因果；无则返回无法判断",
      expressed_needs: "list:内容中明确表达的需要，未表达则返回无法判断",
      attempted_actions: "list:内容中明确提到已尝试的做法，不推断效果；无则返回无法判断",
      reflection_question:
        "围绕内容中尚未说清的一件事，给出一个可继续记录的问题，不预设感受；无依据则返回无法判断",
    }),
  };
}

export function readTask(task) {
  if (task.status === "completed")
    return { status: "completed", result: normalizeFinnox(task.result) };
  if (["failed", "not_executed"].includes(task.status))
    return {
      status: "failed",
      terminal: true,
      error: `分析未完成（${task.error?.code || task.status}），可以重新分析。`,
    };
  if (!["queued", "processing"].includes(task.status))
    throw new Error("服务繁忙，请稍后再试");
  return { status: task.status };
}
