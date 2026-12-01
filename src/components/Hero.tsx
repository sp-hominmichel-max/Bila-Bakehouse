import { ArrowRight } from 'lucide-react';
import { HERO_IMAGE } from '../data/bakeryData';
import { BakeryImage } from './BakeryImage';

export function Hero() {
  return (
    <section
      id="top"
      className="border-b border-black/[0.08] bg-[#F7F6F3]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 sm:pt-10 pb-12 lg:pt-14 lg:pb-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-between py-2">
            <div>
              <p className="text-sm text-[#52525B] mb-5">
                Counter Pickup Daily
                <span aria-hidden="true" className="mx-2">·</span>
                8:00am – 4:00pm
              </p>

              <h1
                className="font-display text-4xl sm:text-5xl lg:text-[3.5rem] font-semibold leading-[1.08] tracking-tight text-[#18181B] max-w-xl"
                style={{ textWrap: 'balance' }}
              >
                Stone-milled loaves, pulled warm at dawn.
              </h1>

              <p className="mt-6 text-base sm:text-lg leading-relaxed text-[#52525B] max-w-lg">
                Every morning starts with regional organic wheat milled in-house,
                36-hour cold-fermented sourdough, daily loaves, custom counter
                sandwiches, whole cakes, strudels, and tarts baked fresh for pickup.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <a
                  href="#menu"
                  className="inline-flex items-center gap-2 px-6 py-3 min-h-11 text-sm font-medium text-white bg-[#2D4A3E] hover:bg-[#233B31] rounded-md transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2D4A3E]"
                >
                  <span>Order Today&apos;s Bake</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </a>

                <a
                  href="#schedule"
                  className="inline-flex items-center px-5 py-3 min-h-11 text-sm font-medium text-[#18181B] border border-black/15 hover:border-black/40 rounded-md transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2D4A3E]"
                >
                  View Oven Schedule
                </a>
              </div>
            </div>

            <div className="mt-10 pt-6 border-t border-black/[0.08] flex flex-wrap items-center gap-x-4 sm:gap-x-6 gap-y-2 text-xs text-[#52525B]">
              <span>Same-Day Counter Pickup</span>
              <span aria-hidden="true">·</span>
              <span>Whole Loaves Sliced on Request</span>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative w-full aspect-[16/10] lg:aspect-auto lg:h-full min-h-[280px] lg:min-h-[420px] rounded-lg overflow-hidden bg-[#EFECE6]">
              <BakeryImage
                src={HERO_IMAGE}
                alt="Sunlit limestone bakery counter displaying blistered country sourdough loaves and golden croissants"
                fallbackTitle="Bila² Bakehouse Counter"
                loading="eager"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>

        {/* Full-width 4-column specification strip below hero split */}
        <dl className="mt-12 pt-8 border-t border-black/[0.08] grid grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-8">
          <div>
            <dt className="text-xs text-[#52525B]">Flour Mill</dt>
            <dd className="mt-1 font-display text-lg font-medium text-[#18181B]">
              100% Regional Grain
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[#52525B]">Fermentation</dt>
            <dd className="mt-1 font-display text-lg font-medium text-[#18181B]">
              <span className="font-mono tabular-nums">36</span>-Hour Cold Proof
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[#52525B]">Daily Menu Selection</dt>
            <dd className="mt-1 font-display text-lg font-medium text-[#18181B]">
              <span className="font-mono tabular-nums">17</span> Breads, Cakes &amp; Tarts
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[#52525B]">Counter Pickup</dt>
            <dd className="mt-1 font-display text-lg font-medium text-[#18181B]">
              <span className="font-mono tabular-nums">8:00am – 4:00pm</span> Daily
            </dd>
          </div>
        </dl>
      </div>
    </section>
  );
}
