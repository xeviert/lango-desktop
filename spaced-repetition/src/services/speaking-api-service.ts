import config from '../config';
import type {
  SpeakingHeadResponse,
  SpeakingDoneResponse,
  SpeakingAttemptResponse,
  SpeakingProgress,
  ModelStatusResponse,
} from '../../../shared/types';

const base = `${config.API_ENDPOINT}/speaking`;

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

const SpeakingApiService = {
  getHead: () => request<SpeakingHeadResponse | SpeakingDoneResponse>('/head'),

  submitAttempt: (id: number, audio: Float32Array) =>
    request<SpeakingAttemptResponse>(`/attempt?id=${id}`, {
      method: 'POST',
      headers: { 'content-type': 'application/octet-stream' },
      body: new Blob([audio as Float32Array<ArrayBuffer>]),
    }),

  override: (id: number) => postJson<SpeakingProgress & { justLearned: boolean }>('/override', { id }),
  skip: (id: number) => postJson<void>('/skip', { id }),
  reset: () => postJson<void>('/reset'),

  getModelStatus: () => request<ModelStatusResponse>('/model'),
  loadModel: () => postJson<ModelStatusResponse>('/model/load'),
};

export default SpeakingApiService;
