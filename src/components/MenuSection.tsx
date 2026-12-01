import { Plus, Search, X } from 'lucide-react';
import { BAKERY_CATEGORIES } from '../data/bakeryData';
import type { BakeryCategory, BakeryItem, DietaryTag } from '../types/bakery';
import { formatCents } from '../utils/bakeryLogic';
import { BakeryImage } from './BakeryImage';

interface MenuSectionProps {
  items: BakeryItem[];
  selectedCategory: BakeryCategory;
  onSelectCategory: (cat: BakeryCategory) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  selectedDietary: DietaryTag[];
  onToggleDietary: (tag: DietaryTag) => void;
  onClearFilters: () => void;
  onSelectProduct: (item: BakeryItem) => void;
  onQuickAdd: (item: BakeryItem) => void;
  recentlyAddedId: string | null;
}

const DIETARY_OPTIONS: DietaryTag[] = ['Vegan', 'Nut-Free'];

export function MenuSection({
  items,
  selectedCategory,
  onSelectCategory,
  searchQuery,
  onSearchChange,
  selectedDietary,
  onToggleDietary,
  onClearFilters,
  onSelectProduct,
  onQuickAdd,
  recentlyAddedId,
}: MenuSectionProps) {
  const hasActiveFilters =
    selectedCategory !== 'All' ||
    searchQuery.trim().length > 0 ||
    selectedDietary.length > 0;

  return (
    <section id="menu" className="py-16 lg:py-20 border-b border-black/[0.08]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div>
            <p className="text-xs font-medium text-[#52525B]">
              01. Daily Bake Menu
            </p>
            <h2
              className="mt-2 font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#18181B]"
              style={{ textWrap: 'balance' }}
            >
              Fresh from the stone deck
            </h2>
          </div>
          <p className="text-sm text-[#52525B] max-w-md">
            Reserve whole loaves, pastry boxes, and seasonal tarts ahead of your
            visit. All prices in RM include packaging for counter pickup.
          </p>
        </div>

        {/* Filter Toolbar */}
        <div className="mt-8 flex flex-col xl:flex-row xl:items-center justify-between gap-4 pb-6 border-b border-black/[0.08]">
          {/* Category Segmented Tabs */}
          <div
            role="tablist"
            aria-label="Bakery menu categories"
            className="flex flex-wrap items-center gap-1 p-1 bg-[#EFECE6] rounded-lg w-full xl:w-fit"
          >
            {BAKERY_CATEGORIES.map((category) => {
              const isActive = selectedCategory === category;
              return (
                <button
                  key={category}
                  role="tab"
                  type="button"
                  aria-selected={isActive}
                  onClick={() => onSelectCategory(category)}
                  className={`px-3 sm:px-3.5 py-2 min-h-10 sm:min-h-9 text-xs sm:text-sm font-medium rounded-md transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2D4A3E] ${
                    isActive
                      ? 'bg-white text-[#18181B] shadow-xs'
                      : 'text-[#52525B] hover:text-[#18181B]'
                  }`}
                >
                  {category}
                </button>
              );
            })}
          </div>

          <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-3">
            {/* Dietary toggles */}
            <div className="flex items-center gap-2" role="group" aria-label="Dietary preferences">
              {DIETARY_OPTIONS.map((tag) => {
                const active = selectedDietary.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onToggleDietary(tag)}
                    className={`px-3.5 py-2 min-h-10 sm:min-h-9 text-xs font-medium rounded-md border transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#2D4A3E] ${
                      active
                        ? 'bg-[#2D4A3E] text-white border-[#2D4A3E]'
                        : 'bg-transparent text-[#52525B] border-black/15 hover:border-black/35 hover:text-[#18181B]'
                    }`}
                  >
                    {tag}
                  </button>
                );
              })}
            </div>

            {/* Accessible Search */}
            <div className="relative w-full sm:w-64">
              <label htmlFor="menu-search" className="sr-only">
                Search bakery items
              </label>
              <Search
                className="w-4 h-4 text-[#52525B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="menu-search"
                type="search"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Search loaves, pastries..."
                className="w-full pl-9 pr-8 py-2 min-h-10 text-sm bg-white border border-black/15 rounded-md text-[#18181B] placeholder:text-[#52525B]/70 focus:outline-none focus:border-[#2D4A3E]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => onSearchChange('')}
                  aria-label="Clear search query"
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-[#52525B] hover:text-[#18181B] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Product Grid or Empty State */}
        {items.length === 0 ? (
          <div className="py-16 text-center bg-[#EFECE6]/60 rounded-lg mt-8 px-6">
            <p className="font-display text-xl font-medium text-[#18181B]">
              No loaves or pastries match your current filters.
            </p>
            <p className="mt-2 text-sm text-[#52525B]">
              Try clearing your search term or switching back to the full daily menu.
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={onClearFilters}
                className="mt-5 px-5 py-2.5 min-h-10 text-sm font-medium text-white bg-[#18181B] hover:bg-[#2D4A3E] rounded-md transition-colors cursor-pointer"
              >
                Reset All Filters
              </button>
            )}
          </div>
        ) : (
          <div
            data-testid="menu-grid"
            className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8"
          >
            {items.map((item) => {
              const baseVariant = item.variants[0];
              const isJustAdded = recentlyAddedId === item.id;
              const isSoldOut = item.availability === 'Sold Out';

              return (
                <article
                  key={item.id}
                  className="group flex flex-col bg-[#EFECE6]/55 rounded-lg border border-black/[0.07] overflow-hidden transition-transform duration-150 hover:-translate-y-0.5"
                >
                  <button
                    type="button"
                    onClick={() => onSelectProduct(item)}
                    aria-label={`Inspect ${item.name} details`}
                    className="relative aspect-[4/3] w-full overflow-hidden bg-[#EFECE6] cursor-pointer text-left focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#2D4A3E]"
                  >
                    <BakeryImage
                      src={item.imageUrl}
                      alt={item.imageAlt}
                      fallbackTitle={item.name}
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                    />
                  </button>

                  <div className="p-5 flex-1 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between gap-3 text-xs text-[#52525B]">
                        <span>
                          {item.category}
                          <span aria-hidden="true" className="mx-1.5">·</span>
                          {item.batchTime}
                        </span>
                        {item.availability === 'Limited Batch' && (
                          <span className="text-[#2D4A3E] font-medium whitespace-nowrap">
                            Limited Batch
                          </span>
                        )}
                        {isSoldOut && (
                          <span className="text-[#B91C1C] font-medium whitespace-nowrap">
                            Sold Out
                          </span>
                        )}
                      </div>

                      <div className="mt-2 flex items-baseline justify-between gap-4">
                        <h3 className="font-display text-xl font-semibold text-[#18181B] leading-snug">
                          <button
                            type="button"
                            onClick={() => onSelectProduct(item)}
                            className="text-left hover:text-[#2D4A3E] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#2D4A3E]"
                          >
                            {item.name}
                          </button>
                        </h3>
                        <span className="font-mono text-sm font-medium text-[#18181B] tabular-nums shrink-0">
                          {formatCents(baseVariant.priceCents)}
                        </span>
                      </div>

                      <p className="mt-2 text-sm text-[#52525B] leading-relaxed">
                        {item.shortNote}
                      </p>
                    </div>

                    <div className="mt-5 pt-4 border-t border-black/[0.07] flex items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => onSelectProduct(item)}
                        className="text-xs font-medium text-[#52525B] hover:text-[#18181B] underline underline-offset-4 decoration-black/20 cursor-pointer py-2 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#2D4A3E]"
                      >
                        Options &amp; Grains
                      </button>

                      <button
                        type="button"
                        disabled={isSoldOut}
                        onClick={() => onQuickAdd(item)}
                        aria-label={
                          isSoldOut
                            ? `${item.name} is sold out`
                            : `Add ${item.name} (${baseVariant.label}) to bag`
                        }
                        className={`inline-flex items-center gap-1.5 px-4 py-2 min-h-10 text-xs font-medium rounded-md transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2D4A3E] ${
                          isSoldOut
                            ? 'bg-[#EFECE6] text-[#52525B] cursor-not-allowed'
                            : isJustAdded
                              ? 'bg-[#2D4A3E] text-white cursor-pointer'
                              : 'bg-[#18181B] text-white hover:bg-[#2D4A3E] cursor-pointer'
                        }`}
                      >
                        {!isSoldOut && <Plus className="w-3.5 h-3.5" aria-hidden="true" />}
                        <span>
                          {isSoldOut ? 'Sold Out' : isJustAdded ? 'Added' : 'Add to Bag'}
                        </span>
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
