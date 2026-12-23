import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ExternalLink,
  Network,
  RotateCcw,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { safeExternalUrl } from '../lib/format.ts';
import type { RelationshipType, VerificationReport } from '../types/verification.ts';

interface GraphNode {
  id: string;
  label: string;
  subtitle: string;
  kind: 'claim' | 'subclaim' | 'primary_source' | 'derived_source';
  x: number;
  y: number;
  details: string;
  url?: string;
  publicationDate?: string | null;
  verdict?: string;
  isPrimarySource?: boolean;
  derivedFrom?: string | null;
}

interface GraphEdge {
  id: string;
  from: string;
  to: string;
  relationship: RelationshipType;
}

const REL_COLOR: Record<RelationshipType, string> = {
  SUPPORTS: '#20C997',
  CONTRADICTS: '#E45D65',
  QUOTES: '#F2CB79',
  DERIVES_FROM: '#E9A83B',
  RELATED_TO: '#268BFF',
};

function buildGraph(report: VerificationReport): { nodes: GraphNode[]; edges: GraphEdge[] } {
  const nodes: GraphNode[] = [];
  const edges: GraphEdge[] = [];

  const cx = 480;
  const cy = 280;

  nodes.push({
    id: 'root',
    label: report.verificationCode,
    subtitle: report.submittedContent.slice(0, 62) + (report.submittedContent.length > 62 ? '…' : ''),
    kind: 'claim',
    x: cx,
    y: cy,
    details: report.submittedContent,
    verdict: report.overallVerdict.replace('_', ' '),
  });

  // Sub-claims on inner left arc
  const subClaims = report.claims.slice(0, 5);
  subClaims.forEach((c, idx) => {
    const angle = Math.PI * 0.65 + ((idx + 0.5) / Math.max(subClaims.length, 1)) * Math.PI * 0.7;
    const r = 185;
    const id = `claim-${idx}`;
    nodes.push({
      id,
      label: `Claim ${idx + 1}`,
      subtitle: c.claimText.slice(0, 44) + (c.claimText.length > 44 ? '…' : ''),
      kind: 'subclaim',
      x: cx + Math.cos(angle) * r,
      y: cy + Math.sin(angle) * r,
      details: `${c.claimText}\n\n${c.explanation}`,
      verdict: c.verdict.replace('_', ' '),
    });
    edges.push({
      id: `e-root-${id}`,
      from: 'root',
      to: id,
      relationship: 'RELATED_TO',
    });
  });

  // Evidence sources arranged on right arc & outer ring
  const sources = report.sources.slice(0, 10);
  const nameToNodeId = new Map<string, string>();

  sources.forEach((s, idx) => {
    const isPrimary = s.isPrimarySource !== false;
    const angle = -Math.PI * 0.42 + ((idx + 0.5) / Math.max(sources.length, 1)) * Math.PI * 0.84;
    const r = isPrimary ? 235 : 320;
    const id = `src-${idx}`;
    nameToNodeId.set(s.sourceName.toLowerCase(), id);
    nodes.push({
      id,
      label: s.sourceName.slice(0, 24),
      subtitle: s.headline.slice(0, 40) + (s.headline.length > 40 ? '…' : ''),
      kind: isPrimary ? 'primary_source' : 'derived_source',
      x: cx + Math.cos(angle) * r,
      y: cy + Math.sin(angle) * r,
      details: s.evidenceSummary || s.headline,
      url: s.url,
      publicationDate: s.publicationDate,
      isPrimarySource: isPrimary,
      derivedFrom: s.derivedFromSourceName,
    });
    edges.push({
      id: `e-${id}-root`,
      from: id,
      to: 'root',
      relationship: s.relationship,
    });
  });

  // Link derived reports to their original source when matched
  sources.forEach((s, idx) => {
    if (!s.isPrimarySource && s.derivedFromSourceName) {
      const originId = nameToNodeId.get(s.derivedFromSourceName.toLowerCase());
      if (originId && originId !== `src-${idx}`) {
        edges.push({
          id: `e-derive-${idx}`,
          from: `src-${idx}`,
          to: originId,
          relationship: 'DERIVES_FROM',
        });
      }
    }
  });

  return { nodes, edges };
}

