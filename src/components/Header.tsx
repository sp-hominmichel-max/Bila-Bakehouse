import { useState } from 'react';
import { Menu, ShoppingBag, X } from 'lucide-react';

interface HeaderProps {
  itemCount: number;
  onOpenBag: () => void;
  onOpenAdmin: () => void;
}

const NAV_LINKS = [
  { href: '#menu', label: 'Daily Menu' },
  { href: '#sandwich', label: 'Build Sandwich' },
  { href: '#schedule', label: 'Bake Schedule' },
  { href: '#visit', label: 'Visit' },
];

export function Header({ itemCount, onOpenBag, onOpenAdmin }: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 bg-[#F7F6F3]/95 backdrop-blur-sm border-b border-black/[0.08]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3 lg:gap-6 xl:gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <a
          href="#top"
          className="font-display text-lg sm:text-xl font-semibold tracking-tight text-[#18181B] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#2D4A3E]"
        >
          Bila² Bakehouse
        </a>

        {/* Zone 2: 5 Single-line Text Navigation Links (Laptop & Desktop >= 1024px) */}
        <nav
          aria-label="Primary"
          className="hidden lg:flex items-center gap-5 xl:gap-7 text-sm font-medium text-[#52525B]"
        >
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="hover:text-[#18181B] hover:underline underline-offset-4 decoration-black/30 transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#2D4A3E]"
            >
              {link.label}
            </a>
          ))}
          <button
            type="button"
            onClick={onOpenAdmin}
            className="hover:text-[#18181B] hover:underline underline-offset-4 decoration-black/30 transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#2D4A3E]"
          >
            Admin View
          </button>
        </nav>

        {/* Zone 3: 1 Primary Action + Mobile/Tablet Menu Trigger */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={onOpenBag}
            aria-label={`Open order bag (${itemCount} ${itemCount === 1 ? 'item' : 'items'})`}
            className="inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 min-h-10 text-sm font-medium text-white bg-[#18181B] hover:bg-[#2D4A3E] rounded-md transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2D4A3E]"
          >
            <ShoppingBag className="w-4 h-4" aria-hidden="true" />
            <span>Bag</span>
            <span className="font-mono text-xs tabular-nums">({itemCount})</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="lg:hidden inline-flex items-center justify-center w-11 h-11 text-[#18181B] hover:bg-[#EFECE6] rounded-md transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#2D4A3E]"
          >
            {mobileMenuOpen ? (
              <X className="w-5 h-5" aria-hidden="true" />
            ) : (
              <Menu className="w-5 h-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <nav
          aria-label="Mobile"
          className="lg:hidden border-t border-black/[0.08] bg-[#F7F6F3] px-4 sm:px-6 py-3 flex flex-col gap-1"
        >
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              onClick={() => setMobileMenuOpen(false)}
              className="min-h-11 flex items-center text-base font-medium text-[#18181B] hover:text-[#2D4A3E] transition-colors"
            >
              {link.label}
            </a>
          ))}
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              onOpenAdmin();
            }}
            className="min-h-11 flex items-center text-left text-base font-medium text-[#18181B] hover:text-[#2D4A3E] transition-colors cursor-pointer"
          >
            Admin View
          </button>
        </nav>
      )}
    </header>
  );
}
