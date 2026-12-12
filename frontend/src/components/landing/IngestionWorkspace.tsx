import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Database,
  FileText,
  FileUp,
  Loader2,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { OFFLINE_SAMPLE_GRAPH } from '../../data/sampleGraph';
import {
  fetchSampleGraph,
  fetchSamplesList,
  ingestPdfFile,
  ingestText,
  type SampleSummary,
} from '../../services/api';
import { useGraphStore } from '../../store/useGraphStore';

type InputTab = 'paste' | 'upload' | 'samples';

const MAX_TEXT_CHARS = 50_000;
const MAX_PDF_BYTES = 15 * 1024 * 1024;
const ALLOWED_EXTENSIONS = ['.txt', '.md', '.pdf'] as const;

const EXAMPLE_PASSAGE = {
  title: 'AI Hardware & Research Ecosystem',
  text:
    'NVIDIA designed Blackwell GPUs in California for artificial intelligence systems. ' +
    'TSMC manufactures advanced semiconductors for NVIDIA and Apple in Taiwan. ' +
    'OpenAI partnered with Microsoft to deploy neural networks across global cloud regions. ' +
    'Stanford University and MIT published foundational research in computer science and machine learning.',
};

interface UploadedDocState {
  file: File;
  kind: 'text' | 'pdf';
  extractedText?: string;
  sizeLabel: string;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

function estimateSentences(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  const matches = trimmed.match(/[.!?]+(?:\s|$)/g);
  return Math.max(1, matches ? matches.length : 1);
}

function extractApiError(err: unknown): string {
  if (!(err instanceof Error)) return 'An unexpected error occurred during ingestion.';
  const raw = err.message;
  const jsonStart = raw.indexOf('{');
  if (jsonStart !== -1) {
    try {
      const parsed = JSON.parse(raw.slice(jsonStart)) as { detail?: string };
      if (parsed.detail) return parsed.detail;
    } catch {
      // Fall through to raw message
    }
  }
  return raw;
}

function isBackendUnavailableError(err: unknown): boolean {
  if (!(err instanceof Error)) return false;
  const msg = err.message;
  // Never treat client validation or rate-limit responses as backend-offline
  if (/^API (?:400|404|413|422|429):/.test(msg)) return false;
  // Network-level fetch failure (backend unreachable / connection refused)
  if (
    err instanceof TypeError ||
    /failed to fetch|networkerror|load failed|network request failed/i.test(msg)
  ) {
    return true;
  }
  // Reverse-proxy / gateway unavailable or Vite dev proxy 500 when :8000 is down
  if (/^API (?:502|503|504):/.test(msg)) return true;
  if (/^API 500:\s*(?:Internal Server Error)?$/i.test(msg)) return true;
  return false;
}

export function IngestionWorkspace() {
  const backendOnline = useGraphStore((s) => s.backendOnline);
  const isLoading = useGraphStore((s) => s.isLoading);
  const error = useGraphStore((s) => s.error);
  const setHealth = useGraphStore((s) => s.setHealth);
  const setLoading = useGraphStore((s) => s.setLoading);
  const setError = useGraphStore((s) => s.setError);
  const loadGraph = useGraphStore((s) => s.loadGraph);
  const setScreen = useGraphStore((s) => s.setScreen);

  const [activeTab, setActiveTab] = useState<InputTab>('paste');
  const [title, setTitle] = useState('');
  const [pastedText, setPastedText] = useState('');
  const [uploadedDoc, setUploadedDoc] = useState<UploadedDocState | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const [maxEntities, setMaxEntities] = useState(60);
  const [includeCooccurrence, setIncludeCooccurrence] = useState(true);

  const [samples, setSamples] = useState<SampleSummary[]>([]);
  const [selectedSampleId, setSelectedSampleId] = useState<string>('computing_pioneers');
  const [loadingSamples, setLoadingSamples] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let active = true;
    async function loadSamples() {
      setLoadingSamples(true);
      try {
        const list = await fetchSamplesList();
        if (!active) return;
        setSamples(list);
        if (list.length > 0 && !list.some((s) => s.id === selectedSampleId)) {
          setSelectedSampleId(list[0].id);
        }
      } catch {
        if (!active) return;
        setSamples([
          {
            id: 'computing_pioneers',
            title: `${OFFLINE_SAMPLE_GRAPH.title} (Offline Fallback)`,
            preview: OFFLINE_SAMPLE_GRAPH.sources[0].text.slice(0, 160) + '...',
          },
        ]);
      } finally {
        if (active) setLoadingSamples(false);
      }
    }
    void loadSamples();
    return () => {
      active = false;
    };
  }, [backendOnline]);

  const pasteStats = useMemo(
    () => ({
      chars: pastedText.length,
      words: countWords(pastedText),
      sentences: estimateSentences(pastedText),
    }),
    [pastedText],
  );

  const uploadTextStats = useMemo(() => {
    if (!uploadedDoc?.extractedText) return null;
    return {
      chars: uploadedDoc.extractedText.length,
      words: countWords(uploadedDoc.extractedText),
      sentences: estimateSentences(uploadedDoc.extractedText),
    };
  }, [uploadedDoc]);

  async function handleFileSelection(file: File | null) {
    if (!file) return;
    setError(null);

    const lower = file.name.toLowerCase();
    const matchedExt = ALLOWED_EXTENSIONS.find((ext) => lower.endsWith(ext));
    if (!matchedExt) {
      setError(
        `Unsupported file "${file.name}". Please upload a .txt, .md, or .pdf document.`,
      );
      return;
    }

    if (file.size === 0) {
      setError(`"${file.name}" is empty. Please select a file with text content.`);
      return;
    }

    const stem = file.name.replace(/\.[^.]+$/, '');

    if (matchedExt === '.pdf') {
      if (file.size > MAX_PDF_BYTES) {
        setError(`"${file.name}" exceeds the 15 MB PDF limit.`);
        return;
      }
      setUploadedDoc({
        file,
        kind: 'pdf',
        sizeLabel: formatBytes(file.size),
      });
      if (!title.trim()) setTitle(stem);
      return;
    }

    // .txt or .md — read client-side and validate before submission
    try {
      const text = await file.text();
      if (!text.trim()) {
        setError(`"${file.name}" contains only whitespace.`);
        return;
      }
      if (text.length > MAX_TEXT_CHARS) {
        setError(
          `"${file.name}" has ${text.length.toLocaleString()} characters, exceeding the ${MAX_TEXT_CHARS.toLocaleString()} character limit.`,
        );
        return;
      }
      setUploadedDoc({
        file,
        kind: 'text',
        extractedText: text,
        sizeLabel: formatBytes(file.size),
      });
      if (!title.trim()) setTitle(stem);
    } catch {
      setError(`Could not read "${file.name}" as UTF-8 text.`);
    }
  }

  const canSubmit = useMemo(() => {
    if (isLoading) return false;
    if (activeTab === 'paste') {
      const len = pastedText.trim().length;
      return len > 0 && pastedText.length <= MAX_TEXT_CHARS;
    }
    if (activeTab === 'upload') {
      return uploadedDoc !== null;
    }
    return Boolean(selectedSampleId);
  }, [isLoading, activeTab, pastedText, uploadedDoc, selectedSampleId]);

  async function handleGenerate() {
    setError(null);
    setLoading(true);
    try {
      if (activeTab === 'paste') {
        const cleaned = pastedText.trim();
        if (!cleaned) {
          setError('Please enter or paste text before generating a knowledge graph.');
          return;
        }
        const graph = await ingestText({
          title: title.trim() || 'Untitled Intelligence Note',
          text: cleaned,
          maxEntities,
          includeCooccurrence,
        });
        loadGraph(graph, { runChoreography: true });
        setScreen('workspace');
        return;
      }

      if (activeTab === 'upload') {
        if (!uploadedDoc) {
          setError('Please select a .txt, .md, or .pdf file to ingest.');
          return;
        }
        if (uploadedDoc.kind === 'pdf') {
          const graph = await ingestPdfFile(uploadedDoc.file, {
            title: title.trim() || undefined,
            maxEntities,
            includeCooccurrence,
          });
          loadGraph(graph, { runChoreography: true });
          setScreen('workspace');
        } else {
          const graph = await ingestText({
            title:
              title.trim() || uploadedDoc.file.name.replace(/\.[^.]+$/, ''),
            text: uploadedDoc.extractedText ?? '',
            maxEntities,
            includeCooccurrence,
          });
          loadGraph(graph, { runChoreography: true });
          setScreen('workspace');
        }
        return;
      }

      // Samples tab
      try {
        const graph = await fetchSampleGraph(selectedSampleId);
        loadGraph(graph, { runChoreography: true });
        setScreen('workspace');
      } catch (sampleErr) {
        if (!backendOnline && selectedSampleId === 'computing_pioneers') {
          loadGraph(OFFLINE_SAMPLE_GRAPH, { runChoreography: true });
          setScreen('workspace');
        } else {
          throw sampleErr;
        }
      }
    } catch (err) {
      if (isBackendUnavailableError(err)) {
        setHealth(null, false);
      }
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  }

  function handleLoadOfflineFallback() {
    setError(null);
    loadGraph(OFFLINE_SAMPLE_GRAPH, { runChoreography: true });
    setScreen('workspace');
  }

  return (
    <section
      id="ingestion-workspace"
      className="ingest-panel glass-panel-strong"
      aria-label="Document and Text Ingestion Workspace"
    >
      <div className="ingest-header">
        <div>
          <h2 className="ingest-title">Ingestion Console</h2>
          <p className="ingest-subtitle">
            Submit text, upload a document, or launch a curated intelligence corpus.
          </p>
        </div>
        <span className="format-chip">Local NLP · Verifiable</span>
      </div>

      {/* Mode Switcher */}
      <div className="mode-tabs" role="tablist" aria-label="Ingestion source mode">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'paste'}
          className={`mode-tab ${activeTab === 'paste' ? 'active' : ''}`}
          onClick={() => {
            setActiveTab('paste');
            setError(null);
          }}
        >
          <FileText size={15} />
          Paste Text
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'upload'}
          className={`mode-tab ${activeTab === 'upload' ? 'active' : ''}`}
          onClick={() => {
            setActiveTab('upload');
            setError(null);
          }}
        >
          <FileUp size={15} />
          Upload File
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'samples'}
          className={`mode-tab ${activeTab === 'samples' ? 'active' : ''}`}
          onClick={() => {
            setActiveTab('samples');
            setError(null);
          }}
        >
          <Database size={15} />
          Sample Corpus
        </button>
      </div>

      {/* Tab 1: Paste Text */}
      {activeTab === 'paste' && (
        <>
          <div className="field-group">
            <label className="field-label" htmlFor="ingest-title-input">
              <span>Document Title</span>
              <span className="mono-metric">Optional</span>
            </label>
            <input
              id="ingest-title-input"
              type="text"
              className="text-input"
              placeholder="e.g., Semiconductor Supply Chain Briefing"
              maxLength={200}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="ingest-text-area">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
                <span>Source Text</span>
                <button
                  type="button"
                  className="icon-toggle-btn"
                  style={{ padding: '2px 8px', fontSize: 11 }}
                  onClick={() => {
                    setError(null);
                    setTitle(EXAMPLE_PASSAGE.title);
                    setPastedText(EXAMPLE_PASSAGE.text);
                  }}
                >
                  Insert example
                </button>
              </span>
              <span
                className="mono-metric"
                style={{
                  color:
                    pasteStats.chars > MAX_TEXT_CHARS
                      ? 'var(--accent-rose)'
                      : undefined,
                }}
              >
                {pasteStats.chars.toLocaleString()} / {MAX_TEXT_CHARS.toLocaleString()} chars
              </span>
            </label>
            <textarea
              id="ingest-text-area"
              className="text-area"
              placeholder="Paste articles, research notes, intelligence briefs, or historical passages..."
              value={pastedText}
              onChange={(e) => setPastedText(e.target.value)}
            />
          </div>

          <div className="meta-strip">
            <span>
              <strong>{pasteStats.words.toLocaleString()}</strong> words
            </span>
            <span>
              <strong>{pasteStats.sentences}</strong> est. sentences
            </span>
            <span>Pipeline: spaCy NER + Dependency SVO + NetworkX</span>
          </div>
        </>
      )}

      {/* Tab 2: Upload File (.txt, .md, .pdf) */}
      {activeTab === 'upload' && (
        <>
          <div className="field-group">
            <label className="field-label" htmlFor="upload-title-input">
              <span>Document Title Override</span>
              <span className="mono-metric">Defaults to filename</span>
            </label>
            <input
              id="upload-title-input"
              type="text"
              className="text-input"
              placeholder="Leave blank to use filename"
              maxLength={200}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept=".txt,.md,.pdf,text/plain,text/markdown,application/pdf"
            style={{ display: 'none' }}
            onChange={(e) => {
              const file = e.target.files?.[0] ?? null;
              void handleFileSelection(file);
              e.target.value = '';
            }}
          />

          <div
            role="button"
            tabIndex={0}
            className={`dropzone ${isDragging ? 'dragging' : ''}`}
            onClick={() => fileInputRef.current?.click()}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              const file = e.dataTransfer.files?.[0] ?? null;
              void handleFileSelection(file);
            }}
          >
            <div className="dropzone-icon">
              <FileUp size={20} />
            </div>
            <div style={{ fontSize: 14, fontWeight: 500 }}>
              Drop a document here or click to browse
            </div>
            <div className="dropzone-formats">
              <span className="format-chip">.TXT</span>
              <span className="format-chip">.MD</span>
              <span className="format-chip">.PDF (up to 15 MB)</span>
            </div>
          </div>

          {uploadedDoc && (
            <div className="file-card">
              <div className="file-card-top">
                <div className="file-card-name">
                  <FileText size={16} style={{ color: 'var(--accent-cyan)' }} />
                  <span>{uploadedDoc.file.name}</span>
                </div>
                <button
                  type="button"
                  className="icon-toggle-btn"
                  onClick={() => setUploadedDoc(null)}
                  aria-label="Remove uploaded file"
                >
                  <Trash2 size={13} />
                  Clear
                </button>
              </div>
              <div className="meta-strip">
                <span>
                  <strong>{uploadedDoc.sizeLabel}</strong>
                </span>
                <span>
                  Mode:{' '}
                  <strong>
                    {uploadedDoc.kind === 'pdf'
                      ? 'Backend pypdf extraction'
                      : 'Client UTF-8 read'}
                  </strong>
                </span>
                {uploadTextStats && (
                  <>
                    <span>
                      <strong>{uploadTextStats.words.toLocaleString()}</strong> words
                    </span>
                    <span>
                      <strong>{uploadTextStats.chars.toLocaleString()}</strong> chars
                    </span>
                  </>
                )}
              </div>
              {uploadedDoc.extractedText && (
                <div className="file-preview-box">
                  {uploadedDoc.extractedText.slice(0, 420)}
                  {uploadedDoc.extractedText.length > 420 ? '…' : ''}
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* Tab 3: Sample Datasets */}
      {activeTab === 'samples' && (
        <div className="sample-list" role="radiogroup" aria-label="Built-in sample datasets">
          {loadingSamples ? (
            <div className="meta-strip" style={{ padding: '16px 4px' }}>
              <Loader2 size={14} className="spin" />
              <span>Fetching sample datasets from backend…</span>
            </div>
          ) : (
            samples.map((sample) => (
              <button
                key={sample.id}
                type="button"
                role="radio"
                aria-checked={selectedSampleId === sample.id}
                className={`sample-card ${
                  selectedSampleId === sample.id ? 'selected' : ''
                }`}
                onClick={() => setSelectedSampleId(sample.id)}
              >
                <div className="sample-card-head">
                  <span className="sample-card-title">{sample.title}</span>
                  <span className="format-chip">{sample.id}</span>
                </div>
                <p className="sample-card-preview">{sample.preview}</p>
              </button>
            ))
          )}
        </div>
      )}

      {/* Pipeline Parameters (for Paste & Upload) */}
      {activeTab !== 'samples' && (
        <div className="options-row">
          <div className="slider-wrap">
            <label className="field-label" htmlFor="max-entities-slider">
              <span>Max Entities</span>
              <span className="mono-metric">{maxEntities}</span>
            </label>
            <input
              id="max-entities-slider"
              type="range"
              min={5}
              max={150}
              step={5}
              value={maxEntities}
              onChange={(e) => setMaxEntities(Number(e.target.value))}
            />
          </div>

          <label className="checkbox-label">
            <input
              type="checkbox"
              checked={includeCooccurrence}
              onChange={(e) => setIncludeCooccurrence(e.target.checked)}
            />
            <span>Include co-occurrence links</span>
          </label>
        </div>
      )}

      {/* Error State */}
      {error && (
        <div className="error-banner" role="alert">
          <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
            <AlertCircle size={17} style={{ flexShrink: 0, marginTop: 1 }} />
            <span>{error}</span>
          </div>
          {!backendOnline && (
            <button
              type="button"
              className="icon-toggle-btn"
              onClick={handleLoadOfflineFallback}
              style={{ flexShrink: 0 }}
            >
              Offline Sample
            </button>
          )}
        </div>
      )}

      {/* Action Footer */}
      <div className="ingest-footer">
        <span className="mono-metric" style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
          {isLoading
            ? 'Running spaCy NLP & NetworkX analytics…'
            : activeTab === 'samples'
              ? 'Real-time extraction via /api/samples'
              : activeTab === 'upload' && uploadedDoc?.kind === 'pdf'
                ? 'POST /api/ingest/pdf → canonical graph'
                : 'POST /api/ingest → canonical graph'}
        </span>

        <button
          type="button"
          className="btn-primary"
          disabled={!canSubmit}
          onClick={() => void handleGenerate()}
        >
          {isLoading ? (
            <>
              <Loader2 size={16} className="spin" />
              Generating Graph…
            </>
          ) : (
            <>
              <Sparkles size={16} />
              Generate Knowledge Graph
              <ArrowRight size={15} />
            </>
          )}
        </button>
      </div>
    </section>
  );
}