export const EvidenceNetworkPage: React.FC = () => {
  const { activeReport, sessionReports, navigate, setActiveReport } = useApp();
  const report = activeReport ?? sessionReports[0] ?? null;
  const [selectedNodeId, setSelectedNodeId] = useState<string>('root');
  const [relFilter, setRelFilter] = useState<RelationshipType | 'ALL'>('ALL');
  const [zoom, setZoom] = useState<number>(1);
  const [offsets, setOffsets] = useState<Record<string, { dx: number; dy: number }>>({});
  const [dragging, setDragging] = useState<{ id: string; startX: number; startY: number } | null>(null);

  const graph = useMemo(() => (report ? buildGraph(report) : { nodes: [], edges: [] }), [report]);

  const positionedNodes = useMemo(
    () =>
      graph.nodes.map((n) => {
        const off = offsets[n.id];
        return off ? { ...n, x: n.x + off.dx, y: n.y + off.dy } : n;
      }),
    [graph.nodes, offsets],
  );

  const nodeMap = useMemo(() => new Map(positionedNodes.map((n) => [n.id, n])), [positionedNodes]);
  const selectedNode = nodeMap.get(selectedNodeId) ?? positionedNodes[0] ?? null;

  const visibleEdges = useMemo(
    () => graph.edges.filter((e) => relFilter === 'ALL' || e.relationship === relFilter),
    [graph.edges, relFilter],
  );

  const derivedCount = report ? report.sources.filter((s) => !s.isPrimarySource).length : 0;

  if (!report) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-20 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-[#268BFF]/30 bg-[#101B2B]">
          <Network className="h-6 w-6 text-[#268BFF]" />
        </div>
        <h1 className="mt-5 text-3xl font-bold text-[#D9DEE7]">Evidence Network Map</h1>
        <p className="mx-auto mt-3 max-w-xl text-sm sm:text-base text-[#929BAD] leading-relaxed">
          Visualize relationships between extracted claims, independent sources, repeated reporting, and supporting or contradicting evidence. Run a live verification to populate your interactive network graph.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => navigate('/verify')}
            className="rounded-lg bg-[#D9A441] px-6 py-3 text-sm font-semibold text-[#050912] hover:bg-[#F2CB79] cursor-pointer"
          >
            Verify a Claim
          </button>
          <button
            type="button"
            onClick={() => navigate('/history')}
            className="rounded-lg border border-white/[0.14] px-6 py-3 text-sm text-[#D9DEE7] hover:border-[#D9A441]/50 cursor-pointer"
          >
            Open Verification History
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-xs font-medium tracking-wider text-[#F2CB79]">Evidence Network Map</p>
          <h1 className="mt-1 text-2xl font-bold text-[#D9DEE7] sm:text-3xl">
            Provenance &amp; relationship graph for{' '}
            <span className="font-mono text-[#F2CB79]">{report.verificationCode}</span>
          </h1>
        </div>

        {sessionReports.length > 1 && (
          <select
            value={report.verificationCode}
            onChange={(e) => {
              const found = sessionReports.find((r) => r.verificationCode === e.target.value);
              if (found) {
                setActiveReport(found);
                setOffsets({});
                setSelectedNodeId('root');
              }
            }}
            aria-label="Select verification report"
            className="rounded-lg border border-white/[0.12] bg-[#0A1220] px-3 py-2 text-xs text-[#D9DEE7] focus:border-[#D9A441] focus:outline-none"
          >
            {sessionReports.map((r) => (
              <option key={r.verificationCode} value={r.verificationCode}>
                {r.verificationCode} — {r.submittedContent.slice(0, 36)}
              </option>
            ))}
          </select>
        )}
      </div>

      {derivedCount > 0 && (
        <div className="mt-5 flex items-start gap-2.5 rounded-lg border border-[#E9A83B]/40 bg-[#E9A83B]/10 px-4 py-3 text-xs text-[#F2CB79]">
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-[#E9A83B]" />
          <span>
            {derivedCount} source{derivedCount === 1 ? '' : 's'} appear to derive from or repeat earlier reporting. Repeated coverage is visually separated on the outer ring and not counted as independent confirmation.
          </span>
        </div>
      )}

      {/* Relationship filter bar & zoom controls */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 rounded-lg border border-white/[0.08] bg-[#0A1220] p-1">
          {(['ALL', 'SUPPORTS', 'CONTRADICTS', 'QUOTES', 'DERIVES_FROM', 'RELATED_TO'] as const).map(
            (rel) => (
              <button
                key={rel}
                type="button"
                onClick={() => setRelFilter(rel)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  relFilter === rel
                    ? 'bg-[#101B2B] text-[#F2CB79]'
                    : 'text-[#929BAD] hover:text-[#D9DEE7]'
                }`}
              >
                {rel === 'ALL' ? 'All Edges' : rel.replace('_', ' ')}
              </button>
            ),
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.65, Number((z - 0.15).toFixed(2))))}
            className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-white/[0.1] bg-[#0A1220] text-[#D9DEE7] hover:border-[#D9A441]/50 cursor-pointer"
            aria-label="Zoom out"
          >
            <ZoomOut className="h-4 w-4" />
          </button>
          <span className="w-12 text-center font-mono text-xs text-[#929BAD] tabular-nums">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(1.6, Number((z + 0.15).toFixed(2))))}
            className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-white/[0.1] bg-[#0A1220] text-[#D9DEE7] hover:border-[#D9A441]/50 cursor-pointer"
            aria-label="Zoom in"
          >
            <ZoomIn className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              setZoom(1);
              setOffsets({});
            }}
            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-white/[0.1] bg-[#0A1220] px-3 text-xs text-[#929BAD] hover:text-[#D9DEE7] cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
        </div>
      </div>

      {/* Main Graph + Side Inspector */}
      <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="lg:col-span-8 overflow-hidden rounded-xl border border-white/[0.08] bg-[#070D18] tg-grid-pattern">
          <svg
            viewBox="0 0 960 560"
            className="h-[460px] w-full sm:h-[540px] select-none touch-none"
            onPointerMove={(e) => {
              if (!dragging) return;
              const rect = e.currentTarget.getBoundingClientRect();
              const scaleX = 960 / rect.width / zoom;
              const scaleY = 560 / rect.height / zoom;
              const dx = (e.clientX - dragging.startX) * scaleX;
              const dy = (e.clientY - dragging.startY) * scaleY;
              setOffsets((prev) => ({
                ...prev,
                [dragging.id]: {
                  dx: (prev[dragging.id]?.dx ?? 0) + dx,
                  dy: (prev[dragging.id]?.dy ?? 0) + dy,
                },
              }));
              setDragging({ id: dragging.id, startX: e.clientX, startY: e.clientY });
            }}
            onPointerUp={() => setDragging(null)}
            onPointerLeave={() => setDragging(null)}
          >
            <g transform={`translate(480 280) scale(${zoom}) translate(-480 -280)`}>
              {/* Edges */}
              {visibleEdges.map((edge) => {
                const from = nodeMap.get(edge.from);
                const to = nodeMap.get(edge.to);
                if (!from || !to) return null;
                const color = REL_COLOR[edge.relationship];
                const midX = (from.x + to.x) / 2;
                const midY = (from.y + to.y) / 2 - 14;
                return (
                  <g key={edge.id}>
                    <path
                      d={`M ${from.x} ${from.y} Q ${midX} ${midY} ${to.x} ${to.y}`}
                      fill="none"
                      stroke={color}
                      strokeWidth={edge.relationship === 'DERIVES_FROM' ? 1.5 : 1.75}
                      strokeDasharray={edge.relationship === 'DERIVES_FROM' ? '5 4' : undefined}
                      strokeOpacity={0.72}
                    />
                    <text
                      x={midX}
                      y={midY - 3}
                      textAnchor="middle"
                      fill={color}
                      fontSize="9"
                      fontFamily="IBM Plex Mono, monospace"
                    >
                      {edge.relationship.replace('_', ' ')}
                    </text>
                  </g>
                );
              })}

              {/* Nodes */}
              {positionedNodes.map((node) => {
                const selected = node.id === selectedNodeId;
                const stroke =
                  node.kind === 'claim'
                    ? '#D9A441'
                    : node.kind === 'subclaim'
                      ? '#268BFF'
                      : node.kind === 'primary_source'
                        ? '#20C997'
                        : '#E9A83B';
                const w = node.kind === 'claim' ? 166 : 138;
                const h = node.kind === 'claim' ? 62 : 50;
                return (
                  <g
                    key={node.id}
                    transform={`translate(${node.x - w / 2}, ${node.y - h / 2})`}
                    className="cursor-grab active:cursor-grabbing"
                    onClick={() => setSelectedNodeId(node.id)}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      setSelectedNodeId(node.id);
                      setDragging({ id: node.id, startX: e.clientX, startY: e.clientY });
                    }}
                  >
                    <rect
                      width={w}
                      height={h}
                      rx={8}
                      fill="#101B2B"
                      stroke={stroke}
                      strokeWidth={selected ? 2.5 : 1.25}
                      fillOpacity={0.96}
                    />
                    <text
                      x={12}
                      y={21}
                      fill={stroke}
                      fontSize="11"
                      fontWeight="600"
                      fontFamily="Plus Jakarta Sans, sans-serif"
                    >
                      {node.label}
                    </text>
                    <text
                      x={12}
                      y={38}
                      fill="#929BAD"
                      fontSize="9.5"
                      fontFamily="DM Sans, sans-serif"
                    >
                      {node.subtitle.slice(0, 22)}
                      {node.subtitle.length > 22 ? '…' : ''}
                    </text>
                  </g>
                );
              })}
            </g>
          </svg>
        </div>

        {/* Node Inspector */}
        <aside className="lg:col-span-4 rounded-xl border border-white/[0.08] bg-[#101B2B] p-6">
          {selectedNode ? (
            <div>
              <p className="text-xs font-medium tracking-wider text-[#F2CB79]">
                {selectedNode.kind === 'claim'
                  ? 'Submitted Claim'
                  : selectedNode.kind === 'subclaim'
                    ? 'Extracted Sub-Claim'
                    : selectedNode.kind === 'primary_source'
                      ? 'Primary Source'
                      : 'Secondary / Derived Report'}
              </p>
              <h2 className="mt-2 text-lg font-semibold text-[#D9DEE7]">{selectedNode.label}</h2>
              {selectedNode.verdict && (
                <p className="mt-1 text-xs font-medium text-[#20C997]">
                  Verdict: {selectedNode.verdict}
                </p>
              )}
              {selectedNode.publicationDate && (
                <p className="mt-1 text-xs text-[#929BAD]">
                  Published: {selectedNode.publicationDate}
                </p>
              )}
              {selectedNode.isPrimarySource === false && (
                <p className="mt-2 rounded-md border border-[#E9A83B]/35 bg-[#E9A83B]/10 px-3 py-2 text-xs text-[#F2CB79]">
                  Derived coverage
                  {selectedNode.derivedFrom ? ` citing ${selectedNode.derivedFrom}` : ''}. Do not treat as independent confirmation.
                </p>
              )}
              <p className="mt-4 text-sm leading-relaxed text-[#929BAD] whitespace-pre-wrap">
                {selectedNode.details}
              </p>
              {safeExternalUrl(selectedNode.url) && (
                <a
                  href={safeExternalUrl(selectedNode.url)!}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-5 inline-flex items-center gap-1.5 rounded-lg border border-[#268BFF]/40 bg-[#268BFF]/10 px-4 py-2 text-xs font-medium text-[#6DB3FF] hover:bg-[#268BFF]/20"
                >
                  <span>Open source URL</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
            </div>
          ) : (
            <p className="text-sm text-[#929BAD]">Click any node to inspect its evidence details.</p>
          )}

          <div className="mt-8 border-t border-white/[0.08] pt-5">
            <p className="text-xs font-semibold text-[#D9DEE7]">Node Legend</p>
            <ul className="mt-3 space-y-2 text-xs text-[#929BAD]">
              <li><span className="text-[#D9A441]">Gold</span> — Submitted claim</li>
              <li><span className="text-[#268BFF]">Blue</span> — Extracted sub-claim</li>
              <li><span className="text-[#20C997]">Green</span> — Independent / primary source</li>
              <li><span className="text-[#E9A83B]">Amber</span> — Derived / repeated reporting</li>
            </ul>
            <button
              type="button"
              onClick={() => navigate(`/results/${report.verificationCode}`)}
              className="mt-5 w-full rounded-lg border border-white/[0.12] px-4 py-2.5 text-xs font-medium text-[#D9DEE7] hover:border-[#D9A441]/50 cursor-pointer"
            >
              Return to Full Report
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
};
