import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  CalendarClock,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { BAKERY_CATEGORIES, BAKERY_LOCATION } from '../data/bakeryData';
import type {
  AdminSection,
  BakeScheduleEntry,
  BakeryCategory,
  BakeryItem,
  ChatbotLogEntry,
  ChatMessageSource,
  KitchenNote,
  KitchenNoteTag,
  OrderConfirmation,
  OrderStatus,
} from '../types/bakery';
import {
  BAKERY_AVAILABILITY_OPTIONS,
  BAKE_SCHEDULE_STATUS_OPTIONS,
  KITCHEN_NOTE_TAGS,
  ORDER_STATUSES,
  calculateAdminMetrics,
  calculateSalesDashboard,
  filterBakeryItems,
  filterChatbotLog,
  filterOrdersForAdmin,
  formatCents,
  formatOrderTimestamp,
  getOrderStatus,
  getStockWatchSummary,
} from '../utils/bakeryLogic';

interface AdminViewProps {
  orders: OrderConfirmation[];
  menuItems: BakeryItem[];
  bakeSchedule: BakeScheduleEntry[];
  kitchenNotes: KitchenNote[];
  chatbotLog: ChatbotLogEntry[];
  adminUsername?: string;
  onExitAdmin: () => void;
  onSignOut: () => void;
  onUpdateOrderStatus: (orderNumber: string, nextStatus: OrderStatus) => void;
  onLoadSampleOrders: () => void;
  onClearOrders: () => void;
  onUpdateMenuAvailability: (
    itemId: string,
    availability: BakeryItem['availability'],
  ) => void;
  onUpdateMenuBasePrice: (itemId: string, nextPriceCents: number) => void;
  onAddMenuItem: (item: BakeryItem) => void;
  onResetMenu: () => void;
  onUpdateScheduleEntry: (
    entryId: string,
    patch: Partial<Pick<BakeScheduleEntry, 'status' | 'batchSize'>>,
  ) => void;
  onResetSchedule: () => void;
  onAddKitchenNote: (text: string, tag: KitchenNoteTag) => void;
  onToggleKitchenNote: (noteId: string) => void;
  onDeleteKitchenNote: (noteId: string) => void;
  onDeleteChatbotEntry: (entryId: string) => void;
  onClearChatbotLog: () => void;
  onLoadSampleChatbotLog: () => void;
}

const SECTION_META: Record<
  AdminSection,
  { label: string; subtitle: string }
> = {
  dashboard: {
    label: 'Dashboard',
    subtitle:
      'Daily sales performance (RM + 6% SST), kitchen notes, stock watch, and recent chatbot messages.',
  },
  orders: {
    label: 'Pickup Orders',
    subtitle: 'Manage counter reservations, preparation status, and pickup readiness.',
  },
  menu: {
    label: 'Menu & Availability',
    subtitle: 'Adjust daily pricing, toggle stock states, or publish new bakery items.',
  },
  schedule: {
    label: 'Bake Schedule',
    subtitle: 'Update deck oven batches and yield counts shown on the storefront.',
  },
  chat: {
    label: 'Chatbot Messages',
    subtitle: 'Review customer questions sent to the storefront counter assistant and its replies.',
  },
};

function getOrderStatusTextClass(status: OrderStatus): string {
  switch (status) {
    case 'Ready for Pickup':
      return 'text-[#2D4A3E] font-medium';
    case 'Baking':
      return 'text-[#B45309] font-medium';
    case 'Picked Up':
      return 'text-[#52525B]';
    case 'Cancelled':
      return 'text-[#B91C1C]';
    default:
      return 'text-[#18181B] font-medium';
  }
}

function getAvailabilityTextClass(
  availability: BakeryItem['availability'],
): string {
  switch (availability) {
    case 'Sold Out':
      return 'text-[#B91C1C] font-medium';
    case 'Limited Batch':
      return 'text-[#B45309] font-medium';
    default:
      return 'text-[#2D4A3E] font-medium';
  }
}

function getScheduleStatusTextClass(status: BakeScheduleEntry['status']): string {
  switch (status) {
    case 'Out of Oven':
      return 'text-[#2D4A3E] font-medium';
    case 'Sold Out':
      return 'text-[#B91C1C] font-medium';
    case 'Cooling':
      return 'text-[#B45309] font-medium';
    default:
      return 'text-[#18181B]';
  }
}

function getKitchenNoteTagTextClass(tag: KitchenNoteTag): string {
  switch (tag) {
    case 'Urgent':
      return 'text-[#B91C1C] font-semibold';
    case 'Deck Oven':
      return 'text-[#B45309] font-medium';
    case 'Pastry Bench':
      return 'text-[#2D4A3E] font-medium';
    default:
      return 'text-[#52525B] font-medium';
  }
}

