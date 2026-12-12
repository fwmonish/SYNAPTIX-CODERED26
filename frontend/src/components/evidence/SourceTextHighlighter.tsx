import { useEffect, useMemo, useRef } from 'react';
import type { EntityType, SourceDocument } from '../../types/graph';
import { getEntityColor } from '../../theme/graphPalette';

export interface HighlightRange {
  start: number;
  end: number;
  kind: 'active_evidence' | 'entity_mention';
  entityType?: EntityType;
  label?: string;
}

interface SourceTextHighlighterProps {
  source: SourceDocument | undefined;
  activeRange: {
    startChar: number;
    endChar: number;
    sentenceId?: string;
    label?: string;
  } | null;
  mentionRanges: Array<{
    startChar: number;
    endChar: number;
    entityType: EntityType;
    label: string;
  }>;
  reducedMotion: boolean;
}

interface RenderChunk {
  text: string;
  isActiveEvidence: boolean;
  mentionType?: EntityType;
  mentionLabel?: string;
  isActiveStart?: boolean;
}

/**
 * Safely slice source text into non-overlapping highlighted chunks using exact
 * startChar / endChar boundaries. Never invents quotes or crashes on bad offsets.
 */
function buildChunks(
  text: string,
  activeRange: SourceTextHighlighterProps['activeRange'],
  mentionRanges: SourceTextHighlighterProps['mentionRanges'],
): RenderChunk[] {
  const len = text.length;
  if (len === 0) return [];

  const validActive =
    activeRange &&
    Number.isFinite(activeRange.startChar) &&
    Number.isFinite(activeRange.endChar) &&
    activeRange.startChar >= 0 &&
    activeRange.endChar > activeRange.startChar &&
    activeRange.startChar < len
      ? {
          start: Math.max(0, Math.min(len, activeRange.startChar)),
          end: Math.max(0, Math.min(len, activeRange.endChar)),
        }
      : null;

  const validMentions = mentionRanges
    .filter(
      (m) =>
        Number.isFinite(m.startChar) &&
        Number.isFinite(m.endChar) &&
        m.startChar >= 0 &&
        m.endChar > m.startChar &&
        m.startChar < len,
    )
    .map((m) => ({
      start: Math.max(0, Math.min(len, m.startChar)),
      end: Math.max(0, Math.min(len, m.endChar)),
      entityType: m.entityType,
      label: m.label,
    }));

  const boundarySet = new Set<number>([0, len]);
  if (validActive) {
    boundarySet.add(validActive.start);
    boundarySet.add(validActive.end);
  }
  for (const m of validMentions) {
    boundarySet.add(m.start);
    boundarySet.add(m.end);
  }

  const boundaries = Array.from(boundarySet).sort((a, b) => a - b);
  const chunks: RenderChunk[] = [];
  let markedActiveStart = false;

  for (let i = 0; i < boundaries.length - 1; i++) {
    const segStart = boundaries[i];
    const segEnd = boundaries[i + 1];
    if (segEnd <= segStart) continue;

    const isActiveEvidence = Boolean(
      validActive && segStart >= validActive.start && segEnd <= validActive.end,
    );
    const mention = validMentions.find(
      (m) => segStart >= m.start && segEnd <= m.end,
    );

    const isActiveStart = isActiveEvidence && !markedActiveStart;
    if (isActiveStart) markedActiveStart = true;

    chunks.push({
      text: text.slice(segStart, segEnd),
      isActiveEvidence,
      mentionType: mention?.entityType,
      mentionLabel: mention?.label,
      isActiveStart,
    });
  }

  return chunks;
}

export function SourceTextHighlighter({
  source,
  activeRange,
  mentionRanges,
  reducedMotion,
}: SourceTextHighlighterProps) {
  const activeMarkRef = useRef<HTMLSpanElement | null>(null);

  const chunks = useMemo(() => {
    if (!source?.text) return [];
    return buildChunks(source.text, activeRange, mentionRanges);
  }, [source, activeRange, mentionRanges]);

  // Automatically scroll to the active supporting evidence span
  useEffect(() => {
    if (!activeMarkRef.current) return;
    activeMarkRef.current.scrollIntoView({
      behavior: reducedMotion ? 'auto' : 'smooth',
      block: 'center',
    });
  }, [activeRange?.startChar, activeRange?.endChar, reducedMotion]);

  if (!source || !source.text) {
    return (
      <div className="source-empty-box">
        No indexed source document text is attached to this graph.
      </div>
    );
  }

  const hasValidActive =
    activeRange !== null &&
    activeRange.startChar >= 0 &&
    activeRange.endChar > activeRange.startChar &&
    activeRange.startChar < source.text.length;

  return (
    <div className="source-reader">
      <div className="source-reader-meta">
        <div>
          <strong style={{ color: 'var(--text-primary)' }}>{source.title}</strong>
          <div className="mono-metric" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
            {source.id} · {source.sentences.length} sentences ·{' '}
            {source.text.length.toLocaleString()} chars
          </div>
        </div>
        {hasValidActive && activeRange && (
          <span className="format-chip">
            {activeRange.sentenceId ? `${activeRange.sentenceId} · ` : ''}
            chars {activeRange.startChar}–{activeRange.endChar}
          </span>
        )}
      </div>

      <div className="source-reader-legend">
        <span className="source-legend-item">
          <span className="source-swatch active" />
          Selected Evidence
        </span>
        <span className="source-legend-item">
          <span className="source-swatch mention" />
          Entity Mention
        </span>
      </div>

      <div className="source-reader-body" aria-label="Original source document text">
        {chunks.map((chunk, idx) => {
          if (chunk.isActiveEvidence && chunk.mentionType) {
            const color = getEntityColor(chunk.mentionType);
            return (
              <span
                key={idx}
                ref={chunk.isActiveStart ? activeMarkRef : undefined}
                className="src-mark-active src-mark-mention"
                style={{ borderBottomColor: color }}
                title={chunk.mentionLabel ? `${chunk.mentionLabel} (${chunk.mentionType})` : undefined}
              >
                {chunk.text}
              </span>
            );
          }
          if (chunk.isActiveEvidence) {
            return (
              <span
                key={idx}
                ref={chunk.isActiveStart ? activeMarkRef : undefined}
                className="src-mark-active"
              >
                {chunk.text}
              </span>
            );
          }
          if (chunk.mentionType) {
            const color = getEntityColor(chunk.mentionType);
            return (
              <span
                key={idx}
                className="src-mark-mention"
                style={{
                  backgroundColor: `${color}20`,
                  borderColor: `${color}66`,
                }}
                title={chunk.mentionLabel ? `${chunk.mentionLabel} (${chunk.mentionType})` : undefined}
              >
                {chunk.text}
              </span>
            );
          }
          return <span key={idx}>{chunk.text}</span>;
        })}
      </div>
    </div>
  );
}
