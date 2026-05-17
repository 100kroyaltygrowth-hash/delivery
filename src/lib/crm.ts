import type { Lead } from "./types";

const WEBHOOK_URL = import.meta.env.VITE_CRM_WEBHOOK_URL as string | undefined;

export async function sendLeadToCRM(lead: Lead, context: Record<string, unknown> = {}) {
  if (!WEBHOOK_URL) {
    console.info("[CRM] No webhook configured; skipping.", { lead, context });
    return { skipped: true } as const;
  }
  try {
    const resp = await fetch(WEBHOOK_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        event: "lead.captured",
        timestamp: Date.now(),
        lead,
        context,
        source: "cafe-delivery",
      }),
      mode: "cors",
    });
    return { ok: resp.ok } as const;
  } catch (err) {
    console.warn("[CRM] Failed to send lead webhook", err);
    return { ok: false, error: String(err) } as const;
  }
}
