import React, { useRef, useState } from 'react';
import {
  Columns2,
  ExternalLink,
  RotateCw,
  SlidersHorizontal,
  X,
  ZoomIn,
  ZoomOut,
  RefreshCcw,
} from 'lucide-react';
import { ArchiveItem } from '../types';

interface EvidenceViewerModalProps {
  item: ArchiveItem;
  onClose: () => void;
  onOpenCryptid?: (cryptidId: string) => void;
}

export const EvidenceViewerModal: React.FC<EvidenceViewerModalProps> = ({
  item,
  onClose,
  onOpenCryptid,
}) => {
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const dragOrigin = useRef({ x: 0, y: 0, startX: 0, startY: 0 });

  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [grayscale, setGrayscale] = useState(false);
  const [compareSplit, setCompareSplit] = useState(false);
  const [splitPos, setSplitPos] = useState(50);
  const [panelTab, setPanelTab] = useState<'metadata' | 'transcription' | 'adjust'>('metadata');

  const isAi = item.assetCategory === 'AI Visual Reconstruction';
  const filterCss = `brightness(${brightness}%) contrast(${contrast}%)${grayscale ? ' grayscale(100%)' : ''}`;

  const resetTransforms = () => {
    setZoom(1);
    setRotation(0);
    setPan({ x: 0, y: 0 });
    setBrightness(100);
    setContrast(100);
    setGrayscale(false);
    setCompareSplit(false);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (zoom <= 1) return;
    setDragging(true);
    dragOrigin.current = { x: e.clientX, y: e.clientY, startX: pan.x, startY: pan.y };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging) return;
    setPan({
      x: dragOrigin.current.startX + (e.clientX - dragOrigin.current.x),
      y: dragOrigin.current.startY + (e.clientY - dragOrigin.current.y),
    });
  };

  const handlePointerUp = () => setDragging(false);

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-[#080B0A]/97 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={`Archive inspection viewer for ${item.title}`}
    >
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-4 border-b border-[#C6B89C]/15 px-4 py-3 sm:px-6">
        <div className="min-w-0">
          <div className="flex items-center gap-2 font-mono-archive text-[11px] text-[#C6B89C]">
            <span>{item.referenceCode}</span>
            <span aria-hidden="true">·</span>
            <span className={isAi ? 'text-[#C6B89C]' : 'text-[#63C77B]'}>{item.assetCategory}</span>
          </div>
          <h2 className="truncate font-display text-xl sm:text-2xl text-[#E1E4DF]">{item.title}</h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded border border-[#C6B89C]/20 text-[#E1E4DF] hover:bg-[#1B211F] transition-colors"
          aria-label="Close document viewer"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Content Split */}
      <div className="flex flex-1 min-h-0 flex-col lg:flex-row">
        {/* Main Canvas */}
        <div className="relative flex flex-1 flex-col min-h-[280px] bg-[#060807]">
          {/* Integrity notice banner */}
          <div
            className={`px-4 py-2 text-[11px] font-mono-archive border-b ${
              isAi
                ? 'bg-[#C6B89C]/10 border-[#C6B89C]/25 text-[#C6B89C]'
                : 'bg-[#101C16] border-[#63C77B]/20 text-[#9BC7A6]'
            }`}
          >
            {isAi
              ? 'AI VISUAL RECONSTRUCTION — Generated illustration based on researched descriptions. Not historical evidence or proof.'
              : `${item.docType} · Adjustments are non-destructive and do not alter the original source record.`}
          </div>

          <div
            className={`relative flex-1 overflow-hidden flex items-center justify-center select-none ${
              zoom > 1 ? 'cursor-grab active:cursor-grabbing' : 'cursor-default'
            }`}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onWheel={(e) => {
              e.preventDefault();
              setZoom((z) => Math.max(0.75, Math.min(4, +(z + (e.deltaY < 0 ? 0.2 : -0.2)).toFixed(2))));
            }}
          >
            {item.imageUrl ? (
              <div
                style={{
                  transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom}) rotate(${rotation}deg)`,
                  transition: dragging ? 'none' : 'transform 160ms ease-out',
                }}
                className="relative max-h-[82%] max-w-[92%]"
              >
                {/* Base original */}
                <img
                  src={item.imageUrl}
                  alt={item.title}
                  referrerPolicy="no-referrer"
                  className="max-h-[65vh] w-auto object-contain rounded-sm shadow-2xl"
                  style={compareSplit ? undefined : { filter: filterCss }}
                  draggable={false}
                />
                {/* Adjusted comparison layer */}
                {compareSplit && (
                  <div
                    className="pointer-events-none absolute inset-0 overflow-hidden"
                    style={{ clipPath: `inset(0 ${100 - splitPos}% 0 0)` }}
                  >
                    <img
                      src={item.imageUrl}
                      alt=""
                      aria-hidden="true"
                      referrerPolicy="no-referrer"
                      className="max-h-[65vh] w-auto object-contain rounded-sm"
                      style={{ filter: filterCss }}
                      draggable={false}
                    />
                    <div
                      className="absolute top-0 bottom-0 w-px bg-[#63C77B]"
                      style={{ left: `${splitPos}%` }}
                    />
                  </div>
                )}
              </div>
            ) : (
              /* Archival document sheet preview for external-linked historical records */
              <div
                style={{
                  transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom}) rotate(${rotation}deg)`,
                  filter: filterCss,
                  transition: dragging ? 'none' : 'transform 160ms ease-out',
                }}
                className="max-w-lg w-[90%] border border-[#C6B89C]/30 bg-[#141714] p-6 sm:p-8 shadow-2xl space-y-4"
              >
                <div className="flex items-center justify-between border-b border-[#C6B89C]/20 pb-3 font-mono-archive text-[10px] tracking-[0.16em] text-[#C6B89C]">
                  <span>{item.referenceCode}</span>
                  <span>{item.publicationDate}</span>
                </div>
                <p className="font-mono-archive text-[10px] tracking-[0.18em] text-[#9BA39D]">
                  {item.sourceInstitution}
                </p>
                <h3 className="font-display text-2xl sm:text-3xl leading-tight text-[#E1E4DF]">
                  {item.title}
                </h3>
                <p className="text-sm text-[#C6B89C]/90 leading-relaxed">{item.summary}</p>
                {item.transcriptionExcerpt && (
                  <blockquote className="border-y border-[#C6B89C]/15 py-3 text-xs font-mono-archive leading-relaxed text-[#E1E4DF]/85">
                    {item.transcriptionExcerpt}
                  </blockquote>
                )}
                <div className="pt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-archive text-[#9BA39D]">
                  <span>{item.copyrightStatus}</span>
                </div>
              </div>
            )}
          </div>

          {/* Toolbar */}
          <div className="flex flex-wrap items-center justify-center gap-2 border-t border-[#C6B89C]/15 bg-[#0A0F0D] px-4 py-2.5">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.75, +(z - 0.25).toFixed(2)))}
              className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs text-[#E1E4DF] hover:bg-[#1B211F] rounded transition-colors"
              aria-label="Zoom out"
            >
              <ZoomOut className="h-4 w-4" />
            </button>
            <span className="font-mono-archive text-xs text-[#C6B89C] min-w-[44px] text-center">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(4, +(z + 0.25).toFixed(2)))}
              className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs text-[#E1E4DF] hover:bg-[#1B211F] rounded transition-colors"
              aria-label="Zoom in"
            >
              <ZoomIn className="h-4 w-4" />
            </button>
            <span className="h-4 w-px bg-[#C6B89C]/20" aria-hidden="true" />
            <button
              type="button"
              onClick={() => setRotation((r) => (r + 90) % 360)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs text-[#E1E4DF] hover:bg-[#1B211F] rounded transition-colors"
            >
              <RotateCw className="h-3.5 w-3.5" />
              <span>Rotate</span>
            </button>
            {item.imageUrl && (
              <button
                type="button"
                onClick={() => setCompareSplit((v) => !v)}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 text-xs rounded transition-colors ${
                  compareSplit ? 'bg-[#63C77B] text-[#080B0A] font-medium' : 'text-[#E1E4DF] hover:bg-[#1B211F]'
                }`}
              >
                <Columns2 className="h-3.5 w-3.5" />
                <span>Compare</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setPanelTab('adjust')}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 text-xs rounded transition-colors ${
                panelTab === 'adjust' ? 'bg-[#1B211F] text-[#63C77B]' : 'text-[#E1E4DF] hover:bg-[#1B211F]'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>Inspect</span>
            </button>
            <button
              type="button"
              onClick={resetTransforms}
              className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs text-[#9BA39D] hover:text-[#E1E4DF] rounded transition-colors"
            >
              <RefreshCcw className="h-3.5 w-3.5" />
              <span>Reset</span>
            </button>
          </div>
        </div>

        {/* Right Inspection Panel */}
        <aside className="w-full lg:w-96 border-t lg:border-t-0 lg:border-l border-[#C6B89C]/15 bg-[#0C1210] flex flex-col max-h-[42vh] lg:max-h-none">
          <div className="flex border-b border-[#C6B89C]/15 text-xs font-mono-archive">
            {(['metadata', 'transcription', 'adjust'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setPanelTab(t)}
                className={`flex-1 py-3 text-center transition-colors border-b-2 ${
                  panelTab === t
                    ? 'border-[#63C77B] text-[#E1E4DF]'
                    : 'border-transparent text-[#9BA39D] hover:text-[#E1E4DF]'
                }`}
              >
                {t === 'metadata' ? 'Metadata' : t === 'transcription' ? 'Notes' : 'Adjustments'}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto p-5 space-y-5 text-sm">
            {panelTab === 'metadata' && (
              <dl className="space-y-4">
                <div>
                  <dt className="font-mono-archive text-[10px] tracking-[0.14em] text-[#9BA39D]">ASSESSMENT</dt>
                  <dd className="mt-1 text-[#E1E4DF] leading-relaxed">{item.authenticityAssessment}</dd>
                </div>
                <div className="grid grid-cols-2 gap-3 border-t border-[#C6B89C]/10 pt-3">
                  <div>
                    <dt className="font-mono-archive text-[10px] tracking-[0.14em] text-[#9BA39D]">DATE</dt>
                    <dd className="mt-1 text-[#E1E4DF] font-mono-archive text-xs">{item.publicationDate}</dd>
                  </div>
                  <div>
                    <dt className="font-mono-archive text-[10px] tracking-[0.14em] text-[#9BA39D]">REGION</dt>
                    <dd className="mt-1 text-[#E1E4DF] text-xs">{item.region}</dd>
                  </div>
                </div>
                <div className="border-t border-[#C6B89C]/10 pt-3">
                  <dt className="font-mono-archive text-[10px] tracking-[0.14em] text-[#9BA39D]">PUBLISHER / AUTHOR</dt>
                  <dd className="mt-1 text-[#E1E4DF] text-xs leading-relaxed">
                    {item.publisher} — {item.authorOrPhotographer}
                  </dd>
                </div>
                <div className="border-t border-[#C6B89C]/10 pt-3">
                  <dt className="font-mono-archive text-[10px] tracking-[0.14em] text-[#9BA39D]">INSTITUTION</dt>
                  <dd className="mt-1 text-[#C6B89C] text-xs">{item.sourceInstitution}</dd>
                </div>
                <div className="border-t border-[#C6B89C]/10 pt-3">
                  <dt className="font-mono-archive text-[10px] tracking-[0.14em] text-[#9BA39D]">RIGHTS & LICENSE</dt>
                  <dd className="mt-1 text-[#9BA39D] text-xs leading-relaxed">{item.copyrightStatus}</dd>
                </div>
                {item.disputedClaims && (
                  <div className="border-t border-[#C6B89C]/10 pt-3">
                    <dt className="font-mono-archive text-[10px] tracking-[0.14em] text-[#9BA39D]">DISPUTED CLAIMS</dt>
                    <dd className="mt-1 text-[#E1E4DF]/90 text-xs leading-relaxed">{item.disputedClaims}</dd>
                  </div>
                )}
                {item.knownExplanations && (
                  <div className="border-t border-[#C6B89C]/10 pt-3">
                    <dt className="font-mono-archive text-[10px] tracking-[0.14em] text-[#9BA39D]">KNOWN EXPLANATIONS</dt>
                    <dd className="mt-1 text-[#9BC7A6] text-xs leading-relaxed">{item.knownExplanations}</dd>
                  </div>
                )}
                <div className="flex flex-wrap gap-2 pt-3 border-t border-[#C6B89C]/10">
                  <a
                    href={item.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-[#63C77B] text-[#080B0A] rounded hover:bg-[#77d48c] transition-colors"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Open Original Source
                  </a>
                  {onOpenCryptid && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenCryptid(item.relatedCryptidId);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-[#C6B89C]/30 text-[#E1E4DF] rounded hover:bg-[#1B211F] transition-colors"
                    >
                      Open {item.relatedCryptidName} File
                    </button>
                  )}
                </div>
              </dl>
            )}

            {panelTab === 'transcription' && (
              <div className="space-y-4 text-sm leading-relaxed text-[#E1E4DF]/90">
                <p>{item.summary}</p>
                {item.transcriptionExcerpt ? (
                  <div className="border border-[#C6B89C]/20 bg-[#101C16] p-4 rounded text-xs font-mono-archive leading-relaxed text-[#C6B89C]">
                    {item.transcriptionExcerpt}
                  </div>
                ) : (
                  <p className="text-xs text-[#9BA39D]">
                    No full transcription mirrored for this record. Consult the linked source repository for original text and copyright-cleared viewing.
                  </p>
                )}
              </div>
            )}

            {panelTab === 'adjust' && (
              <div className="space-y-5">
                <p className="text-xs text-[#9BA39D] leading-relaxed">
                  Visual filters apply non-destructively in your browser only and never modify stored evidence records.
                </p>
                <label className="block space-y-2">
                  <div className="flex justify-between text-xs font-mono-archive">
                    <span className="text-[#E1E4DF]">Brightness</span>
                    <span className="text-[#C6B89C]">{brightness}%</span>
                  </div>
                  <input
                    type="range"
                    min={40}
                    max={200}
                    value={brightness}
                    onChange={(e) => setBrightness(Number(e.target.value))}
                    className="w-full accent-[#63C77B]"
                  />
                </label>
                <label className="block space-y-2">
                  <div className="flex justify-between text-xs font-mono-archive">
                    <span className="text-[#E1E4DF]">Contrast</span>
                    <span className="text-[#C6B89C]">{contrast}%</span>
                  </div>
                  <input
                    type="range"
                    min={50}
                    max={240}
                    value={contrast}
                    onChange={(e) => setContrast(Number(e.target.value))}
                    className="w-full accent-[#63C77B]"
                  />
                </label>
                <label className="flex items-center justify-between text-xs cursor-pointer py-2 border-t border-[#C6B89C]/10">
                  <span className="font-mono-archive text-[#E1E4DF]">Grayscale Inspection</span>
                  <input
                    type="checkbox"
                    checked={grayscale}
                    onChange={(e) => setGrayscale(e.target.checked)}
                    className="h-4 w-4 accent-[#63C77B]"
                  />
                </label>
                {compareSplit && item.imageUrl && (
                  <label className="block space-y-2 pt-2 border-t border-[#C6B89C]/10">
                    <div className="flex justify-between text-xs font-mono-archive">
                      <span className="text-[#E1E4DF]">Split Original / Adjusted</span>
                      <span className="text-[#63C77B]">{splitPos}%</span>
                    </div>
                    <input
                      type="range"
                      min={5}
                      max={95}
                      value={splitPos}
                      onChange={(e) => setSplitPos(Number(e.target.value))}
                      className="w-full accent-[#63C77B]"
                    />
                  </label>
                )}
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
};
