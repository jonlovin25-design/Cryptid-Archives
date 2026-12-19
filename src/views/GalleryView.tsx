import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { ARCHIVE_ITEMS } from '../data/archives';
import { ArchiveItem } from '../types';

interface GalleryViewProps {
  onBack: () => void;
  onOpenArchive: (item: ArchiveItem) => void;
}

export const GalleryView: React.FC<GalleryViewProps> = ({ onBack, onOpenArchive }) => {
  const aiPlates = ARCHIVE_ITEMS.filter((a) => a.assetCategory === 'AI Visual Reconstruction');
  const historical = ARCHIVE_ITEMS.filter((a) => a.assetCategory !== 'AI Visual Reconstruction');

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-10">
      <header className="space-y-1 border-b border-[#C6B89C]/15 pb-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-mono-archive text-[#C6B89C] hover:text-[#E1E4DF] mb-1"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back
        </button>
        <h1 className="font-display text-4xl font-semibold text-[#E1E4DF]">Evidence &amp; Visual Gallery</h1>
        <p className="text-xs text-[#9BA39D]">
          Two strictly separated collections: Original AI Visual Reconstructions and Documented Historical Evidence records.
        </p>
      </header>

      <section className="space-y-4">
        <div className="border-b border-[#C6B89C]/15 pb-2">
          <h2 className="font-display text-2xl text-[#C6B89C]">
            Original Cryptid Reconstructions (AI Visual Reconstruction)
          </h2>
          <p className="text-xs text-[#9BA39D]">
            Artistic wildlife-photography reconstructions based on collated written descriptions. Never presented as historical evidence or sighting proof.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {aiPlates.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onOpenArchive(item)}
              className="group text-left overflow-hidden rounded border border-[#C6B89C]/20 bg-[#101C16] hover:border-[#C6B89C]/50 transition-colors"
            >
              {item.imageUrl && (
                <div className="relative aspect-[4/3] overflow-hidden">
                  <img
                    src={item.imageUrl}
                    alt={item.title}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#080B0A]/80 via-transparent to-transparent" />
                  <span className="absolute bottom-2 left-2.5 font-mono-archive text-[10px] text-[#C6B89C]">
                    AI Visual Reconstruction
                  </span>
                </div>
              )}
              <div className="p-3 space-y-1">
                <div className="text-sm font-medium text-[#E1E4DF]">{item.relatedCryptidName}</div>
                <div className="text-[11px] text-[#9BA39D]">{item.referenceCode}</div>
              </div>
            </button>
          ))}
        </div>
      </section>

      <section className="space-y-4">
        <div className="border-b border-[#C6B89C]/15 pb-2">
          <h2 className="font-display text-2xl text-[#63C77B]">
            Historical Evidence &amp; Peer-Reviewed Records
          </h2>
          <p className="text-xs text-[#9BA39D]">
            Select any item to launch the non-destructive inspection viewer (brightness, contrast, grayscale, rotate, zoom, and source link).
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {historical.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onOpenArchive(item)}
              className="text-left rounded border border-[#C6B89C]/15 bg-[#101C16] p-4 hover:border-[#63C77B]/45 transition-colors space-y-2"
            >
              <div className="flex items-center justify-between font-mono-archive text-[10px] text-[#9BA39D]">
                <span>{item.referenceCode}</span>
                <span className="text-[#63C77B]">{item.publicationDate}</span>
              </div>
              <div className="text-sm font-medium text-[#E1E4DF]">{item.title}</div>
              <div className="text-xs text-[#C6B89C]">{item.sourceInstitution}</div>
              <p className="text-xs text-[#9BA39D] line-clamp-2">{item.authenticityAssessment}</p>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
};
