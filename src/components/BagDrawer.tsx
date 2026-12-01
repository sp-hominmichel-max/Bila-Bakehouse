import { useEffect, useState } from 'react';
import { CheckCircle2, Minus, Plus, Trash2, X } from 'lucide-react';
import { BAKERY_LOCATION, PICKUP_WINDOWS } from '../data/bakeryData';
import type {
  CartItem,
  OrderConfirmation,
  PickupDetails,
  PickupValidationErrors,
} from '../types/bakery';
import {
  calculateCartSummary,
  formatCents,
  validatePickupCheckout,
} from '../utils/bakeryLogic';
import { BakeryImage } from './BakeryImage';
import { OrderHistoryList } from './OrderHistoryList';

interface BagDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  cart: CartItem[];
  onUpdateQuantity: (itemId: string, variantId: string, nextQty: number) => void;
  onPlaceOrder: (details: PickupDetails) => OrderConfirmation;
  lastOrder: OrderConfirmation | null;
  onClearLastOrder: () => void;
  orderHistory: OrderConfirmation[];
  onReorder: (items: CartItem[]) => void;
  onClearHistory: () => void;
}

const INITIAL_DETAILS: PickupDetails = {
  customerName: '',
  email: '',
  phone: '',
  pickupDay: 'Today',
  pickupWindow: PICKUP_WINDOWS[1],
  notes: '',
};

