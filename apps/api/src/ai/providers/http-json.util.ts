// Small fetch helpers shared by every AI provider. The gateway passes a hard
// timeout and an abort signal (client disconnect / cancellation); both are
// linked here so a slow upstream can never hang a request and a cancelled
// request stops the paid provider call immediately.

export interface LinkedAbort {
  signal: AbortSignal;
  clear: () => void;
}

export function linkedSignal(timeoutMs: number, external?: AbortSignal): LinkedAbort {
  const controller = new AbortController();
  const onAbort = () => controller.abort(external?.reason);
  if (external) {
    if (external.aborted) controller.abort(external.reason);
    else external.addEventListener('abort', onAbort, { once: true });
  }
  const timer = setTimeout(() => controller.abort(new Error('AI request timed out')), timeoutMs);
  // Never keep the event loop alive just for a timeout timer.
  if (typeof timer === 'object' && 'unref' in timer) timer.unref();
  return {
    signal: controller.signal,
    clear: () => {
      clearTimeout(timer);
      external?.removeEventListener('abort', onAbort);
    },
  };
}

export async function postJson(
  url: string,
  init: RequestInit,
  timeoutMs = 20000,
  signal?: AbortSignal,
) {
  const linked = linkedSignal(timeoutMs, signal);
  try {
    const res = await fetch(url, { ...init, signal: linked.signal });
    const raw = await res.text();
    let json: any = null;
    try { json = raw ? JSON.parse(raw) : null; } catch { json = null; }
    return { ok: res.ok, status: res.status, raw, json };
  } finally {
    linked.clear();
  }
}

/**
 * Yields the payload of each `data:` line in a server-sent-events response.
 * Used by the streaming providers; tolerant of CRLF and multi-line chunks.
 */
export async function* readSseData(res: Response): AsyncGenerator<string> {
  if (!res.body) return;
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let idx: number;
      // SSE lines end with \n or \r\n.
      while ((idx = buffer.search(/\r?\n/)) !== -1) {
        const line = buffer.slice(0, idx);
        buffer = buffer.slice(idx + (buffer[idx] === '\r' ? 2 : 1));
        const trimmed = line.trimStart();
        if (trimmed.startsWith('data:')) yield trimmed.slice(5).trim();
      }
    }
    const tail = buffer.trim();
    if (tail.startsWith('data:')) yield tail.slice(5).trim();
  } finally {
    reader.releaseLock();
  }
}

export function extractJsonObject(text: string): any {
  const cleaned = text.trim().replace(/^```(json)?/i, '').replace(/```$/i, '').trim();
  try { return JSON.parse(cleaned); } catch {
    const m = cleaned.match(/\{[\s\S]*\}/);
    if (m) return JSON.parse(m[0]);
    throw new Error('Invalid JSON response');
  }
}
