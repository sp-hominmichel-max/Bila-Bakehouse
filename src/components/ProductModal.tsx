import { useEffect, useState } from 'react';
import { Minus, Plus, X } from 'lucide-react';
import type { BakeryItem } from '../types/bakery';
import { formatCents } from '../utils/bakeryLogic';
import { BakeryImage } from './BakeryImage';

interface ProductModalProps {
  item: BakeryItem | null;
  onClose: () => void;
  onAddToBag: (item: BakeryItem, variantId: string, quantity: number) => void;
}

export function ProductModal({ item, onClose, onAddToBag }: ProductModalProps) {
  const [selectedVariantId, setSelectedVariantId] = useState<string>('');
  const [quantity, setQuantity] = useState<number>(1);

  useEffect(() => {
    if (item) {
      setSelectedVariantId(item.variants[0]?.id ?? '');
      setQuantity(1);
    }
  }, [item]);

  useEffect(() => {
    if (!item) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [item, onClose]);

  if (!item) return null;

  const activeVariant =
    item.variants.find((v) => v.id === selectedVariantId) ?? item.variants[0];
  const lineTotal = (activeVariant?.priceCents ?? 0) * quantity;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/50 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="product-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-3xl max-h-[90dvh] overflow-y-auto bg-[#F7F6F3] rounded-lg border border-black/10 shadow-xl grid grid-cols-1 md:grid-cols-12"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close product details"
          className="absolute right-3 top-3 z-10 inline-flex items-center justify-center w-10 h-10 rounded-md bg-white/90 text-[#18181B] hover:bg-white border border-black/10 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#2D4A3E]"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>

        {/* Left Image Column */}
        <div className="md:col-span-6 bg-[#EFECE6]">
          <div className="aspect-[4/3] md:aspect-auto md:h-full w-full">
            <BakeryImage
              src={item.imageUrl}
              alt={item.imageAlt}
              fallbackTitle={item.name}
              className="w-full h-full object-cover"
            />
          </div>
        </div>

        {/* Right Contiguous Purchase Module */}
        <div className="md:col-span-6 p-6 sm:p-7 flex flex-col justify-between gap-6">
          <div>
            <p className="text-xs font-medium text-[#52525B]">
              {item.category}
              <span aria-hidden="true" className="mx-1.5">·</span>
              {item.batchTime}
            </p>

            <div className="mt-2 flex items-baseline justify-between gap-4">
              <h2
                id="product-modal-title"
                className="font-display text-2xl font-semibold text-[#18181B]"
              >
                {item.name}
              </h2>
              <span className="font-mono text-lg font-medium text-[#18181B] tabular-nums shrink-0">
                {formatCents(activeVariant.priceCents)}
              </span>
            </div>

            <p className="mt-3 text-sm leading-relaxed text-[#52525B]">
              {item.description}
            </p>

            <dl className="mt-5 pt-4 border-t border-black/[0.08] space-y-2 text-xs">
              <div className="flex justify-between gap-4">
                <dt className="text-[#52525B] shrink-0">Grain Formula</dt>
                <dd className="text-[#18181B] text-right">{item.grainSpec}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-[#52525B] shrink-0">Fermentation</dt>
                <dd className="text-[#18181B] text-right">
                  {item.fermentation}
                  {item.hydration ? ` · ${item.hydration}` : ''}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-[#52525B] shrink-0">Contains</dt>
                <dd className="text-[#18181B] text-right">
                  {item.allergens.join(', ')}
                </dd>
              </div>
            </dl>

            {/* Variant Selector */}
            <div className="mt-6">
              <p className="text-xs font-medium text-[#18181B] mb-2">
                Select Format
              </p>
              <div className="flex flex-wrap gap-2">
                {item.variants.map((variant) => {
                  const selected = variant.id === activeVariant.id;
                  return (
                    <button
                      key={variant.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setSelectedVariantId(variant.id)}
                      className={`px-3.5 py-2 min-h-10 text-xs font-medium rounded-md border transition-colors cursor-pointer text-left max-w-full focus-visible:outline-2 focus-visible:outline-[#2D4A3E] ${
                        selected
                          ? 'bg-[#18181B] text-white border-[#18181B]'
                          : 'bg-white text-[#18181B] border-black/15 hover:border-black/40'
                      }`}
                    >
                      {variant.label} — {formatCents(variant.priceCents)}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Quantity + Primary Add CTA */}
          <div className="pt-4 border-t border-black/[0.08] flex flex-col sm:flex-row sm:items-center gap-3">
            <div className="inline-flex items-center self-start sm:self-auto border border-black/15 bg-white rounded-md">
              <button
                type="button"
                aria-label="Decrease quantity"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                className="w-11 h-11 sm:w-10 sm:h-10 inline-flex items-center justify-center text-[#18181B] hover:bg-[#EFECE6] rounded-l-md cursor-pointer"
              >
                <Minus className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              <span
                aria-live="polite"
                className="w-9 text-center font-mono text-sm tabular-nums text-[#18181B]"
              >
                {quantity}
              </span>
              <button
                type="button"
                aria-label="Increase quantity"
                onClick={() => setQuantity((q) => Math.min(20, q + 1))}
                className="w-11 h-11 sm:w-10 sm:h-10 inline-flex items-center justify-center text-[#18181B] hover:bg-[#EFECE6] rounded-r-md cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>

            <button
              type="button"
              disabled={item.availability === 'Sold Out'}
              onClick={() => {
                onAddToBag(item, activeVariant.id, quantity);
                onClose();
              }}
              className={`w-full sm:flex-1 px-5 py-2.5 min-h-11 text-sm font-medium rounded-md transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2D4A3E] ${
                item.availability === 'Sold Out'
                  ? 'bg-[#EFECE6] text-[#52525B] cursor-not-allowed'
                  : 'text-white bg-[#2D4A3E] hover:bg-[#233B31] cursor-pointer'
              }`}
            >
              {item.availability === 'Sold Out' ? (
                <span>Sold Out for Today</span>
              ) : (
                <>
                  Add to Bag ·{' '}
                  <span className="font-mono tabular-nums whitespace-nowrap">
                    {formatCents(lineTotal)}
                  </span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