export function BagDrawer({
  isOpen,
  onClose,
  cart,
  onUpdateQuantity,
  onPlaceOrder,
  lastOrder,
  onClearLastOrder,
  orderHistory,
  onReorder,
  onClearHistory,
}: BagDrawerProps) {
  const [activeTab, setActiveTab] = useState<'bag' | 'history'>('bag');
  const [details, setDetails] = useState<PickupDetails>(INITIAL_DETAILS);
  const [errors, setErrors] = useState<PickupValidationErrors>({});

  useEffect(() => {
    if (isOpen) {
      setActiveTab('bag');
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const { itemCount, subtotalCents, taxCents, totalCents } =
    calculateCartSummary(cart);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const validation = validatePickupCheckout(cart, details);
    setErrors(validation);

    if (Object.keys(validation).length > 0) {
      return;
    }

    onPlaceOrder(details);
    setDetails(INITIAL_DETAILS);
    setErrors({});
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Your Order Bag"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md h-dvh bg-[#F7F6F3] border-l border-black/10 shadow-2xl flex flex-col"
      >
        {/* Drawer Header */}
        <div className="px-4 sm:px-6 py-4 border-b border-black/[0.08] flex items-center justify-between gap-4 bg-white">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#18181B]">
              {activeTab === 'history'
                ? 'Order History'
                : lastOrder && cart.length === 0
                  ? 'Pickup Receipt'
                  : 'Your Order Bag'}
            </h2>
            {activeTab === 'bag' && cart.length > 0 && (
              <p className="text-xs text-[#52525B]">
                <span className="font-mono tabular-nums">{itemCount}</span>{' '}
                {itemCount === 1 ? 'item' : 'items'} reserved for counter pickup
              </p>
            )}
            {activeTab === 'history' && (
              <p className="text-xs text-[#52525B]">
                <span className="font-mono tabular-nums">{orderHistory.length}</span>{' '}
                {orderHistory.length === 1 ? 'previous order' : 'previous orders'} saved
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close order bag"
            className="w-10 h-10 inline-flex items-center justify-center rounded-md text-[#52525B] hover:text-[#18181B] hover:bg-[#EFECE6] cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Bag / Order History Switcher */}
        <div className="px-4 sm:px-6 py-2.5 bg-white border-b border-black/[0.08]">
          <div
            role="tablist"
            aria-label="Order drawer sections"
            className="grid grid-cols-2 gap-1 p-1 bg-[#EFECE6] rounded-lg"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'bag'}
              onClick={() => setActiveTab('bag')}
              className={`px-3 py-2 min-h-10 sm:min-h-9 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                activeTab === 'bag'
                  ? 'bg-white text-[#18181B] shadow-xs'
                  : 'text-[#52525B] hover:text-[#18181B]'
              }`}
            >
              Order Bag ({itemCount})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'history'}
              onClick={() => setActiveTab('history')}
              className={`px-3 py-2 min-h-10 sm:min-h-9 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                activeTab === 'history'
                  ? 'bg-white text-[#18181B] shadow-xs'
                  : 'text-[#52525B] hover:text-[#18181B]'
              }`}
            >
              Order History ({orderHistory.length})
            </button>
          </div>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5">
          {activeTab === 'history' ? (
            <OrderHistoryList
              orders={orderHistory}
              onReorder={(items) => {
                onReorder(items);
                setActiveTab('bag');
              }}
              onClearHistory={onClearHistory}
            />
          ) : lastOrder && cart.length === 0 ? (
            <div data-testid="order-confirmation" className="space-y-6">
              <div className="p-5 bg-white rounded-lg border border-[#2D4A3E]/25">
                <div className="flex items-start gap-3">
                  <CheckCircle2
                    className="w-5 h-5 text-[#2D4A3E] shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="font-display text-lg font-semibold text-[#18181B]">
                      Order {lastOrder.orderNumber} Confirmed
                    </p>
                    <p className="mt-1 text-sm text-[#52525B]">
                      Preparing for {lastOrder.pickupDay} ({lastOrder.pickupWindow})
                      counter pickup at {BAKERY_LOCATION.short}.
                    </p>
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-lg border border-black/[0.08] p-5 space-y-4">
                <div className="text-xs text-[#52525B] space-y-1">
                  <p>
                    <span className="font-medium text-[#18181B]">Customer:</span>{' '}
                    {lastOrder.customerName}
                  </p>
                  <p>
                    <span className="font-medium text-[#18181B]">Receipt sent to:</span>{' '}
                    {lastOrder.email}
                  </p>
                  {lastOrder.notes && (
                    <p className="whitespace-pre-wrap">
                      <span className="font-medium text-[#18181B]">Special instructions:</span>{' '}
                      {lastOrder.notes}
                    </p>
                  )}
                </div>

                <ul className="divide-y divide-black/[0.07] border-t border-black/[0.07] pt-3">
                  {lastOrder.items.map((item) => (
                    <li
                      key={`${item.itemId}-${item.variantId}`}
                      className="py-2.5 flex justify-between gap-4 text-sm"
                    >
                      <div>
                        <p className="font-medium text-[#18181B]">
                          {item.quantity} × {item.name}
                        </p>
                        <p className="text-xs text-[#52525B]">
                          {item.variantLabel}
                        </p>
                      </div>
                      <span className="font-mono text-sm tabular-nums text-[#18181B]">
                        {formatCents(item.priceCents * item.quantity)}
                      </span>
                    </li>
                  ))}
                </ul>

                <div className="border-t border-black/[0.08] pt-3 space-y-1.5 text-xs text-[#52525B]">
                  <div className="flex justify-between">
                    <span>Subtotal</span>
                    <span className="font-mono tabular-nums text-[#18181B]">
                      {formatCents(lastOrder.subtotalCents)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>SST (6%)</span>
                    <span className="font-mono tabular-nums text-[#18181B]">
                      {formatCents(lastOrder.taxCents)}
                    </span>
                  </div>
                  <div className="pt-2 border-t border-black/[0.07] flex justify-between items-baseline text-sm font-semibold text-[#18181B]">
                    <span>Total Due at Pickup</span>
                    <span className="font-mono text-base tabular-nums">
                      {formatCents(lastOrder.totalCents)}
                    </span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  onClearLastOrder();
                  onClose();
                }}
                className="w-full py-2.5 min-h-10 text-sm font-medium text-[#18181B] border border-black/15 hover:border-black/40 rounded-md transition-colors cursor-pointer"
              >
                Start Another Order
              </button>
            </div>
          ) : cart.length === 0 ? (
            <div className="space-y-8">
              <div className="py-10 text-center">
                <p className="font-display text-xl font-medium text-[#18181B]">
                  Your bag is empty
                </p>
                <p className="mt-2 text-sm text-[#52525B]">
                  Add sourdough loaves, croissants, or seasonal tarts from the daily
                  menu to schedule counter pickup.
                </p>
                <button
                  type="button"
                  onClick={onClose}
                  className="mt-6 px-5 py-2.5 min-h-10 text-sm font-medium text-white bg-[#18181B] hover:bg-[#2D4A3E] rounded-md transition-colors cursor-pointer"
                >
                  Browse Daily Menu
                </button>
              </div>

              {orderHistory.length > 0 && (
                <div className="pt-6 border-t border-black/[0.08]">
                  <OrderHistoryList
                    orders={orderHistory}
                    onReorder={(items) => {
                      onReorder(items);
                      setActiveTab('bag');
                    }}
                    onClearHistory={onClearHistory}
                  />
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-6">
              {/* Itemized List */}
              <ul className="divide-y divide-black/[0.08]">
                {cart.map((entry) => (
                  <li
                    key={`${entry.itemId}-${entry.variantId}`}
                    className="py-4 flex gap-3.5"
                  >
                    <div className="w-16 h-16 rounded-md overflow-hidden bg-[#EFECE6] shrink-0">
                      <BakeryImage
                        src={entry.imageUrl}
                        alt={entry.name}
                        fallbackTitle={entry.name}
                        className="w-full h-full object-cover"
                      />
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-medium text-sm text-[#18181B] leading-snug">
                            {entry.name}
                          </p>
                          <p className="text-xs text-[#52525B] mt-0.5 leading-relaxed">
                            {entry.variantLabel}
                          </p>
                        </div>
                        <span className="font-mono text-sm tabular-nums text-[#18181B] shrink-0">
                          {formatCents(entry.priceCents * entry.quantity)}
                        </span>
                      </div>

                      <div className="mt-3 flex items-center justify-between">
                        <div className="inline-flex items-center border border-black/15 bg-white rounded-md">
                          <button
                            type="button"
                            aria-label={`Decrease quantity of ${entry.name}`}
                            onClick={() =>
                              onUpdateQuantity(
                                entry.itemId,
                                entry.variantId,
                                entry.quantity - 1,
                              )
                            }
                            className="w-10 h-10 sm:w-8 sm:h-8 inline-flex items-center justify-center text-[#18181B] hover:bg-[#EFECE6] cursor-pointer"
                          >
                            <Minus className="w-3 h-3" aria-hidden="true" />
                          </button>
                          <span className="w-8 text-center font-mono text-xs tabular-nums text-[#18181B]">
                            {entry.quantity}
                          </span>
                          <button
                            type="button"
                            aria-label={`Increase quantity of ${entry.name}`}
                            onClick={() =>
                              onUpdateQuantity(
                                entry.itemId,
                                entry.variantId,
                                entry.quantity + 1,
                              )
                            }
                            className="w-10 h-10 sm:w-8 sm:h-8 inline-flex items-center justify-center text-[#18181B] hover:bg-[#EFECE6] cursor-pointer"
                          >
                            <Plus className="w-3 h-3" aria-hidden="true" />
                          </button>
                        </div>

                        <button
                          type="button"
                          aria-label={`Remove ${entry.name} (${entry.variantLabel})`}
                          onClick={() =>
                            onUpdateQuantity(entry.itemId, entry.variantId, 0)
                          }
                          className="w-10 h-10 sm:w-auto sm:h-auto inline-flex items-center justify-center sm:p-1.5 text-[#52525B] hover:text-red-700 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>

              {/* Pickup Details Form */}
              <form
                id="pickup-checkout-form"
                onSubmit={handleSubmit}
                noValidate
                className="pt-5 border-t border-black/[0.08] space-y-4"
              >
                <h3 className="font-display text-lg font-medium text-[#18181B]">
                  Counter Pickup Details
                </h3>

                {/* Pickup Day */}
                <div>
                  <span className="block text-xs font-medium text-[#18181B] mb-1.5">
                    Pickup Day
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    {(['Today', 'Tomorrow'] as const).map((day) => (
                      <button
                        key={day}
                        type="button"
                        aria-pressed={details.pickupDay === day}
                        onClick={() =>
                          setDetails((prev) => ({ ...prev, pickupDay: day }))
                        }
                        className={`py-2 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                          details.pickupDay === day
                            ? 'bg-[#18181B] text-white border-[#18181B]'
                            : 'bg-white text-[#18181B] border-black/15 hover:border-black/40'
                        }`}
                      >
                        {day}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Pickup Window */}
                <div>
                  <label
                    htmlFor="pickup-window"
                    className="block text-xs font-medium text-[#18181B] mb-1.5"
                  >
                    Pickup Window
                  </label>
                  <select
                    id="pickup-window"
                    value={details.pickupWindow}
                    onChange={(e) =>
                      setDetails((prev) => ({
                        ...prev,
                        pickupWindow: e.target.value,
                      }))
                    }
                    className="w-full px-3 py-2 min-h-10 text-sm bg-white border border-black/15 rounded-md text-[#18181B] focus:outline-none focus:border-[#2D4A3E]"
                  >
                    {PICKUP_WINDOWS.map((win) => (
                      <option key={win} value={win}>
                        {win}
                      </option>
                    ))}
                  </select>
                  {errors.pickupWindow && (
                    <p className="mt-1 text-xs text-red-700" role="alert">
                      {errors.pickupWindow}
                    </p>
                  )}
                </div>

                {/* Full Name */}
                <div>
                  <label
                    htmlFor="pickup-name"
                    className="block text-xs font-medium text-[#18181B] mb-1.5"
                  >
                    Full Name
                  </label>
                  <input
                    id="pickup-name"
                    type="text"
                    required
                    value={details.customerName}
                    onChange={(e) =>
                      setDetails((prev) => ({
                        ...prev,
                        customerName: e.target.value,
                      }))
                    }
                    placeholder="Amina Rahman"
                    className="w-full px-3 py-2 min-h-10 text-sm bg-white border border-black/15 rounded-md text-[#18181B] placeholder:text-[#52525B]/60 focus:outline-none focus:border-[#2D4A3E]"
                  />
                  {errors.customerName && (
                    <p className="mt-1 text-xs text-red-700" role="alert">
                      {errors.customerName}
                    </p>
                  )}
                </div>

                {/* Email */}
                <div>
                  <label
                    htmlFor="pickup-email"
                    className="block text-xs font-medium text-[#18181B] mb-1.5"
                  >
                    Email Address
                  </label>
                  <input
                    id="pickup-email"
                    type="email"
                    required
                    value={details.email}
                    onChange={(e) =>
                      setDetails((prev) => ({ ...prev, email: e.target.value }))
                    }
                    placeholder="amina@utm.my"
                    className="w-full px-3 py-2 min-h-10 text-sm bg-white border border-black/15 rounded-md text-[#18181B] placeholder:text-[#52525B]/60 focus:outline-none focus:border-[#2D4A3E]"
                  />
                  {errors.email && (
                    <p className="mt-1 text-xs text-red-700" role="alert">
                      {errors.email}
                    </p>
                  )}
                </div>

                {/* Phone */}
                <div>
                  <label
                    htmlFor="pickup-phone"
                    className="block text-xs font-medium text-[#18181B] mb-1.5"
                  >
                    Phone Number
                  </label>
                  <input
                    id="pickup-phone"
                    type="tel"
                    required
                    value={details.phone}
                    onChange={(e) =>
                      setDetails((prev) => ({ ...prev, phone: e.target.value }))
                    }
                    placeholder="+60 12-345 6789"
                    className="w-full px-3 py-2 min-h-10 text-sm bg-white border border-black/15 rounded-md text-[#18181B] placeholder:text-[#52525B]/60 focus:outline-none focus:border-[#2D4A3E]"
                  />
                  {errors.phone && (
                    <p className="mt-1 text-xs text-red-700" role="alert">
                      {errors.phone}
                    </p>
                  )}
                </div>

                {/* Special Instructions */}
                <div>
                  <label
                    htmlFor="special-instructions"
                    className="block text-xs font-medium text-[#18181B] mb-1.5"
                  >
                    Special Instructions <span className="font-normal text-[#52525B]">(Optional)</span>
                  </label>
                  <textarea
                    id="special-instructions"
                    rows={3}
                    maxLength={240}
                    value={details.notes}
                    onChange={(e) =>
                      setDetails((prev) => ({ ...prev, notes: e.target.value }))
                    }
                    placeholder="e.g. Sliced thick, extra napkins, or hold until 11:30"
                    className="w-full px-3 py-2 text-sm bg-white border border-black/15 rounded-md text-[#18181B] placeholder:text-[#52525B]/60 focus:outline-none focus:border-[#2D4A3E] resize-y"
                  />
                </div>
              </form>
            </div>
          )}
        </div>

        {/* Drawer Footer Totals + Submit */}
        {activeTab === 'bag' && cart.length > 0 && (
          <div className="px-4 sm:px-6 py-4 bg-white border-t border-black/[0.08] space-y-3">
            <div className="space-y-1 text-xs text-[#52525B]">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span className="font-mono tabular-nums text-[#18181B]">
                  {formatCents(subtotalCents)}
                </span>
              </div>
              <div className="flex justify-between">
                <span>SST (6%)</span>
                <span className="font-mono tabular-nums text-[#18181B]">
                  {formatCents(taxCents)}
                </span>
              </div>
              <div className="pt-1.5 border-t border-black/[0.07] flex justify-between text-sm font-semibold text-[#18181B]">
                <span>Total (Pay at Counter)</span>
                <span className="font-mono tabular-nums">
                  {formatCents(totalCents)}
                </span>
              </div>
            </div>

            <button
              type="submit"
              form="pickup-checkout-form"
              className="w-full px-4 py-3 min-h-11 text-sm font-medium text-white bg-[#2D4A3E] hover:bg-[#233B31] rounded-md transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2D4A3E]"
            >
              Confirm Pickup Reservation ·{' '}
              <span className="font-mono tabular-nums whitespace-nowrap">{formatCents(totalCents)}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
