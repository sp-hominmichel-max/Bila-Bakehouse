import { ShieldUser } from 'lucide-react';
import { BAKERY_LOCATION } from '../data/bakeryData';

interface FooterProps {
  onOpenAdminLogin: () => void;
}

export function Footer({ onOpenAdminLogin }: FooterProps) {
  return (
    <footer id="visit" className="bg-[#F7F6F3] py-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-12 border-b border-black/[0.08]">
          <div className="md:col-span-5">
            <p className="font-display text-2xl font-semibold text-[#18181B]">
              Bila² Bakehouse
            </p>
            <p className="mt-3 text-sm leading-relaxed text-[#52525B] max-w-sm">
              A neighborhood grain mill and hearth bakery at UTM KL crafting
              sourdough, daily loaves, custom sandwiches, whole cakes, strudels,
              and tarts until sellout.
            </p>
          </div>

          <div className="md:col-span-3 space-y-2 text-sm">
            <h3 className="text-xs font-medium text-[#52525B]">
              Bakery Counter
            </h3>
            <p className="text-[#18181B]">{BAKERY_LOCATION.name}</p>
            <p className="text-[#52525B]">{BAKERY_LOCATION.street}</p>
            <p className="text-[#52525B]">{BAKERY_LOCATION.cityPostal}</p>
            <p className="text-[#52525B] font-mono text-xs pt-1">
              {BAKERY_LOCATION.phone}
            </p>
          </div>

          <div className="md:col-span-4 space-y-2 text-sm">
            <h3 className="text-xs font-medium text-[#52525B]">
              Hours &amp; Counter Pickup
            </h3>
            <div className="flex justify-between gap-4 text-[#18181B]">
              <span>Counter Pickup (Daily)</span>
              <span className="font-mono text-xs tabular-nums">8:00am – 4:00pm</span>
            </div>
            <div className="flex justify-between gap-4 text-[#52525B]">
              <span>Monday – Sunday</span>
              <span className="font-mono text-xs tabular-nums">Open 7 Days</span>
            </div>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#52525B]">
          <div className="flex items-center gap-1.5">
            <p>© {new Date().getFullYear()} Bila² Bakehouse. Baked fresh daily.</p>
            <button
              type="button"
              onClick={onOpenAdminLogin}
              aria-label="Admin sign in"
              title="Admin sign in"
              data-testid="staff-login-trigger"
              className="inline-flex items-center justify-center w-8 h-8 rounded-md text-[#52525B]/45 hover:text-[#18181B] hover:bg-black/[0.04] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2D4A3E] focus-visible:text-[#18181B]"
            >
              <ShieldUser className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-6">
            <a href="#menu" className="hover:text-[#18181B] transition-colors">
              Daily Menu
            </a>
            <a href="#sandwich" className="hover:text-[#18181B] transition-colors">
              Build Sandwich
            </a>
            <a href="#schedule" className="hover:text-[#18181B] transition-colors">
              Bake Schedule
            </a>
            <a href="#craft" className="hover:text-[#18181B] transition-colors">
              Our Craft
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
