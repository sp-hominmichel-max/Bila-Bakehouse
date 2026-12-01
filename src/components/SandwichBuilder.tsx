import { useEffect, useState } from 'react';
import { Check, Minus, Plus, RotateCcw } from 'lucide-react';
import {
  SANDWICH_BREADS,
  SANDWICH_PROTEINS,
  SANDWICH_SPREADS,
  SANDWICH_TOPPINGS,
} from '../data/bakeryData';
import type { CartItem, SandwichSelection } from '../types/bakery';
import {
  buildSandwichCartItem,
  calculateSandwichPriceCents,
  formatCents,
} from '../utils/bakeryLogic';
import { BakeryImage } from './BakeryImage';

interface SandwichBuilderProps {
  onAddSandwich: (item: CartItem) => void;
}

const DEFAULT_SELECTION: SandwichSelection = {
  breadId: SANDWICH_BREADS[0].id,
  proteinId: SANDWICH_PROTEINS[0].id,
  toppingIds: ['avocado-salsa', 'sauteed-mushrooms'],
  spreadId: SANDWICH_SPREADS[0].id,
  toasted: true,
};

export function SandwichBuilder({ onAddSandwich }: SandwichBuilderProps) {
  const [selection, setSelection] = useState<SandwichSelection>(DEFAULT_SELECTION);
  const [quantity, setQuantity] = useState<number>(1);
  const [justAdded, setJustAdded] = useState<boolean>(false);

  useEffect(() => {
    if (!justAdded) return;
    const timer = window.setTimeout(() => setJustAdded(false), 1400);
    return () => window.clearTimeout(timer);
  }, [justAdded]);

  const activeBread =
    SANDWICH_BREADS.find((b) => b.id === selection.breadId) ?? SANDWICH_BREADS[0];
  const activeProtein =
    SANDWICH_PROTEINS.find((p) => p.id === selection.proteinId) ??
    SANDWICH_PROTEINS[0];
  const activeSpread =
    SANDWICH_SPREADS.find((s) => s.id === selection.spreadId) ??
    SANDWICH_SPREADS[0];
  const activeToppings = SANDWICH_TOPPINGS.filter((t) =>
    selection.toppingIds.includes(t.id),
  );

  const unitPriceCents = calculateSandwichPriceCents(
    selection,
    SANDWICH_BREADS,
    SANDWICH_PROTEINS,
    SANDWICH_TOPPINGS,
    SANDWICH_SPREADS,
  );
  const totalPriceCents = unitPriceCents * quantity;

  const toggleTopping = (id: string) => {
    setSelection((prev) => ({
      ...prev,
      toppingIds: prev.toppingIds.includes(id)
        ? prev.toppingIds.filter((t) => t !== id)
        : [...prev.toppingIds, id],
    }));
  };

  const handleAdd = () => {
    const item = buildSandwichCartItem(
      selection,
      quantity,
      SANDWICH_BREADS,
      SANDWICH_PROTEINS,
      SANDWICH_TOPPINGS,
      SANDWICH_SPREADS,
    );
    onAddSandwich(item);
    setJustAdded(true);
  };

  return (
    <section
      id="sandwich"
      className="py-16 lg:py-20 border-b border-black/[0.08] bg-[#F7F6F3] scroll-mt-20"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div>
            <p className="text-xs font-medium text-[#52525B]">
              02. Build Your Own Sandwich
            </p>
            <h2
              className="mt-2 font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#18181B]"
              style={{ textWrap: 'balance' }}
            >
              Crafted on today&apos;s fresh loaves
            </h2>
          </div>
          <p className="text-sm text-[#52525B] max-w-md">
            Choose any fresh Bila² Bakehouse bread base, pair it with house-roasted
            fillings, fresh greens, and spreads for pickup at our UTM KL counter.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          {/* Left Column: Live Sandwich Preview & Add to Bag Card */}
          <div className="lg:col-span-5 lg:sticky lg:top-24 bg-[#EFECE6]/60 rounded-lg border border-black/[0.08] overflow-hidden">
            <div className="aspect-[4/3] w-full bg-[#EFECE6] overflow-hidden">
              <BakeryImage
                src={activeBread.imageUrl ?? ''}
                alt={`Custom sandwich on ${activeBread.label}`}
                fallbackTitle={`${activeBread.label} Sandwich`}
                className="w-full h-full object-cover"
              />
            </div>

            <div className="p-6 space-y-5">
              <div className="flex items-baseline justify-between gap-4">
                <div>
                  <p className="text-xs text-[#52525B]">Custom Counter Build</p>
                  <h3 className="mt-0.5 font-display text-2xl font-semibold text-[#18181B]">
                    {activeBread.label} Sandwich
                  </h3>
                </div>
                <span
                  data-testid="sandwich-unit-price"
                  className="font-mono text-lg font-medium text-[#18181B] tabular-nums shrink-0"
                >
                  {formatCents(unitPriceCents)}
                </span>
              </div>

              <dl className="pt-4 border-t border-black/[0.08] space-y-2.5 text-xs">
                <div className="flex justify-between gap-4">
                  <dt className="text-[#52525B] shrink-0">Bread Base</dt>
                  <dd className="text-[#18181B] font-medium text-right">
                    {activeBread.label} ({formatCents(activeBread.priceCents)})
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-[#52525B] shrink-0">Main Filling</dt>
                  <dd className="text-[#18181B] text-right">
                    {activeProtein.label} (+{formatCents(activeProtein.priceCents)})
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-[#52525B] shrink-0">Greens &amp; Toppings</dt>
                  <dd className="text-[#18181B] text-right">
                    {activeToppings.length > 0
                      ? activeToppings.map((t) => t.label).join(', ')
                      : 'None'}
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-[#52525B] shrink-0">Spread &amp; Press</dt>
                  <dd className="text-[#18181B] text-right">
                    {activeSpread.label} ·{' '}
                    {selection.toasted ? 'Hearth Toasted' : 'Fresh Unpressed'}
                  </dd>
                </div>
              </dl>

              <div className="pt-4 border-t border-black/[0.08] flex flex-col sm:flex-row sm:items-center gap-3">
                <div className="inline-flex items-center self-start sm:self-auto border border-black/15 bg-white rounded-md">
                  <button
                    type="button"
                    aria-label="Decrease custom sandwich quantity"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    className="w-11 h-11 sm:w-10 sm:h-10 inline-flex items-center justify-center text-[#18181B] hover:bg-[#EFECE6] rounded-l-md cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                  <span className="w-9 text-center font-mono text-sm tabular-nums text-[#18181B]">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    aria-label="Increase custom sandwich quantity"
                    onClick={() => setQuantity((q) => Math.min(12, q + 1))}
                    className="w-11 h-11 sm:w-10 sm:h-10 inline-flex items-center justify-center text-[#18181B] hover:bg-[#EFECE6] rounded-r-md cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleAdd}
                  className={`w-full sm:flex-1 inline-flex items-center justify-center gap-2 px-4 sm:px-5 py-2.5 min-h-11 text-sm font-medium text-white rounded-md transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2D4A3E] ${
                    justAdded
                      ? 'bg-[#2D4A3E]'
                      : 'bg-[#18181B] hover:bg-[#2D4A3E]'
                  }`}
                >
                  {justAdded ? (
                    <>
                      <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Added to Bag</span>
                    </>
                  ) : (
                    <span>
                      Add Sandwich to Bag ·{' '}
                      <span className="font-mono tabular-nums whitespace-nowrap">
                        {formatCents(totalPriceCents)}
                      </span>
                    </span>
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* Right Column: 4-Step Interactive Builder */}
          <div className="lg:col-span-7 space-y-8">
            {/* Step 1: Bread Base */}
            <div>
              <div className="flex items-center justify-between gap-4 mb-3">
                <h3 className="font-display text-lg font-medium text-[#18181B]">
                  1. Choose Fresh Bread Base
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    setSelection(DEFAULT_SELECTION);
                    setQuantity(1);
                  }}
                  className="inline-flex items-center gap-1.5 text-xs text-[#52525B] hover:text-[#18181B] cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Reset</span>
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {SANDWICH_BREADS.map((bread) => {
                  const selected = selection.breadId === bread.id;
                  return (
                    <button
                      key={bread.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() =>
                        setSelection((prev) => ({ ...prev, breadId: bread.id }))
                      }
                      className={`px-4 py-3 min-h-11 text-left rounded-md border transition-colors cursor-pointer flex items-center justify-between gap-3 ${
                        selected
                          ? 'bg-[#18181B] text-white border-[#18181B]'
                          : 'bg-white text-[#18181B] border-black/12 hover:border-black/35'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-medium">{bread.label}</div>
                        {bread.note && (
                          <div
                            className={`text-xs mt-0.5 ${
                              selected ? 'text-white/75' : 'text-[#52525B]'
                            }`}
                          >
                            {bread.note}
                          </div>
                        )}
                      </div>
                      <span className="font-mono text-xs tabular-nums shrink-0">
                        {formatCents(bread.priceCents)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Step 2: Protein / Main Filling */}
            <div className="pt-6 border-t border-black/[0.08]">
              <h3 className="font-display text-lg font-medium text-[#18181B] mb-3">
                2. Choose Main Filling
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {SANDWICH_PROTEINS.map((protein) => {
                  const selected = selection.proteinId === protein.id;
                  return (
                    <button
                      key={protein.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() =>
                        setSelection((prev) => ({
                          ...prev,
                          proteinId: protein.id,
                        }))
                      }
                      className={`px-4 py-3 min-h-11 text-left rounded-md border transition-colors cursor-pointer flex items-center justify-between gap-3 ${
                        selected
                          ? 'bg-[#18181B] text-white border-[#18181B]'
                          : 'bg-white text-[#18181B] border-black/12 hover:border-black/35'
                      }`}
                    >
                      <span className="text-sm font-medium">{protein.label}</span>
                      <span className="font-mono text-xs tabular-nums shrink-0">
                        +{formatCents(protein.priceCents)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Step 3: Cheese & Greens (Multi-select) */}
            <div className="pt-6 border-t border-black/[0.08]">
              <h3 className="font-display text-lg font-medium text-[#18181B] mb-3">
                3. Add Greens, Salsa &amp; Toppings
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {SANDWICH_TOPPINGS.map((topping) => {
                  const selected = selection.toppingIds.includes(topping.id);
                  return (
                    <button
                      key={topping.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => toggleTopping(topping.id)}
                      className={`px-4 py-2.5 min-h-11 text-left rounded-md border transition-colors cursor-pointer flex items-center justify-between gap-3 ${
                        selected
                          ? 'bg-[#2D4A3E] text-white border-[#2D4A3E]'
                          : 'bg-white text-[#18181B] border-black/12 hover:border-black/35'
                      }`}
                    >
                      <span className="text-sm font-medium">{topping.label}</span>
                      <span className="font-mono text-xs tabular-nums shrink-0">
                        +{formatCents(topping.priceCents)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Step 4: Spread & Hearth Toast */}
            <div className="pt-6 border-t border-black/[0.08]">
              <h3 className="font-display text-lg font-medium text-[#18181B] mb-3">
                4. House Spread &amp; Finish
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {SANDWICH_SPREADS.map((spread) => {
                  const selected = selection.spreadId === spread.id;
                  return (
                    <button
                      key={spread.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() =>
                        setSelection((prev) => ({ ...prev, spreadId: spread.id }))
                      }
                      className={`px-4 py-2.5 min-h-11 text-left rounded-md border transition-colors cursor-pointer flex items-center justify-between gap-3 ${
                        selected
                          ? 'bg-[#18181B] text-white border-[#18181B]'
                          : 'bg-white text-[#18181B] border-black/12 hover:border-black/35'
                      }`}
                    >
                      <span className="text-sm font-medium">{spread.label}</span>
                      <span className="font-mono text-xs tabular-nums shrink-0">
                        {spread.priceCents === 0
                          ? 'Included'
                          : `+${formatCents(spread.priceCents)}`}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  aria-pressed={selection.toasted}
                  onClick={() =>
                    setSelection((prev) => ({ ...prev, toasted: !prev.toasted }))
                  }
                  className={`px-4 py-2.5 min-h-10 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                    selection.toasted
                      ? 'bg-[#2D4A3E] text-white border-[#2D4A3E]'
                      : 'bg-white text-[#18181B] border-black/15 hover:border-black/35'
                  }`}
                >
                  {selection.toasted
                    ? 'Hearth Pressed & Toasted (Selected)'
                    : 'Serve Fresh Unpressed (Click to Toast)'}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
