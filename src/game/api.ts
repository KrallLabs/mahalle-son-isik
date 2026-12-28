const PLAYER_STORAGE_KEY = 'mahalle_son_isik_player_id';

export interface ApiResult<T> {
  ok: boolean;
  data: T | null;
  error: string | null;
}

function getOrCreatePlayerId(): string {
  try {
    const existing = window.localStorage.getItem(PLAYER_STORAGE_KEY);
    if (existing && existing.trim().length > 0) return existing;
    const generated = `oyuncu_${crypto.randomUUID().slice(0, 8)}`;
    window.localStorage.setItem(PLAYER_STORAGE_KEY, generated);
    return generated;
  } catch (err) {
    console.warn('[api] localStorage unavailable, using session player ID:', err);
    return `oyuncu_${Math.random().toString(36).slice(2, 10)}`;
  }
}

export async function startBackendRun(): Promise<ApiResult<string>> {
  try {
    const res = await fetch('/api/runs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        player_id: getOrCreatePlayerId(),
        district_id: 'sahil_sokak_01',
      }),
    });
    if (!res.ok) {
      const msg = `Run başlatılamadı (HTTP ${res.status})`;
      console.warn('[api]', msg);
      return { ok: false, data: null, error: msg };
    }
    const data = (await res.json()) as { run?: { run_id?: string } };
    const runId = data.run?.run_id ?? null;
    if (!runId) {
      console.warn('[api] /api/runs yanıtında run_id bulunamadı');
      return { ok: false, data: null, error: 'Sunucu run_id döndürmedi' };
    }
    return { ok: true, data: runId, error: null };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Ağ bağlantısı hatası';
    console.warn('[api] startBackendRun başarısız:', msg);
    return { ok: false, data: null, error: msg };
  }
}

export async function recordBackendCheckpoint(
  runId: string | null,
  seq: number,
  nodeId: string,
  label: string,
): Promise<ApiResult<boolean>> {
  if (!runId) {
    return { ok: false, data: false, error: 'Aktif run_id yok' };
  }
  try {
    const res = await fetch(`/api/runs/${encodeURIComponent(runId)}/checkpoints`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        seq,
        payload: { node_id: nodeId, label },
      }),
    });
    if (!res.ok) {
      const msg = `Checkpoint kaydedilemedi (seq=${seq}, HTTP ${res.status})`;
      console.warn('[api]', msg);
      return { ok: false, data: false, error: msg };
    }
    return { ok: true, data: true, error: null };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Ağ bağlantısı hatası';
    console.warn('[api] recordBackendCheckpoint başarısız:', msg);
    return { ok: false, data: false, error: msg };
  }
}

export async function recordBackendEvent(
  runId: string | null,
  eventId: string,
  eventType: string,
  payload: Record<string, unknown> = {},
): Promise<ApiResult<boolean>> {
  if (!runId) {
    return { ok: false, data: false, error: 'Aktif run_id yok' };
  }
  try {
    const res = await fetch(`/api/runs/${encodeURIComponent(runId)}/events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        event_id: eventId,
        event_type: eventType,
        payload,
      }),
    });
    if (!res.ok) {
      const msg = `Olay kaydedilemedi (${eventType}, HTTP ${res.status})`;
      console.warn('[api]', msg);
      return { ok: false, data: false, error: msg };
    }
    return { ok: true, data: true, error: null };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Ağ bağlantısı hatası';
    console.warn('[api] recordBackendEvent başarısız:', msg);
    return { ok: false, data: false, error: msg };
  }
}

export async function finishBackendRun(
  runId: string | null,
  finishRequestId: string,
): Promise<ApiResult<boolean>> {
  if (!runId) {
    return { ok: false, data: false, error: 'Aktif run_id yok' };
  }
  try {
    const res = await fetch(`/api/runs/${encodeURIComponent(runId)}/finish`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        finish_request_id: finishRequestId,
        outcome: 'EXTRACTED',
      }),
    });
    if (!res.ok) {
      const msg = `Run tamamlanamadı (HTTP ${res.status})`;
      console.warn('[api]', msg);
      return { ok: false, data: false, error: msg };
    }
    return { ok: true, data: true, error: null };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Ağ bağlantısı hatası';
    console.warn('[api] finishBackendRun başarısız:', msg);
    return { ok: false, data: false, error: msg };
  }
}
