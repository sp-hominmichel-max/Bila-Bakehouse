import { RotateCcw, Trash2 } from 'lucide-react';
import type { CartItem, OrderConfirmation } from '../types/bakery';
import {
  formatCents,
  formatOrderTimestamp,
  getOrderStatus,
} from '../utils/bakeryLogic';

interface OrderHistoryListProps {
  orders: OrderConfirmation[];
  onReorder: (items: CartItem[]) => void;
  onClearHistory: () => void;
}

export function OrderHistoryList({
  orders,
  onReorder,
  onClearHistory,
}: OrderHistoryListProps) {
  return (
    <section aria-label="Order History" data-testid="order-history-section" className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="font-display text-lg font-semibold text-[#18181B]">
            Order History
          </h3>
          <p className="text-xs text-[#52525B]">
            Saved reservations from this browser
          </p>
        </div>
        {orders.length > 0 && (
          <button
            type="button"
            onClick={onClearHistory}
            className="inline-flex items-center gap-1.5 px-2.5 py-2 min-h-10 sm:min-h-8 text-xs font-medium text-[#52525B] hover:text-red-700 rounded-md hover:bg-white transition-colors cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Clear History</span>
          </button>
        )}
      </div>

      {orders.length === 0 ? (
        <div className="p-6 bg-white rounded-lg border border-black/[0.08] text-center">
          <p className="text-sm font-medium text-[#18181B]">
            No previous orders yet
          </p>
          <p className="mt-1 text-xs text-[#52525B]">
            Your confirmed pickup reservations will appear here for quick reference
            and reordering.
          </p>
        </div>
      ) : (
        <ul className="space-y-3">
          {orders.map((order) => (
            <li
              key={`${order.orderNumber}-${order.placedAtIso}`}
              className="bg-white rounded-lg border border-black/[0.08] p-4 space-y-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-mono text-sm font-semibold text-[#18181B]">
                    Order {order.orderNumber}
                  </p>
                  <p className="text-xs text-[#52525B] mt-0.5">
                    {formatOrderTimestamp(order.placedAtIso)} ·{' '}
                    <span className="font-medium text-[#2D4A3E]">
                      {getOrderStatus(order)}
                    </span>
                  </p>
                </div>
                <span className="font-mono text-sm font-semibold tabular-nums text-[#18181B] shrink-0">
                  {formatCents(order.totalCents)}
                </span>
              </div>

              <div className="text-xs text-[#52525B] space-y-1 border-t border-black/[0.07] pt-2.5">
                <p>
                  <span className="font-medium text-[#18181B]">Pickup:</span>{' '}
                  {order.pickupDay} ({order.pickupWindow}) · {order.customerName}
                </p>
                {order.notes && (
                  <p className="whitespace-pre-wrap">
                    <span className="font-medium text-[#18181B]">
                      Special instructions:
                    </span>{' '}
                    {order.notes}
                  </p>
                )}
              </div>

              <ul className="space-y-1.5 border-t border-black/[0.07] pt-2.5">
                {order.items.map((item) => (
                  <li
                    key={`${order.orderNumber}-${item.itemId}-${item.variantId}`}
                    className="flex items-start justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <span className="font-medium text-[#18181B]">
                        {item.quantity} × {item.name}
                      </span>
                      <p className="text-[#52525B] leading-snug">
                        {item.variantLabel}
                      </p>
                    </div>
                    <span className="font-mono tabular-nums text-[#18181B] shrink-0">
                      {formatCents(item.priceCents * item.quantity)}
                    </span>
                  </li>
                ))}
              </ul>

              <div className="border-t border-black/[0.07] pt-2.5 flex flex-wrap items-center justify-between gap-2.5">
                <div className="text-[11px] text-[#52525B] font-mono tabular-nums">
                  Subtotal {formatCents(order.subtotalCents)} · SST{' '}
                  {formatCents(order.taxCents)}
                </div>
                <button
                  type="button"
                  onClick={() => onReorder(order.items)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 min-h-10 sm:min-h-8 text-xs font-medium text-[#18181B] bg-[#EFECE6] hover:bg-[#2D4A3E] hover:text-white rounded-md transition-colors cursor-pointer shrink-0"
                >
                  <RotateCcw className="w-3 h-3" aria-hidden="true" />
                  <span>Reorder</span>
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