export function AdminView({
  orders,
  menuItems,
  bakeSchedule,
  kitchenNotes,
  chatbotLog,
  adminUsername,
  onExitAdmin,
  onSignOut,
  onUpdateOrderStatus,
  onLoadSampleOrders,
  onClearOrders,
  onUpdateMenuAvailability,
  onUpdateMenuBasePrice,
  onAddMenuItem,
  onResetMenu,
  onUpdateScheduleEntry,
  onResetSchedule,
  onAddKitchenNote,
  onToggleKitchenNote,
  onDeleteKitchenNote,
  onDeleteChatbotEntry,
  onClearChatbotLog,
  onLoadSampleChatbotLog,
}: AdminViewProps) {
  const [activeSection, setActiveSection] = useState<AdminSection>('dashboard');

  // Kitchen note composer state
  const [noteInput, setNoteInput] = useState<string>('');
  const [noteTag, setNoteTag] = useState<KitchenNoteTag>('Prep');
  const [noteError, setNoteError] = useState<string>('');

  // Orders filters
  const [orderStatusFilter, setOrderStatusFilter] = useState<OrderStatus | 'All'>('All');
  const [orderSearch, setOrderSearch] = useState<string>('');

  // Chatbot log filters
  const [chatSourceFilter, setChatSourceFilter] = useState<'All' | ChatMessageSource>('All');
  const [chatSearch, setChatSearch] = useState<string>('');

  // Menu filters & add-item form
  const [menuCategory, setMenuCategory] = useState<BakeryCategory>('All');
  const [menuSearch, setMenuSearch] = useState<string>('');
  const [showAddForm, setShowAddForm] = useState<boolean>(false);
  const [newName, setNewName] = useState<string>('');
  const [newCategory, setNewCategory] =
    useState<Exclude<BakeryCategory, 'All'>>('Sourdough');
  const [newBatchTime, setNewBatchTime] = useState<string>('11:00 Batch');
  const [newFormatLabel, setNewFormatLabel] = useState<string>('Whole Piece');
  const [newPriceRm, setNewPriceRm] = useState<string>('12.00');
  const [newShortNote, setNewShortNote] = useState<string>('');
  const [newAvailability, setNewAvailability] =
    useState<BakeryItem['availability']>('In Stock');
  const [addFormError, setAddFormError] = useState<string>('');

  // Inline price draft tracking per itemId
  const [priceDrafts, setPriceDrafts] = useState<Record<string, string>>({});

  const metrics = useMemo(
    () => calculateAdminMetrics(orders, menuItems),
    [orders, menuItems],
  );

  const salesSummary = useMemo(
    () => calculateSalesDashboard(orders, menuItems),
    [orders, menuItems],
  );

  const stockWatch = useMemo(
    () => getStockWatchSummary(menuItems, bakeSchedule),
    [menuItems, bakeSchedule],
  );

  const customerInstructionOrders = useMemo(
    () =>
      orders.filter(
        (order) =>
          order.notes.trim().length > 0 && getOrderStatus(order) !== 'Cancelled',
      ),
    [orders],
  );

  const openKitchenNotesCount = useMemo(
    () => kitchenNotes.filter((note) => !note.done).length,
    [kitchenNotes],
  );

  const filteredOrders = useMemo(
    () => filterOrdersForAdmin(orders, orderStatusFilter, orderSearch),
    [orders, orderStatusFilter, orderSearch],
  );

  const filteredMenuItems = useMemo(
    () => filterBakeryItems(menuItems, menuCategory, menuSearch, []),
    [menuItems, menuCategory, menuSearch],
  );

  const filteredChatLog = useMemo(
    () => filterChatbotLog(chatbotLog, chatSourceFilter, chatSearch),
    [chatbotLog, chatSourceFilter, chatSearch],
  );

  const handleSubmitKitchenNote = (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = noteInput.trim();
    if (trimmed.length < 2) {
      setNoteError('Enter a kitchen note (at least 2 characters).');
      return;
    }
    onAddKitchenNote(trimmed, noteTag);
    setNoteInput('');
    setNoteError('');
  };

  const handlePriceCommit = (item: BakeryItem) => {
    const draft = priceDrafts[item.id];
    if (draft === undefined) return;

    const parsed = Number.parseFloat(draft);
    if (Number.isFinite(parsed) && parsed >= 0.5) {
      onUpdateMenuBasePrice(item.id, Math.round(parsed * 100));
    }

    setPriceDrafts((prev) => {
      const next = { ...prev };
      delete next[item.id];
      return next;
    });
  };

  const handleCreateMenuItem = (event: React.FormEvent) => {
    event.preventDefault();
    const trimmedName = newName.trim();
    const trimmedNote = newShortNote.trim();
    const trimmedFormat = newFormatLabel.trim() || 'Standard Portion';
    const parsedPrice = Number.parseFloat(newPriceRm);

    if (trimmedName.length < 2) {
      setAddFormError('Please enter an item name (at least 2 characters).');
      return;
    }
    if (!Number.isFinite(parsedPrice) || parsedPrice < 0.5) {
      setAddFormError('Please enter a valid price in RM (minimum RM 0.50).');
      return;
    }

    const priceCents = Math.round(parsedPrice * 100);
    const slug = trimmedName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');

    const createdItem: BakeryItem = {
      id: `${slug || 'bakery-item'}-${Date.now()}`,
      name: trimmedName,
      category: newCategory,
      batchTime: newBatchTime.trim() || '11:00 Batch',
      shortNote:
        trimmedNote || 'Freshly baked in small batches at our UTM KL deck oven.',
      description:
        trimmedNote ||
        'Prepared daily by the Bila² Bakehouse kitchen team for counter pickup at UTM KL.',
      grainSpec: 'Artisan Stone-Milled Flour · Small-Batch Bake',
      fermentation: 'Slow cold ferment',
      allergens: ['Wheat'],
      dietaryTags: ['Nut-Free'],
      imageUrl: '',
      imageAlt: `${trimmedName} baked fresh at Bila² Bakehouse`,
      availability: newAvailability,
      variants: [
        {
          id: 'standard',
          label: trimmedFormat,
          priceCents,
        },
      ],
    };

    onAddMenuItem(createdItem);
    setNewName('');
    setNewShortNote('');
    setNewPriceRm('12.00');
    setNewFormatLabel('Whole Piece');
    setNewAvailability('In Stock');
    setAddFormError('');
    setShowAddForm(false);
  };

  const navItems: {
    id: AdminSection;
    label: string;
    shortLabel: string;
    count: number;
    icon: typeof ClipboardList;
  }[] = [
    {
      id: 'dashboard',
      label: 'Dashboard',
      shortLabel: 'Dashboard',
      count: openKitchenNotesCount + stockWatch.flaggedItems.length,
      icon: LayoutDashboard,
    },
    {
      id: 'orders',
      label: 'Pickup Orders',
      shortLabel: 'Orders',
      count: orders.length,
      icon: ClipboardList,
    },
    {
      id: 'menu',
      label: 'Menu & Availability',
      shortLabel: 'Menu',
      count: menuItems.length,
      icon: UtensilsCrossed,
    },
    {
      id: 'schedule',
      label: 'Bake Schedule',
      shortLabel: 'Schedule',
      count: bakeSchedule.length,
      icon: CalendarClock,
    },
    {
      id: 'chat',
      label: 'Chatbot Messages',
      shortLabel: 'Chat',
      count: chatbotLog.length,
      icon: MessageSquare,
    },
  ];

  return (
    <div
      data-testid="admin-view"
      className="min-h-screen flex flex-col bg-[#F7F6F3] text-[#18181B] overflow-x-clip"
    >
      {/* Contextual Top Header */}
      <header className="sticky top-0 z-40 h-16 bg-white/95 backdrop-blur-sm border-b border-black/[0.08]">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-8 flex items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 sm:gap-2 text-xs sm:text-sm min-w-0">
            <span className="font-display font-semibold text-base sm:text-lg text-[#18181B] truncate">
              Bila² Bakehouse
            </span>
            <span aria-hidden="true" className="text-[#52525B] shrink-0">
              /
            </span>
            <span className="font-medium text-[#18181B] whitespace-nowrap shrink-0">
              Admin
              <span className="hidden sm:inline"> View</span>
            </span>
            <span
              aria-hidden="true"
              className="hidden md:inline text-[#52525B]"
            >
              /
            </span>
            <span className="hidden md:inline text-[#52525B] truncate">
              {SECTION_META[activeSection].label}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onSignOut}
              aria-label="Sign out of Admin View"
              className="inline-flex items-center gap-1.5 px-3 py-2 min-h-10 text-xs sm:text-sm font-medium text-[#18181B] bg-white border border-black/15 hover:border-[#B91C1C] hover:text-[#B91C1C] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2D4A3E]"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              <span>Sign Out</span>
            </button>
            <button
              type="button"
              onClick={onExitAdmin}
              className="inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 min-h-10 text-xs sm:text-sm font-medium text-white bg-[#18181B] hover:bg-[#2D4A3E] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2D4A3E]"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span className="sm:hidden">Storefront</span>
              <span className="hidden sm:inline">Back to Storefront</span>
            </button>
          </div>
        </div>
      </header>

      {/* Workspace Body */}
      <div className="flex-1 max-w-7xl w-full min-w-0 mx-auto px-4 sm:px-8 py-6 sm:py-8 flex flex-col lg:flex-row gap-6 lg:gap-8">
        {/* Desktop Sidebar Navigation */}
        <aside
          aria-label="Admin sections"
          className="hidden lg:flex lg:flex-col w-60 shrink-0 gap-6"
        >
          <nav className="flex flex-col gap-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveSection(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`w-full px-3.5 py-2.5 min-h-10 rounded-md flex items-center justify-between gap-3 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    isActive
                      ? 'bg-white text-[#18181B] border border-black/[0.08]'
                      : 'text-[#52525B] hover:text-[#18181B] hover:bg-white/60 border border-transparent'
                  }`}
                >
                  <span className="inline-flex items-center gap-2.5">
                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </span>
                  <span className="font-mono text-xs tabular-nums text-[#52525B]">
                    {item.count}
                  </span>
                </button>
              );
            })}
          </nav>

          <div className="pt-5 border-t border-black/[0.08] text-xs text-[#52525B] space-y-1.5">
            <p className="font-medium text-[#18181B]">Counter Operations</p>
            {adminUsername && (
              <p className="text-[#2D4A3E] font-medium">
                Signed in: {adminUsername}
              </p>
            )}
            <p>{BAKERY_LOCATION.name}</p>
            <p>Daily Pickup · 8:00am – 4:00pm</p>
            <p className="font-mono tabular-nums">SST Rate · 6%</p>
          </div>
        </aside>

        {/* Mobile Section Tabs */}
        <div className="lg:hidden">
          <div
            role="tablist"
            aria-label="Admin sections"
            className="flex flex-wrap sm:grid sm:grid-cols-5 gap-1 p-1 bg-[#EFECE6] rounded-lg"
          >
            {navItems.map((item) => {
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  role="tab"
                  type="button"
                  aria-selected={isActive}
                  onClick={() => setActiveSection(item.id)}
                  className={`flex-1 min-w-[30%] sm:min-w-0 px-2 py-2 min-h-10 text-xs font-medium rounded-md transition-colors whitespace-nowrap truncate cursor-pointer ${
                    isActive
                      ? 'bg-white text-[#18181B] shadow-xs'
                      : 'text-[#52525B] hover:text-[#18181B]'
                  }`}
                >
                  {item.shortLabel} ({item.count})
                </button>
              );
            })}
          </div>
        </div>

        {/* Main Content Viewport */}
        <main className="flex-1 min-w-0 space-y-6">
          {/* Section Title */}
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#18181B]">
                {SECTION_META[activeSection].label}
              </h1>
              <p className="mt-1 text-sm text-[#52525B]">
                {SECTION_META[activeSection].subtitle}
              </p>
            </div>
          </div>

          {/* Flat Summary Metric Strip (Single-Elevation, Tabular Numerals) */}
          <dl className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-black/[0.08] border border-black/[0.08] rounded-lg overflow-hidden">
            <div className="p-4 sm:p-5 bg-white">
              <dt className="text-xs text-[#52525B]">Total Orders</dt>
              <dd
                data-testid="metric-total-orders"
                className="mt-1 font-mono text-xl sm:text-2xl font-semibold tabular-nums text-[#18181B]"
              >
                {metrics.totalOrders}
              </dd>
            </div>
            <div className="p-4 sm:p-5 bg-white">
              <dt className="text-xs text-[#52525B]">Active Queue</dt>
              <dd
                data-testid="metric-active-orders"
                className="mt-1 font-mono text-xl sm:text-2xl font-semibold tabular-nums text-[#18181B]"
              >
                {metrics.activeOrders}
              </dd>
            </div>
            <div className="p-4 sm:p-5 bg-white">
              <dt className="text-xs text-[#52525B]">Ready for Pickup</dt>
              <dd
                data-testid="metric-ready-orders"
                className="mt-1 font-mono text-xl sm:text-2xl font-semibold tabular-nums text-[#2D4A3E]"
              >
                {metrics.readyForPickup}
              </dd>
            </div>
            <div className="p-4 sm:p-5 bg-white">
              <dt className="text-xs text-[#52525B]">Revenue (incl. 6% SST)</dt>
              <dd
                data-testid="metric-revenue"
                className="mt-1 font-mono text-xl sm:text-2xl font-semibold tabular-nums text-[#18181B]"
              >
                {formatCents(metrics.grossRevenueCents)}
              </dd>
            </div>
          </dl>

          {/* SECTION 0: DASHBOARD (SALES, KITCHEN NOTES, STOCK WATCH) */}
          {activeSection === 'dashboard' && (
            <section aria-label="Dashboard Overview" className="space-y-6">
              {/* Panel 1: Sales Overview */}
              <div
                data-testid="dashboard-sales"
                className="bg-white border border-black/[0.08] rounded-lg overflow-hidden"
              >
                <div className="px-5 py-4 border-b border-black/[0.08] flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-lg sm:text-xl font-semibold text-[#18181B]">
                      Sales Overview
                    </h2>
                    <p className="text-xs text-[#52525B] mt-0.5">
                      Excludes cancelled orders · Ringgit Malaysia (RM) with 6% SST breakdown
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {orders.length === 0 ? null : (
                      <button
                        type="button"
                        onClick={() => setActiveSection('orders')}
                        className="px-3 py-1.5 min-h-9 text-xs font-medium text-[#18181B] bg-white border border-black/15 hover:border-[#18181B] rounded-md transition-colors whitespace-nowrap cursor-pointer"
                      >
                        View All Orders
                      </button>
                    )}
                  </div>
                </div>

                {salesSummary.validOrderCount === 0 ? (
                  <div className="py-10 px-6 text-center">
                    <p className="font-display text-lg font-medium text-[#18181B]">
                      No sales recorded yet
                    </p>
                    <p className="mt-1.5 text-sm text-[#52525B] max-w-md mx-auto">
                      {salesSummary.cancelledOrderCount > 0
                        ? 'All recorded orders are currently marked Cancelled. Place a new order or load sample counter orders to inspect sales figures.'
                        : 'Place a counter pickup order on the storefront or load sample counter orders to preview category revenue and 6% SST totals.'}
                    </p>
                    <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                      <button
                        type="button"
                        onClick={onLoadSampleOrders}
                        className="px-4 py-2 min-h-10 text-sm font-medium text-white bg-[#2D4A3E] hover:bg-[#233B31] rounded-md transition-colors whitespace-nowrap cursor-pointer"
                      >
                        Load Sample Orders
                      </button>
                      <button
                        type="button"
                        onClick={onExitAdmin}
                        className="px-4 py-2 min-h-10 text-sm font-medium text-[#18181B] bg-white border border-black/15 hover:border-[#18181B] rounded-md transition-colors whitespace-nowrap cursor-pointer"
                      >
                        Go to Storefront
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    {/* Financial Breakdown Strip */}
                    <dl className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-px bg-black/[0.08] border-b border-black/[0.08]">
                      <div className="p-4 sm:px-5 bg-white">
                        <dt className="text-xs text-[#52525B]">Gross Sales</dt>
                        <dd
                          data-testid="sales-gross"
                          className="mt-1 font-mono text-lg sm:text-xl font-semibold tabular-nums text-[#18181B]"
                        >
                          {formatCents(salesSummary.grossRevenueCents)}
                        </dd>
                      </div>
                      <div className="p-4 sm:px-5 bg-white">
                        <dt className="text-xs text-[#52525B]">Net Subtotal</dt>
                        <dd
                          data-testid="sales-subtotal"
                          className="mt-1 font-mono text-lg sm:text-xl font-semibold tabular-nums text-[#18181B]"
                        >
                          {formatCents(salesSummary.subtotalCents)}
                        </dd>
                      </div>
                      <div className="p-4 sm:px-5 bg-white">
                        <dt className="text-xs text-[#52525B]">6% SST Collected</dt>
                        <dd
                          data-testid="sales-sst"
                          className="mt-1 font-mono text-lg sm:text-xl font-semibold tabular-nums text-[#2D4A3E]"
                        >
                          {formatCents(salesSummary.taxCents)}
                        </dd>
                      </div>
                      <div className="p-4 sm:px-5 bg-white">
                        <dt className="text-xs text-[#52525B]">Avg. Order</dt>
                        <dd className="mt-1 font-mono text-lg sm:text-xl font-semibold tabular-nums text-[#18181B]">
                          {formatCents(salesSummary.averageOrderCents)}
                        </dd>
                      </div>
                      <div className="p-4 sm:px-5 bg-white col-span-2 sm:col-span-2 lg:col-span-1">
                        <dt className="text-xs text-[#52525B]">Units Sold</dt>
                        <dd className="mt-1 font-mono text-lg sm:text-xl font-semibold tabular-nums text-[#18181B]">
                          {salesSummary.unitsSold}
                        </dd>
                      </div>
                    </dl>

                    {/* Three-Column Breakdown inside single-elevation card */}
                    <div className="grid grid-cols-1 lg:grid-cols-3 divide-y lg:divide-y-0 lg:divide-x divide-black/[0.08]">
                      {/* Category Breakdown */}
                      <div className="p-5 space-y-3">
                        <h3 className="text-xs font-semibold uppercase tracking-wider text-[#52525B]">
                          Category Mix (Net)
                        </h3>
                        <ul className="space-y-3">
                          {salesSummary.byCategory.map((cat) => (
                            <li key={cat.category} className="space-y-1.5">
                              <div className="flex items-baseline justify-between gap-2 text-xs">
                                <span className="font-medium text-[#18181B] truncate">
                                  {cat.category}
                                </span>
                                <span className="font-mono tabular-nums text-[#52525B] shrink-0">
                                  {cat.units} pcs · {formatCents(cat.subtotalCents)} ({cat.sharePct}%)
                                </span>
                              </div>
                              <div className="h-1.5 w-full bg-[#EFECE6] rounded-full overflow-hidden">
                                <div
                                  className="h-full bg-[#2D4A3E] rounded-full"
                                  style={{ width: `${Math.max(4, cat.sharePct)}%` }}
                                />
                              </div>
                            </li>
                          ))}
                        </ul>
                      </div>

                      {/* Pickup Window Demand */}
                      <div className="p-5 space-y-3">
                        <h3 className="text-xs font-semibold uppercase tracking-wider text-[#52525B]">
                          Pickup Window Demand
                        </h3>
                        <ul className="divide-y divide-black/[0.07]">
                          {salesSummary.byPickupWindow.map((slot) => (
                            <li
                              key={slot.window}
                              className="py-2 first:pt-0 last:pb-0 flex items-center justify-between gap-3 text-xs"
                            >
                              <div>
                                <div className="font-medium text-[#18181B]">
                                  {slot.window}
                                </div>
                                <div className="font-mono tabular-nums text-[#52525B] mt-0.5">
                                  {slot.ordersCount}{' '}
                                  {slot.ordersCount === 1 ? 'order' : 'orders'}
                                </div>
                              </div>
                              <span className="font-mono font-semibold tabular-nums text-[#18181B] shrink-0">
                                {formatCents(slot.revenueCents)}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      {/* Top Selling Items */}
                      <div className="p-5 space-y-3">
                        <h3 className="text-xs font-semibold uppercase tracking-wider text-[#52525B]">
                          Top Selling Items
                        </h3>
                        <ul className="divide-y divide-black/[0.07]">
                          {salesSummary.topItems.map((item) => (
                            <li
                              key={item.itemId}
                              className="py-2 first:pt-0 last:pb-0 flex items-center justify-between gap-3 text-xs"
                            >
                              <div className="min-w-0">
                                <div className="font-medium text-[#18181B] truncate">
                                  {item.name}
                                </div>
                                <div className="font-mono tabular-nums text-[#52525B] mt-0.5">
                                  {item.units} sold
                                </div>
                              </div>
                              <span className="font-mono font-semibold tabular-nums text-[#18181B] shrink-0">
                                {formatCents(item.subtotalCents)}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </>
                )}
              </div>

              {/* Operational Row: Kitchen Notes & Stock Watch */}
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-start">
                {/* Panel 2: Kitchen Notes */}
                <div
                  data-testid="dashboard-kitchen-notes"
                  className="bg-white border border-black/[0.08] rounded-lg overflow-hidden"
                >
                  <div className="px-5 py-4 border-b border-black/[0.08] flex items-center justify-between gap-3">
                    <div>
                      <h2 className="font-display text-lg sm:text-xl font-semibold text-[#18181B]">
                        Kitchen Notes
                      </h2>
                      <p className="text-xs text-[#52525B] mt-0.5">
                        Customer pickup requests and shift prep checklist
                      </p>
                    </div>
                    <span className="font-mono text-xs tabular-nums text-[#52525B] whitespace-nowrap">
                      {openKitchenNotesCount} open
                    </span>
                  </div>

                  {/* Customer Special Instructions Feed */}
                  <div className="p-5 border-b border-black/[0.08] space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-[#52525B]">
                        Customer Special Instructions
                      </h3>
                      <span className="font-mono text-xs tabular-nums text-[#52525B]">
                        {customerInstructionOrders.length}
                      </span>
                    </div>

                    {customerInstructionOrders.length === 0 ? (
                      <p className="text-xs text-[#52525B]">
                        No customer special instructions on active orders.
                      </p>
                    ) : (
                      <ul className="divide-y divide-black/[0.07]">
                        {customerInstructionOrders.map((order) => {
                          const status = getOrderStatus(order);
                          return (
                            <li
                              key={`instr-${order.orderNumber}`}
                              className="py-2.5 first:pt-0 last:pb-0 space-y-1"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                                <span className="font-medium text-[#18181B]">
                                  <span className="font-mono tabular-nums font-semibold">
                                    {order.orderNumber}
                                  </span>{' '}
                                  · {order.customerName}
                                </span>
                                <span className={getOrderStatusTextClass(status)}>
                                  {status}
                                </span>
                              </div>
                              <p className="text-sm text-[#18181B]">
                                “{order.notes}”
                              </p>
                              <p className="text-[11px] font-mono tabular-nums text-[#52525B]">
                                {order.pickupDay} · {order.pickupWindow}
                              </p>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>

                  {/* Baker Shift & Prep Notes */}
                  <div className="p-5 space-y-4">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-[#52525B]">
                      Baker Shift &amp; Prep Notes
                    </h3>

                    <form
                      onSubmit={handleSubmitKitchenNote}
                      noValidate
                      className="space-y-2.5"
                    >
                      <div>
                        <label
                          htmlFor="kitchen-note-input"
                          className="sr-only"
                        >
                          Add kitchen note
                        </label>
                        <input
                          id="kitchen-note-input"
                          type="text"
                          value={noteInput}
                          onChange={(e) => {
                            setNoteInput(e.target.value);
                            if (noteError) setNoteError('');
                          }}
                          placeholder="Add prep note, oven reminder, or counter hold..."
                          className="w-full px-3 py-2 min-h-10 text-sm bg-white border border-black/15 rounded-md text-[#18181B] placeholder:text-[#52525B]/70 focus:outline-none focus:border-[#2D4A3E]"
                        />
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <label
                            htmlFor="kitchen-note-tag"
                            className="text-xs text-[#52525B] whitespace-nowrap"
                          >
                            Station
                          </label>
                          <select
                            id="kitchen-note-tag"
                            aria-label="Kitchen note station tag"
                            value={noteTag}
                            onChange={(e) =>
                              setNoteTag(e.target.value as KitchenNoteTag)
                            }
                            className="px-2.5 py-1.5 min-h-9 text-xs bg-white border border-black/15 rounded-md text-[#18181B] focus:outline-none focus:border-[#2D4A3E] cursor-pointer"
                          >
                            {KITCHEN_NOTE_TAGS.map((tag) => (
                              <option key={tag} value={tag}>
                                {tag}
                              </option>
                            ))}
                          </select>
                        </div>

                        <button
                          type="submit"
                          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 min-h-9 text-xs font-medium text-white bg-[#2D4A3E] hover:bg-[#233B31] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Add Note</span>
                        </button>
                      </div>

                      {noteError && (
                        <p className="text-xs text-[#B91C1C]" role="alert">
                          {noteError}
                        </p>
                      )}
                    </form>

                    {kitchenNotes.length === 0 ? (
                      <p className="text-xs text-[#52525B] pt-1">
                        No shift notes yet. Add a prep or oven note above for the
                        kitchen team.
                      </p>
                    ) : (
                      <ul className="divide-y divide-black/[0.07]">
                        {kitchenNotes.map((note) => (
                          <li
                            key={note.id}
                            className="py-2.5 first:pt-0 last:pb-0 flex items-start justify-between gap-3"
                          >
                            <div className="flex items-start gap-2.5 min-w-0">
                              <input
                                id={`kitchen-note-check-${note.id}`}
                                type="checkbox"
                                checked={note.done}
                                onChange={() => onToggleKitchenNote(note.id)}
                                aria-label={`Mark kitchen note ${note.text} as ${
                                  note.done ? 'open' : 'done'
                                }`}
                                className="mt-1 h-4 w-4 rounded border-black/30 text-[#2D4A3E] focus:ring-[#2D4A3E] cursor-pointer shrink-0"
                              />
                              <label
                                htmlFor={`kitchen-note-check-${note.id}`}
                                className="min-w-0 cursor-pointer"
                              >
                                <span
                                  className={`block text-[11px] uppercase tracking-wider ${getKitchenNoteTagTextClass(
                                    note.tag,
                                  )}`}
                                >
                                  {note.tag}
                                </span>
                                <span
                                  className={`block text-sm mt-0.5 break-words ${
                                    note.done
                                      ? 'line-through text-[#52525B]'
                                      : 'text-[#18181B]'
                                  }`}
                                >
                                  {note.text}
                                </span>
                              </label>
                            </div>

                            <button
                              type="button"
                              onClick={() => onDeleteKitchenNote(note.id)}
                              aria-label={`Delete kitchen note ${note.text}`}
                              className="p-1.5 text-[#52525B] hover:text-[#B91C1C] transition-colors shrink-0 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>

                {/* Panel 3: Stock Watch */}
                <div
                  data-testid="dashboard-stock-watch"
                  className="bg-white border border-black/[0.08] rounded-lg overflow-hidden"
                >
                  <div className="px-5 py-4 border-b border-black/[0.08] flex items-center justify-between gap-3">
                    <div>
                      <h2 className="font-display text-lg sm:text-xl font-semibold text-[#18181B]">
                        Stock Watch
                      </h2>
                      <p className="text-xs text-[#52525B] mt-0.5">
                        Sold out &amp; limited batch items plus live oven queue
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveSection('menu')}
                      className="px-3 py-1.5 min-h-9 text-xs font-medium text-[#18181B] bg-white border border-black/15 hover:border-[#18181B] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Open Full Menu
                    </button>
                  </div>

                  {/* Inventory Count Summary Strip */}
                  <dl className="grid grid-cols-3 divide-x divide-black/[0.08] border-b border-black/[0.08]">
                    <div className="p-3.5 sm:px-5">
                      <dt className="text-xs text-[#52525B]">In Stock</dt>
                      <dd
                        data-testid="stock-in-stock-count"
                        className="mt-1 font-mono text-lg font-semibold tabular-nums text-[#2D4A3E]"
                      >
                        {stockWatch.inStockCount}
                      </dd>
                    </div>
                    <div className="p-3.5 sm:px-5">
                      <dt className="text-xs text-[#52525B]">Limited Batch</dt>
                      <dd
                        data-testid="stock-limited-count"
                        className="mt-1 font-mono text-lg font-semibold tabular-nums text-[#B45309]"
                      >
                        {stockWatch.limitedCount}
                      </dd>
                    </div>
                    <div className="p-3.5 sm:px-5">
                      <dt className="text-xs text-[#52525B]">Sold Out</dt>
                      <dd
                        data-testid="stock-sold-out-count"
                        className="mt-1 font-mono text-lg font-semibold tabular-nums text-[#B91C1C]"
                      >
                        {stockWatch.soldOutCount}
                      </dd>
                    </div>
                  </dl>

                  {/* Flagged Menu Items with Inline Stock Controls */}
                  <div className="p-5 space-y-3 border-b border-black/[0.08]">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-[#52525B]">
                      Items Needing Attention
                    </h3>

                    {stockWatch.flaggedItems.length === 0 ? (
                      <p className="text-xs text-[#52525B]">
                        All {menuItems.length} menu items are currently In Stock.
                      </p>
                    ) : (
                      <ul className="divide-y divide-black/[0.07]">
                        {stockWatch.flaggedItems.map((item) => (
                          <li
                            key={`watch-${item.id}`}
                            className="py-2.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                          >
                            <div className="min-w-0">
                              <div className="text-sm font-medium text-[#18181B] truncate">
                                {item.name}
                              </div>
                              <div className="text-xs text-[#52525B] mt-0.5">
                                {item.category} · {item.batchTime}
                              </div>
                            </div>

                            <div className="shrink-0">
                              <label
                                htmlFor={`stock-watch-${item.id}`}
                                className="sr-only"
                              >
                                Stock status for {item.name}
                              </label>
                              <select
                                id={`stock-watch-${item.id}`}
                                value={item.availability}
                                onChange={(e) =>
                                  onUpdateMenuAvailability(
                                    item.id,
                                    e.target.value as BakeryItem['availability'],
                                  )
                                }
                                className={`w-full sm:w-auto px-2.5 py-1.5 min-h-9 text-xs bg-white border border-black/15 rounded-md focus:outline-none focus:border-[#2D4A3E] cursor-pointer ${getAvailabilityTextClass(
                                  item.availability,
                                )}`}
                              >
                                {BAKERY_AVAILABILITY_OPTIONS.map((option) => (
                                  <option
                                    key={option}
                                    value={option}
                                    className="text-[#18181B] font-normal"
                                  >
                                    {option}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  {/* Upcoming & Active Oven Batches */}
                  <div className="p-5 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-[#52525B]">
                        Oven Queue Watch
                      </h3>
                      <button
                        type="button"
                        onClick={() => setActiveSection('schedule')}
                        className="text-xs font-medium text-[#2D4A3E] hover:underline cursor-pointer"
                      >
                        Open Schedule
                      </button>
                    </div>

                    {stockWatch.activeBatches.length === 0 ? (
                      <p className="text-xs text-[#52525B]">
                        All scheduled batches are Out of Oven.
                      </p>
                    ) : (
                      <ul className="divide-y divide-black/[0.07]">
                        {stockWatch.activeBatches.map((batch) => (
                          <li
                            key={`batch-${batch.id}`}
                            className="py-2 first:pt-0 last:pb-0 flex items-center justify-between gap-3 text-xs"
                          >
                            <div className="min-w-0">
                              <div className="font-medium text-[#18181B] truncate">
                                <span className="font-mono tabular-nums text-[#52525B] mr-1.5">
                                  {batch.time}
                                </span>
                                {batch.itemName}
                              </div>
                              <div className="font-mono tabular-nums text-[#52525B] mt-0.5">
                                {batch.batchSize}
                              </div>
                            </div>
                            <span
                              className={`shrink-0 whitespace-nowrap ${getScheduleStatusTextClass(
                                batch.status,
                              )}`}
                            >
                              {batch.status}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              </div>

              {/* Panel 4: Recent Customer Chatbot Messages */}
              <div
                data-testid="dashboard-chatbot-messages"
                className="bg-white border border-black/[0.08] rounded-lg overflow-hidden"
              >
                <div className="px-5 py-4 border-b border-black/[0.08] flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-lg sm:text-xl font-semibold text-[#18181B]">
                      Chatbot Messages
                    </h2>
                    <p className="text-xs text-[#52525B] mt-0.5">
                      Live storefront customer questions and counter assistant replies
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveSection('chat')}
                    className="px-3 py-1.5 min-h-9 text-xs font-medium text-[#18181B] bg-white border border-black/15 hover:border-[#18181B] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    View All Messages ({chatbotLog.length})
                  </button>
                </div>

                {chatbotLog.length === 0 ? (
                  <div className="p-5 text-xs text-[#52525B]">
                    No customer chatbot messages recorded yet. Questions asked in the storefront Ask Bakery widget appear here automatically.
                  </div>
                ) : (
                  <ul className="divide-y divide-black/[0.07]">
                    {chatbotLog.slice(0, 3).map((entry) => (
                      <li key={`dash-chat-${entry.id}`} className="p-5 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span
                            className={`font-medium ${
                              entry.source === 'custom'
                                ? 'text-[#2D4A3E]'
                                : 'text-[#52525B]'
                            }`}
                          >
                            {entry.source === 'custom'
                              ? 'Customer Question'
                              : 'Quick FAQ Tap'}
                          </span>
                          <span className="font-mono tabular-nums text-[#52525B]">
                            {formatOrderTimestamp(entry.timestampIso)}
                          </span>
                        </div>
                        <p className="text-sm font-medium text-[#18181B]">
                          Customer: “{entry.question}”
                        </p>
                        <p className="text-xs leading-relaxed text-[#52525B] line-clamp-2">
                          Reply: {entry.reply}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </section>
          )}

          {/* SECTION 1: PICKUP ORDERS */}
          {activeSection === 'orders' && (
            <section aria-label="Pickup Orders" className="space-y-4">
              {/* Filter Toolbar */}
              <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
                <div
                  role="tablist"
                  aria-label="Filter orders by status"
                  className="flex flex-wrap items-center gap-1 p-1 bg-[#EFECE6] rounded-lg w-full xl:w-fit"
                >
                  {(['All', ...ORDER_STATUSES] as const).map((status) => {
                    const active = orderStatusFilter === status;
                    return (
                      <button
                        key={status}
                        role="tab"
                        type="button"
                        aria-selected={active}
                        onClick={() => setOrderStatusFilter(status)}
                        className={`px-3 py-1.5 min-h-9 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          active
                            ? 'bg-white text-[#18181B] shadow-xs'
                            : 'text-[#52525B] hover:text-[#18181B]'
                        }`}
                      >
                        {status}
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="relative w-full sm:w-64">
                    <label htmlFor="admin-order-search" className="sr-only">
                      Search orders
                    </label>
                    <Search
                      className="w-4 h-4 text-[#52525B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="admin-order-search"
                      type="search"
                      value={orderSearch}
                      onChange={(e) => setOrderSearch(e.target.value)}
                      placeholder="Search order #, customer..."
                      className="w-full pl-9 pr-8 py-2 min-h-10 text-sm bg-white border border-black/15 rounded-md text-[#18181B] placeholder:text-[#52525B]/70 focus:outline-none focus:border-[#2D4A3E]"
                    />
                    {orderSearch && (
                      <button
                        type="button"
                        aria-label="Clear order search"
                        onClick={() => setOrderSearch('')}
                        className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-[#52525B] hover:text-[#18181B] cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>

                  {orders.length > 0 && (
                    <button
                      type="button"
                      onClick={onClearOrders}
                      className="px-3.5 py-2 min-h-10 text-xs font-medium text-[#52525B] hover:text-[#B91C1C] bg-white border border-black/15 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Clear All Orders
                    </button>
                  )}
                </div>
              </div>

              {/* Orders Table or Empty States */}
              {orders.length === 0 ? (
                <div className="bg-white border border-black/[0.08] rounded-lg py-14 px-6 text-center">
                  <p className="font-display text-xl font-medium text-[#18181B]">
                    No pickup orders yet
                  </p>
                  <p className="mt-2 text-sm text-[#52525B] max-w-md mx-auto">
                    Customer counter pickup reservations placed on the storefront
                    appear here automatically, or you can load sample counter
                    orders to preview the workflow.
                  </p>
                  <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={onLoadSampleOrders}
                      className="px-4 py-2.5 min-h-10 text-sm font-medium text-white bg-[#2D4A3E] hover:bg-[#233B31] rounded-md transition-colors whitespace-nowrap cursor-pointer"
                    >
                      Load Sample Orders
                    </button>
                    <button
                      type="button"
                      onClick={onExitAdmin}
                      className="px-4 py-2.5 min-h-10 text-sm font-medium text-[#18181B] bg-white border border-black/15 hover:border-[#18181B] rounded-md transition-colors whitespace-nowrap cursor-pointer"
                    >
                      Go to Storefront
                    </button>
                  </div>
                </div>
              ) : filteredOrders.length === 0 ? (
                <div className="bg-white border border-black/[0.08] rounded-lg py-12 px-6 text-center">
                  <p className="font-medium text-base text-[#18181B]">
                    No orders match your current filters
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setOrderStatusFilter('All');
                      setOrderSearch('');
                    }}
                    className="mt-4 px-4 py-2 min-h-10 text-xs font-medium text-white bg-[#18181B] hover:bg-[#2D4A3E] rounded-md transition-colors cursor-pointer"
                  >
                    Reset Filters
                  </button>
                </div>
              ) : (
                <div className="bg-white border border-black/[0.08] rounded-lg overflow-hidden">
                  <div className="md:overflow-x-auto">
                    <table className="w-full text-left border-collapse block md:table">
                      <thead className="hidden md:table-header-group">
                        <tr className="border-b border-black/[0.08] text-xs text-[#52525B] bg-[#F7F6F3]/60">
                          <th scope="col" className="py-3 px-4 font-medium">
                            Order
                          </th>
                          <th scope="col" className="py-3 px-4 font-medium">
                            Customer &amp; Pickup
                          </th>
                          <th scope="col" className="py-3 px-4 font-medium">
                            Items &amp; Notes
                          </th>
                          <th
                            scope="col"
                            className="py-3 px-4 font-medium text-right"
                          >
                            Total
                          </th>
                          <th scope="col" className="py-3 px-4 font-medium">
                            Status
                          </th>
                        </tr>
                      </thead>
                      <tbody className="block md:table-row-group divide-y divide-black/[0.07] text-sm">
                        {filteredOrders.map((order) => {
                          const currentStatus = getOrderStatus(order);
                          return (
                            <tr
                              key={`${order.orderNumber}-${order.placedAtIso}`}
                              className="block md:table-row p-4 md:p-0 space-y-2 md:space-y-0 hover:bg-[#F7F6F3]/60 transition-colors align-top"
                            >
                              <td className="block md:table-cell md:py-3.5 md:px-4 whitespace-nowrap">
                                <div className="font-mono text-sm font-semibold text-[#18181B] tabular-nums">
                                  {order.orderNumber}
                                </div>
                                <div className="text-xs text-[#52525B] mt-0.5 tabular-nums">
                                  {formatOrderTimestamp(order.placedAtIso)}
                                </div>
                              </td>
                              <td className="block md:table-cell md:py-3.5 md:px-4">
                                <div className="font-medium text-[#18181B]">
                                  {order.customerName}
                                </div>
                                <div className="text-xs text-[#52525B] mt-0.5">
                                  {order.pickupDay} · {order.pickupWindow}
                                </div>
                                <div className="text-xs font-mono text-[#52525B] mt-0.5 tabular-nums">
                                  {order.phone}
                                </div>
                              </td>
                              <td className="block md:table-cell md:py-3.5 md:px-4 md:max-w-xs">
                                <ul className="space-y-0.5 text-xs text-[#18181B]">
                                  {order.items.map((item) => (
                                    <li
                                      key={`${order.orderNumber}-${item.itemId}-${item.variantId}`}
                                    >
                                      <span className="font-mono tabular-nums">
                                        {item.quantity}×
                                      </span>{' '}
                                      {item.name}{' '}
                                      <span className="text-[#52525B]">
                                        ({item.variantLabel})
                                      </span>
                                    </li>
                                  ))}
                                </ul>
                                {order.notes && (
                                  <p className="mt-1.5 text-xs text-[#52525B]">
                                    <span className="font-medium text-[#18181B]">
                                      Note:
                                    </span>{' '}
                                    {order.notes}
                                  </p>
                                )}
                              </td>
                              <td className="block md:table-cell md:py-3.5 md:px-4 md:text-right whitespace-nowrap">
                                <div className="font-mono font-semibold text-[#18181B] tabular-nums">
                                  {formatCents(order.totalCents)}
                                </div>
                                <div className="text-[11px] font-mono text-[#52525B] tabular-nums mt-0.5">
                                  SST {formatCents(order.taxCents)}
                                </div>
                              </td>
                              <td className="block md:table-cell md:py-3.5 md:px-4 whitespace-nowrap pt-1 md:pt-3.5">
                                <label
                                  htmlFor={`order-status-${order.orderNumber}`}
                                  className="sr-only"
                                >
                                  Status for order {order.orderNumber}
                                </label>
                                <select
                                  id={`order-status-${order.orderNumber}`}
                                  value={currentStatus}
                                  onChange={(e) =>
                                    onUpdateOrderStatus(
                                      order.orderNumber,
                                      e.target.value as OrderStatus,
                                    )
                                  }
                                  className={`w-full md:w-auto px-2.5 py-1.5 min-h-9 text-xs bg-white border border-black/15 rounded-md focus:outline-none focus:border-[#2D4A3E] cursor-pointer ${getOrderStatusTextClass(currentStatus)}`}
                                >
                                  {ORDER_STATUSES.map((statusOption) => (
                                    <option
                                      key={statusOption}
                                      value={statusOption}
                                      className="text-[#18181B] font-normal"
                                    >
                                      {statusOption}
                                    </option>
                                  ))}
                                </select>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </section>
          )}

          {/* SECTION 2: MENU & AVAILABILITY */}
          {activeSection === 'menu' && (
            <section aria-label="Menu & Availability" className="space-y-4">
              <div className="flex flex-col gap-3">
                <div
                  role="tablist"
                  aria-label="Filter menu items by category"
                  className="flex flex-wrap items-center gap-1 p-1 bg-[#EFECE6] rounded-lg w-full lg:w-fit"
                >
                  {BAKERY_CATEGORIES.map((category) => {
                    const active = menuCategory === category;
                    return (
                      <button
                        key={category}
                        role="tab"
                        type="button"
                        aria-selected={active}
                        onClick={() => setMenuCategory(category)}
                        className={`px-3 py-1.5 min-h-9 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          active
                            ? 'bg-white text-[#18181B] shadow-xs'
                            : 'text-[#52525B] hover:text-[#18181B]'
                        }`}
                      >
                        {category}
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="relative w-full sm:w-72">
                    <label htmlFor="admin-menu-search" className="sr-only">
                      Search bakery menu items
                    </label>
                    <Search
                      className="w-4 h-4 text-[#52525B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="admin-menu-search"
                      type="search"
                      value={menuSearch}
                      onChange={(e) => setMenuSearch(e.target.value)}
                      placeholder="Search menu..."
                      className="w-full pl-9 pr-8 py-2 min-h-10 text-sm bg-white border border-black/15 rounded-md text-[#18181B] placeholder:text-[#52525B]/70 focus:outline-none focus:border-[#2D4A3E]"
                    />
                    {menuSearch && (
                      <button
                        type="button"
                        aria-label="Clear menu search"
                        onClick={() => setMenuSearch('')}
                        className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-[#52525B] hover:text-[#18181B] cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => setShowAddForm((prev) => !prev)}
                      aria-expanded={showAddForm}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-10 text-xs font-medium text-white bg-[#2D4A3E] hover:bg-[#233B31] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{showAddForm ? 'Close Form' : 'Add Menu Item'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={onResetMenu}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-10 text-xs font-medium text-[#52525B] hover:text-[#18181B] bg-white border border-black/15 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Reset Default Menu</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Add Menu Item Inline Form */}
              {showAddForm && (
                <form
                  onSubmit={handleCreateMenuItem}
                  noValidate
                  className="bg-white border border-black/[0.08] rounded-lg p-5 space-y-4"
                >
                  <div className="flex items-center justify-between gap-4 border-b border-black/[0.07] pb-3">
                    <h2 className="font-display text-lg font-semibold text-[#18181B]">
                      Publish New Bakery Item
                    </h2>
                    <button
                      type="button"
                      onClick={() => setShowAddForm(false)}
                      aria-label="Cancel adding menu item"
                      className="p-1.5 text-[#52525B] hover:text-[#18181B] cursor-pointer"
                    >
                      <X className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    <div>
                      <label
                        htmlFor="new-item-name"
                        className="block text-xs font-medium text-[#18181B] mb-1.5"
                      >
                        Item Name
                      </label>
                      <input
                        id="new-item-name"
                        type="text"
                        required
                        value={newName}
                        onChange={(e) => setNewName(e.target.value)}
                        placeholder="Cardamom Morning Bun"
                        className="w-full px-3 py-2 min-h-10 text-sm bg-white border border-black/15 rounded-md text-[#18181B] focus:outline-none focus:border-[#2D4A3E]"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="new-item-category"
                        className="block text-xs font-medium text-[#18181B] mb-1.5"
                      >
                        Category
                      </label>
                      <select
                        id="new-item-category"
                        value={newCategory}
                        onChange={(e) =>
                          setNewCategory(
                            e.target.value as Exclude<BakeryCategory, 'All'>,
                          )
                        }
                        className="w-full px-3 py-2 min-h-10 text-sm bg-white border border-black/15 rounded-md text-[#18181B] focus:outline-none focus:border-[#2D4A3E]"
                      >
                        {BAKERY_CATEGORIES.filter((c) => c !== 'All').map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="new-item-price"
                        className="block text-xs font-medium text-[#18181B] mb-1.5"
                      >
                        Base Price (RM)
                      </label>
                      <input
                        id="new-item-price"
                        type="number"
                        step="0.25"
                        min="0.50"
                        required
                        value={newPriceRm}
                        onChange={(e) => setNewPriceRm(e.target.value)}
                        className="w-full px-3 py-2 min-h-10 text-sm font-mono tabular-nums bg-white border border-black/15 rounded-md text-[#18181B] focus:outline-none focus:border-[#2D4A3E]"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="new-item-batch"
                        className="block text-xs font-medium text-[#18181B] mb-1.5"
                      >
                        Batch Time
                      </label>
                      <input
                        id="new-item-batch"
                        type="text"
                        value={newBatchTime}
                        onChange={(e) => setNewBatchTime(e.target.value)}
                        placeholder="11:00 Batch"
                        className="w-full px-3 py-2 min-h-10 text-sm bg-white border border-black/15 rounded-md text-[#18181B] focus:outline-none focus:border-[#2D4A3E]"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="new-item-format"
                        className="block text-xs font-medium text-[#18181B] mb-1.5"
                      >
                        Format Label
                      </label>
                      <input
                        id="new-item-format"
                        type="text"
                        value={newFormatLabel}
                        onChange={(e) => setNewFormatLabel(e.target.value)}
                        placeholder="Single Pastry"
                        className="w-full px-3 py-2 min-h-10 text-sm bg-white border border-black/15 rounded-md text-[#18181B] focus:outline-none focus:border-[#2D4A3E]"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="new-item-availability"
                        className="block text-xs font-medium text-[#18181B] mb-1.5"
                      >
                        Availability
                      </label>
                      <select
                        id="new-item-availability"
                        value={newAvailability}
                        onChange={(e) =>
                          setNewAvailability(
                            e.target.value as BakeryItem['availability'],
                          )
                        }
                        className="w-full px-3 py-2 min-h-10 text-sm bg-white border border-black/15 rounded-md text-[#18181B] focus:outline-none focus:border-[#2D4A3E]"
                      >
                        {BAKERY_AVAILABILITY_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="new-item-note"
                      className="block text-xs font-medium text-[#18181B] mb-1.5"
                    >
                      Short Description
                    </label>
                    <input
                      id="new-item-note"
                      type="text"
                      value={newShortNote}
                      onChange={(e) => setNewShortNote(e.target.value)}
                      placeholder="Swirled brioche dough with freshly ground green cardamom and pearl sugar."
                      className="w-full px-3 py-2 min-h-10 text-sm bg-white border border-black/15 rounded-md text-[#18181B] focus:outline-none focus:border-[#2D4A3E]"
                    />
                  </div>

                  {addFormError && (
                    <p className="text-xs text-[#B91C1C]" role="alert">
                      {addFormError}
                    </p>
                  )}

                  <div className="flex justify-end gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => setShowAddForm(false)}
                      className="px-4 py-2 min-h-10 text-xs font-medium text-[#18181B] border border-black/15 rounded-md hover:border-[#18181B] cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-4 py-2 min-h-10 text-xs font-medium text-white bg-[#2D4A3E] hover:bg-[#233B31] rounded-md cursor-pointer"
                    >
                      Publish to Menu
                    </button>
                  </div>
                </form>
              )}

              {/* Menu Table */}
              {filteredMenuItems.length === 0 ? (
                <div className="bg-white border border-black/[0.08] rounded-lg py-12 px-6 text-center">
                  <p className="font-medium text-base text-[#18181B]">
                    No bakery items match your current filter
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuCategory('All');
                      setMenuSearch('');
                    }}
                    className="mt-4 px-4 py-2 min-h-10 text-xs font-medium text-white bg-[#18181B] hover:bg-[#2D4A3E] rounded-md transition-colors cursor-pointer"
                  >
                    Reset Filters
                  </button>
                </div>
              ) : (
                <div className="bg-white border border-black/[0.08] rounded-lg overflow-hidden">
                  <div className="md:overflow-x-auto">
                    <table className="w-full text-left border-collapse block md:table">
                      <thead className="hidden md:table-header-group">
                        <tr className="border-b border-black/[0.08] text-xs text-[#52525B] bg-[#F7F6F3]/60">
                          <th scope="col" className="py-3 px-4 font-medium">
                            Item
                          </th>
                          <th scope="col" className="py-3 px-4 font-medium">
                            Batch
                          </th>
                          <th scope="col" className="py-3 px-4 font-medium">
                            Base Format
                          </th>
                          <th scope="col" className="py-3 px-4 font-medium">
                            Base Price (RM)
                          </th>
                          <th scope="col" className="py-3 px-4 font-medium">
                            Availability
                          </th>
                        </tr>
                      </thead>
                      <tbody className="block md:table-row-group divide-y divide-black/[0.07] text-sm">
                        {filteredMenuItems.map((item) => {
                          const baseVariant = item.variants[0];
                          const defaultPriceStr = (
                            (baseVariant?.priceCents ?? 0) / 100
                          ).toFixed(2);
                          const draftValue =
                            priceDrafts[item.id] ?? defaultPriceStr;

                          return (
                            <tr
                              key={item.id}
                              className="block md:table-row p-4 md:p-0 space-y-2 md:space-y-0 hover:bg-[#F7F6F3]/60 transition-colors"
                            >
                              <td className="block md:table-cell md:py-3 md:px-4">
                                <div className="font-medium text-[#18181B]">
                                  {item.name}
                                </div>
                                <div className="text-xs text-[#52525B]">
                                  {item.category}
                                </div>
                              </td>
                              <td className="inline-block md:table-cell md:py-3 md:px-4 text-xs text-[#52525B] whitespace-nowrap mr-3 md:mr-0">
                                {item.batchTime}
                              </td>
                              <td className="inline-block md:table-cell md:py-3 md:px-4 text-xs text-[#52525B] whitespace-nowrap">
                                {baseVariant?.label ?? 'Standard'}
                              </td>
                              <td className="block md:table-cell md:py-3 md:px-4 whitespace-nowrap">
                                <label
                                  htmlFor={`price-${item.id}`}
                                  className="sr-only"
                                >
                                  Base price in RM for {item.name}
                                </label>
                                <div className="flex items-center gap-2">
                                  <span className="md:hidden text-xs text-[#52525B]">
                                    RM
                                  </span>
                                  <input
                                    id={`price-${item.id}`}
                                    type="number"
                                    step="0.25"
                                    min="0.50"
                                    value={draftValue}
                                    onChange={(e) =>
                                      setPriceDrafts((prev) => ({
                                        ...prev,
                                        [item.id]: e.target.value,
                                      }))
                                    }
                                    onBlur={() => handlePriceCommit(item)}
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter') {
                                        handlePriceCommit(item);
                                        (e.target as HTMLInputElement).blur();
                                      }
                                    }}
                                    className="w-24 px-2.5 py-1.5 min-h-9 text-xs font-mono tabular-nums bg-white border border-black/15 rounded-md text-[#18181B] focus:outline-none focus:border-[#2D4A3E]"
                                  />
                                </div>
                              </td>
                              <td className="block md:table-cell md:py-3 md:px-4 whitespace-nowrap">
                                <label
                                  htmlFor={`availability-${item.id}`}
                                  className="sr-only"
                                >
                                  Availability for {item.name}
                                </label>
                                <select
                                  id={`availability-${item.id}`}
                                  value={item.availability}
                                  onChange={(e) =>
                                    onUpdateMenuAvailability(
                                      item.id,
                                      e.target.value as BakeryItem['availability'],
                                    )
                                  }
                                  className={`w-full md:w-auto px-2.5 py-1.5 min-h-9 text-xs bg-white border border-black/15 rounded-md focus:outline-none focus:border-[#2D4A3E] cursor-pointer ${getAvailabilityTextClass(item.availability)}`}
                                >
                                  {BAKERY_AVAILABILITY_OPTIONS.map((option) => (
                                    <option
                                      key={option}
                                      value={option}
                                      className="text-[#18181B] font-normal"
                                    >
                                      {option}
                                    </option>
                                  ))}
                                </select>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </section>
          )}

          {/* SECTION 3: BAKE SCHEDULE */}
          {activeSection === 'schedule' && (
            <section aria-label="Bake Schedule" className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-[#52525B]">
                  All times MYT (Kuala Lumpur) · Changes sync live with the
                  storefront bake schedule table
                </p>
                <button
                  type="button"
                  onClick={onResetSchedule}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-10 text-xs font-medium text-[#52525B] hover:text-[#18181B] bg-white border border-black/15 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Reset Default Schedule</span>
                </button>
              </div>

              <div className="bg-white border border-black/[0.08] rounded-lg overflow-hidden">
                <div className="md:overflow-x-auto">
                  <table className="w-full text-left border-collapse block md:table">
                    <thead className="hidden md:table-header-group">
                      <tr className="border-b border-black/[0.08] text-xs text-[#52525B] bg-[#F7F6F3]/60">
                        <th scope="col" className="py-3 px-4 font-medium">
                          Batch
                        </th>
                        <th scope="col" className="py-3 px-4 font-medium">
                          Bake Item
                        </th>
                        <th scope="col" className="py-3 px-4 font-medium">
                          Yield
                        </th>
                        <th scope="col" className="py-3 px-4 font-medium">
                          Oven Status
                        </th>
                      </tr>
                    </thead>
                    <tbody className="block md:table-row-group divide-y divide-black/[0.07] text-sm">
                      {bakeSchedule.map((entry) => (
                        <tr
                          key={entry.id}
                          className="block md:table-row p-4 md:p-0 space-y-2 md:space-y-0 hover:bg-[#F7F6F3]/60 transition-colors"
                        >
                          <td className="block md:table-cell md:py-3 md:px-4 font-mono text-xs tabular-nums text-[#18181B] whitespace-nowrap">
                            {entry.time}
                          </td>
                          <td className="block md:table-cell md:py-3 md:px-4">
                            <div className="font-medium text-[#18181B]">
                              {entry.itemName}
                            </div>
                            <div className="text-xs text-[#52525B]">
                              {entry.category}
                            </div>
                          </td>
                          <td className="block md:table-cell md:py-3 md:px-4 whitespace-nowrap">
                            <label
                              htmlFor={`yield-${entry.id}`}
                              className="sr-only"
                            >
                              Batch yield for {entry.itemName}
                            </label>
                            <input
                              id={`yield-${entry.id}`}
                              type="text"
                              value={entry.batchSize}
                              onChange={(e) =>
                                onUpdateScheduleEntry(entry.id, {
                                  batchSize: e.target.value,
                                })
                              }
                              className="w-full md:w-36 px-2.5 py-1.5 min-h-9 text-xs font-mono tabular-nums bg-white border border-black/15 rounded-md text-[#18181B] focus:outline-none focus:border-[#2D4A3E]"
                            />
                          </td>
                          <td className="block md:table-cell md:py-3 md:px-4 whitespace-nowrap">
                            <label
                              htmlFor={`schedule-status-${entry.id}`}
                              className="sr-only"
                            >
                              Oven status for {entry.itemName}
                            </label>
                            <select
                              id={`schedule-status-${entry.id}`}
                              value={entry.status}
                              onChange={(e) =>
                                onUpdateScheduleEntry(entry.id, {
                                  status: e.target
                                    .value as BakeScheduleEntry['status'],
                                })
                              }
                              className={`w-full md:w-auto px-2.5 py-1.5 min-h-9 text-xs bg-white border border-black/15 rounded-md focus:outline-none focus:border-[#2D4A3E] cursor-pointer ${getScheduleStatusTextClass(entry.status)}`}
                            >
                              {BAKE_SCHEDULE_STATUS_OPTIONS.map((option) => (
                                <option
                                  key={option}
                                  value={option}
                                  className="text-[#18181B] font-normal"
                                >
                                  {option}
                                </option>
                              ))}
                            </select>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </section>
          )}
          {/* SECTION 4: CHATBOT MESSAGES */}
          {activeSection === 'chat' && (
            <section
              aria-label="Chatbot Messages"
              data-testid="admin-chatbot-section"
              className="space-y-4"
            >
              {/* Filter & Actions Bar */}
              <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
                <div
                  role="tablist"
                  aria-label="Filter chatbot messages"
                  className="flex flex-wrap items-center gap-1 p-1 bg-[#EFECE6] rounded-lg w-full xl:w-fit"
                >
                  {(
                    [
                      { id: 'All', label: 'All' },
                      { id: 'custom', label: 'Custom Questions' },
                      { id: 'faq', label: 'Quick FAQs' },
                    ] as const
                  ).map((option) => {
                    const active = chatSourceFilter === option.id;
                    return (
                      <button
                        key={option.id}
                        role="tab"
                        type="button"
                        aria-selected={active}
                        onClick={() => setChatSourceFilter(option.id)}
                        className={`px-3 py-1.5 min-h-9 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                          active
                            ? 'bg-white text-[#18181B] shadow-xs'
                            : 'text-[#52525B] hover:text-[#18181B]'
                        }`}
                      >
                        {option.label}
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative flex-1 sm:flex-initial sm:w-64">
                    <label htmlFor="admin-chat-search" className="sr-only">
                      Search chatbot messages
                    </label>
                    <Search
                      className="w-4 h-4 text-[#52525B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="admin-chat-search"
                      type="search"
                      value={chatSearch}
                      onChange={(e) => setChatSearch(e.target.value)}
                      placeholder="Search question or reply..."
                      className="w-full pl-9 pr-3 py-2 min-h-10 text-xs bg-white border border-black/15 rounded-md text-[#18181B] placeholder:text-[#52525B]/75 focus:outline-none focus:border-[#2D4A3E]"
                    />
                  </div>

                  {chatbotLog.length > 0 && (
                    <button
                      type="button"
                      onClick={onClearChatbotLog}
                      className="inline-flex items-center gap-1.5 px-3 py-2 min-h-10 text-xs font-medium text-[#B91C1C] bg-white border border-black/15 hover:border-[#B91C1C] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Clear Log</span>
                    </button>
                  )}
                </div>
              </div>

              {filteredChatLog.length === 0 ? (
                <div className="bg-white border border-black/[0.08] rounded-lg py-12 px-6 text-center">
                  <p className="font-display text-lg font-medium text-[#18181B]">
                    {chatbotLog.length === 0
                      ? 'No chatbot messages yet'
                      : 'No chatbot messages match your filter'}
                  </p>
                  <p className="mt-1.5 text-sm text-[#52525B] max-w-md mx-auto">
                    {chatbotLog.length === 0
                      ? 'When visitors use the Ask Bakery chatbot on the storefront, every question and assistant reply is recorded here for counter staff.'
                      : 'Try clearing your search or switching back to All messages.'}
                  </p>
                  {chatbotLog.length === 0 && (
                    <button
                      type="button"
                      onClick={onLoadSampleChatbotLog}
                      className="mt-5 px-4 py-2 min-h-10 text-sm font-medium text-white bg-[#2D4A3E] hover:bg-[#233B31] rounded-md transition-colors cursor-pointer"
                    >
                      Load Sample Chats
                    </button>
                  )}
                </div>
              ) : (
                <div className="bg-white border border-black/[0.08] rounded-lg divide-y divide-black/[0.07]">
                  {filteredChatLog.map((entry) => (
                    <article key={entry.id} className="p-5 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2.5 text-xs">
                          <span
                            className={`font-medium ${
                              entry.source === 'custom'
                                ? 'text-[#2D4A3E]'
                                : 'text-[#52525B]'
                            }`}
                          >
                            {entry.source === 'custom'
                              ? 'Customer Question'
                              : 'Quick FAQ Tap'}
                          </span>
                          <span aria-hidden="true" className="text-black/20">
                            ·
                          </span>
                          <span className="font-mono tabular-nums text-[#52525B]">
                            {formatOrderTimestamp(entry.timestampIso)}
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => onDeleteChatbotEntry(entry.id)}
                          aria-label={`Delete chatbot message ${entry.question}`}
                          className="p-1.5 text-[#52525B] hover:text-[#B91C1C] transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>

                      <div className="space-y-2">
                        <div className="bg-[#F7F6F3] border border-black/[0.07] rounded-md px-3.5 py-2.5">
                          <p className="text-[11px] font-medium uppercase tracking-wider text-[#52525B]">
                            Customer Message
                          </p>
                          <p className="mt-1 text-sm font-medium text-[#18181B] whitespace-pre-line">
                            {entry.question}
                          </p>
                        </div>

                        <div className="px-3.5 py-2.5 border border-black/[0.07] rounded-md">
                          <p className="text-[11px] font-medium uppercase tracking-wider text-[#2D4A3E]">
                            Counter Assistant Reply
                          </p>
                          <p className="mt-1 text-sm leading-relaxed text-[#52525B] whitespace-pre-line">
                            {entry.reply}
                          </p>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          )}
        </main>
      </div>
    </div>
  );
}
