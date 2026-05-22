/**
 * StableBrowse API client — submits browser tasks for scraping,
 * LinkedIn navigation, social media extraction, etc.
 *
 * Two modes:
 *   1. Cloud API (STABLEBROWSE_API_URL + STABLEBROWSE_API_KEY) — POST /v1/tasks
 *   2. Local service (STABLEBROWSE_LOCAL_URL) — direct browser control
 */
import type { StableBrowseTask } from "../types/index.js";

const POLL_INTERVAL = 3000;
const MAX_POLL = 120_000;

function getCloudConfig() {
  const url = process.env.STABLEBROWSE_API_URL;
  const key = process.env.STABLEBROWSE_API_KEY;
  if (!url || !key) return null;
  return { url: url.replace(/\/$/, ""), key };
}

function getLocalUrl(): string {
  return (process.env.STABLEBROWSE_LOCAL_URL ?? "http://localhost:18989").replace(/\/$/, "");
}

// ── Cloud API ───────────────────────────────────────────────────────────────

export async function submitTask(
  prompt: string,
  opts?: { startUrl?: string; sessionId?: string; maxSteps?: number },
): Promise<StableBrowseTask> {
  const cloud = getCloudConfig();
  if (!cloud) throw new Error("STABLEBROWSE_API_URL and STABLEBROWSE_API_KEY required");

  const res = await fetch(`${cloud.url}/v1/tasks`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${cloud.key}`,
    },
    body: JSON.stringify({
      task: prompt,
      startUrl: opts?.startUrl,
      sessionId: opts?.sessionId,
      maxSteps: opts?.maxSteps ?? 40,
    }),
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`submit-task failed (${res.status}): ${err.slice(0, 300)}`);
  }

  const data = (await res.json()) as { taskId: string; sessionId?: string };
  return { taskId: data.taskId, status: "pending" };
}

export async function getTask(taskId: string): Promise<StableBrowseTask> {
  const cloud = getCloudConfig();
  if (!cloud) throw new Error("STABLEBROWSE_API_URL and STABLEBROWSE_API_KEY required");

  const res = await fetch(`${cloud.url}/v1/tasks/${taskId}`, {
    headers: { Authorization: `Bearer ${cloud.key}` },
  });

  if (!res.ok) throw new Error(`get-task failed (${res.status})`);
  return (await res.json()) as StableBrowseTask;
}

export async function runTaskAndWait(
  prompt: string,
  opts?: { startUrl?: string; sessionId?: string; maxSteps?: number; timeoutMs?: number },
): Promise<StableBrowseTask> {
  const task = await submitTask(prompt, opts);
  const deadline = Date.now() + (opts?.timeoutMs ?? MAX_POLL);

  while (Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, POLL_INTERVAL));
    const updated = await getTask(task.taskId);
    if (updated.status === "completed" || updated.status === "failed") {
      return updated;
    }
  }

  return { ...task, status: "failed", error: "Timed out waiting for task completion" };
}

// ── Local Service ───────────────────────────────────────────────────────────

export async function localNavigate(url: string): Promise<{ targetId: string; title: string; url: string }> {
  const base = getLocalUrl();
  const res = await fetch(`${base}/tabs/open`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url }),
  });
  if (!res.ok) throw new Error(`localNavigate failed: ${res.status}`);
  return (await res.json()) as any;
}

export async function localSnapshot(targetId?: string): Promise<{ snapshot: string; url: string }> {
  const base = getLocalUrl();
  const q = targetId ? `?targetId=${encodeURIComponent(targetId)}` : "";
  const res = await fetch(`${base}/snapshot${q}`);
  if (!res.ok) throw new Error(`localSnapshot failed: ${res.status}`);
  return (await res.json()) as any;
}

export async function localRunAgent(
  prompt: string,
  startUrl: string,
): Promise<{ status: string; result?: string; error?: string }> {
  const base = getLocalUrl();
  const res = await fetch(`${base}/agent/run`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ task: prompt, startUrl, maxSteps: 40 }),
    signal: AbortSignal.timeout(300_000),
  });
  if (!res.ok) throw new Error(`localRunAgent failed: ${res.status}`);
  return (await res.json()) as any;
}
