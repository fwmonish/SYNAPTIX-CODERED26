import type {
  HealthResponse,
  IngestRequest,
  KnowledgeGraph,
  PathRequest,
  PathResponse,
} from '../types/graph';

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? '';

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
    ...init,
  });

  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`API ${response.status}: ${detail || response.statusText}`);
  }

  return (await response.json()) as T;
}

export interface SampleSummary {
  id: string;
  title: string;
  preview: string;
}

export function fetchHealth(): Promise<HealthResponse> {
  return requestJson<HealthResponse>('/api/health');
}

export function fetchSamplesList(): Promise<SampleSummary[]> {
  return requestJson<SampleSummary[]>('/api/samples');
}

export function fetchSampleGraph(sampleKey = 'computing_pioneers'): Promise<KnowledgeGraph> {
  return requestJson<KnowledgeGraph>(`/api/samples/${encodeURIComponent(sampleKey)}`);
}

export function ingestText(payload: IngestRequest): Promise<KnowledgeGraph> {
  return requestJson<KnowledgeGraph>('/api/ingest', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function ingestPdfFile(
  file: File,
  options?: { title?: string; maxEntities?: number; includeCooccurrence?: boolean },
): Promise<KnowledgeGraph> {
  const formData = new FormData();
  formData.append('file', file);
  if (options?.title) formData.append('title', options.title);
  if (options?.maxEntities !== undefined) {
    formData.append('maxEntities', String(options.maxEntities));
  }
  if (options?.includeCooccurrence !== undefined) {
    formData.append('includeCooccurrence', String(options.includeCooccurrence));
  }

  const response = await fetch(`${API_BASE}/api/ingest/pdf`, {
    method: 'POST',
    body: formData,
  });

  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`API ${response.status}: ${detail || response.statusText}`);
  }

  return (await response.json()) as KnowledgeGraph;
}

export function computeShortestPath(payload: PathRequest): Promise<PathResponse> {
  return requestJson<PathResponse>('/api/path', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}
