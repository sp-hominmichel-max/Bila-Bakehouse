import { Plus } from 'lucide-react';
import { CRAFT_IMAGE } from '../data/bakeryData';
import type { BakeScheduleEntry, BakeryItem } from '../types/bakery';
import { BakeryImage } from './BakeryImage';

interface ScheduleCraftSectionProps {
  bakeSchedule: BakeScheduleEntry[];
  menuItems: BakeryItem[];
  onQuickAdd: (item: BakeryItem) => void;
  recentlyAddedId: string | null;
}

export function ScheduleCraftSection({
  bakeSchedule,
  menuItems,
  onQuickAdd,
  recentlyAddedId,
}: ScheduleCraftSectionProps) {
  return (
    <section className="py-16 lg:py-20 border-b border-black/[0.08] bg-[#EFECE6]/45">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
        {/* Craft Story & Oven Photo */}
        <div id="craft" className="lg:col-span-5 min-w-0 scroll-mt-24">
          <p className="text-xs font-medium text-[#52525B]">
            03. Milling &amp; Hearth Craft
          </p>
          <h2
            className="mt-2 font-display text-3xl font-semibold tracking-tight text-[#18181B]"
            style={{ textWrap: 'balance' }}
          >
            Whole grain, slow cold proof, steam-baked stone.
          </h2>

          <div className="mt-6 aspect-[4/3] w-full rounded-lg overflow-hidden bg-[#EFECE6]">
            <BakeryImage
              src={CRAFT_IMAGE}
              alt="Baker sliding scored sourdough loaves onto a stone deck oven with a wooden peel"
              fallbackTitle="Bila² Bakehouse Hearth Oven"
              loading="eager"
              className="w-full h-full object-cover"
            />
          </div>

          <p className="mt-6 text-sm sm:text-base leading-relaxed text-[#52525B]">
            We mill Red Fife, spelt, and dark rye berries on a 40-inch Osttiroler
            granite stone mill each afternoon. Freshly bolted flour retains its
            sweet wheat germ oils, giving our loaves a custard-soft interior and a
            crust that stays crisp until evening.
          </p>
        </div>

        {/* Daily Oven Schedule Table */}
        <div id="schedule" className="lg:col-span-7 min-w-0 scroll-mt-24">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-black/[0.08]">
            <div>
              <p className="text-xs font-medium text-[#52525B]">
                04. Today&apos;s Bake Schedule
              </p>
              <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-[#18181B]">
                From deck oven to counter
              </h2>
            </div>
            <p className="text-xs text-[#52525B]">
              All times MYT (Kuala Lumpur) · Reserve ahead to lock your batch
            </p>
          </div>

          <div className="mt-2 overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-black/[0.08] text-xs text-[#52525B]">
                  <th scope="col" className="py-3 pr-2.5 sm:pr-4 font-medium">
                    Batch
                  </th>
                  <th scope="col" className="py-3 pr-2.5 sm:pr-4 font-medium">
                    Bake Item
                  </th>
                  <th scope="col" className="py-3 pr-4 font-medium hidden sm:table-cell">
                    Yield
                  </th>
                  <th scope="col" className="py-3 pr-2.5 sm:pr-4 font-medium">
                    Status
                  </th>
                  <th scope="col" className="py-3 text-right font-medium">
                    Reserve
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/[0.07] text-sm">
                {bakeSchedule.map((entry) => {
                  const matchedItem = menuItems.find(
                    (b) => b.id === entry.itemId,
                  );
                  const isAdded = recentlyAddedId === entry.itemId;
                  const isSoldOut =
                    entry.status === 'Sold Out' ||
                    matchedItem?.availability === 'Sold Out';

                  return (
                    <tr key={entry.id} className="hover:bg-white/60 transition-colors">
                      <td className="py-3.5 sm:py-4 pr-2.5 sm:pr-4 font-mono text-xs text-[#18181B] tabular-nums whitespace-nowrap">
                        {entry.time}
                      </td>
                      <td className="py-3.5 sm:py-4 pr-2.5 sm:pr-4">
                        <div className="font-medium text-[#18181B]">
                          {entry.itemName}
                        </div>
                        <div className="text-xs text-[#52525B]">
                          {entry.category}
                        </div>
                      </td>
                      <td className="py-3.5 sm:py-4 pr-4 font-mono text-xs text-[#52525B] tabular-nums hidden sm:table-cell whitespace-nowrap">
                        {entry.batchSize}
                      </td>
                      <td className="py-3.5 sm:py-4 pr-2.5 sm:pr-4 text-xs whitespace-nowrap">
                        <span
                          className={
                            entry.status === 'Out of Oven'
                              ? 'text-[#2D4A3E] font-medium'
                              : entry.status === 'Sold Out'
                                ? 'text-[#B91C1C] font-medium'
                                : 'text-[#52525B]'
                          }
                        >
                          {entry.status}
                        </span>
                      </td>
                      <td className="py-3.5 sm:py-4 text-right whitespace-nowrap">
                        {matchedItem && (
                          <button
                            type="button"
                            disabled={isSoldOut}
                            onClick={() => onQuickAdd(matchedItem)}
                            aria-label={
                              isSoldOut
                                ? `${entry.itemName} is sold out`
                                : `Reserve ${entry.itemName} from ${entry.time} batch`
                            }
                            className={`inline-flex items-center gap-1 px-3 py-1.5 min-h-9 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#2D4A3E] ${
                              isSoldOut
                                ? 'bg-[#EFECE6] text-[#52525B] border-black/10 cursor-not-allowed'
                                : isAdded
                                  ? 'bg-[#2D4A3E] text-white border-[#2D4A3E] cursor-pointer'
                                  : 'bg-white text-[#18181B] border-black/15 hover:border-[#18181B] cursor-pointer'
                            }`}
                          >
                            {!isSoldOut && <Plus className="w-3.5 h-3.5" aria-hidden="true" />}
                            <span>
                              {isSoldOut ? 'Sold Out' : isAdded ? 'Added' : 'Add'}
                            </span>
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
}
