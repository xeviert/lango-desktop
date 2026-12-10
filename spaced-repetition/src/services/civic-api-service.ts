import config from '../config';
import type { CivicHeadResponse, CivicDoneResponse, CivicAnswerResponse } from '../../../shared/types';

const base = `${config.API_ENDPOINT}/civic`;

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${base}${path}`, init);
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || `Request failed (${res.status})`);
  }
  return res.status === 204 ? (undefined as T) : res.json();
}

function postJson<T>(path: string, body?: unknown): Promise<T> {
  return request<T>(path, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

const CivicApiService = {
  getHead: () => request<CivicHeadResponse | CivicDoneResponse>('/head'),
  answer: (id: number, choice: string) => postJson<CivicAnswerResponse>('/answer', { id, choice }),
  reset: () => postJson<void>('/reset'),
};

export default CivicApiService;
