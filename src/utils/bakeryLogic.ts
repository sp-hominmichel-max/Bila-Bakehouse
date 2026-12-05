import {
  BAKERY_LOCATION,
  PICKUP_WINDOWS,
  SANDWICH_PROTEINS,
  SANDWICH_SPREADS,
  SANDWICH_TOPPINGS,
} from '../data/bakeryCatalog';
import type {
  BakeScheduleEntry,
  BakeryCategory,
  BakeryItem,
  CartItem,
  ChatbotLogEntry,
  ChatMessageSource,
  DietaryTag,
  KitchenNote,
  KitchenNoteTag,
  OrderConfirmation,
  OrderStatus,
  PickupDetails,
  PickupValidationErrors,
  QuickFaqId,
  QuickFaqItem,
  SandwichOption,
  SandwichSelection,
} from '../types/bakery';

export const TAX_RATE = 0.06; // 6% Malaysian Sales & Service Tax (SST)

export function formatCents(cents: number): string {
  const safe = Number.isFinite(cents) ? Math.max(0, Math.round(cents)) : 0;
  return `RM ${(safe / 100).toFixed(2)}`;
}

export function filterBakeryItems(
  items: BakeryItem[],
  category: BakeryCategory,
  searchQuery: string,
  requiredDietary: DietaryTag[],
): BakeryItem[] {
  const normalizedQuery = searchQuery.trim().toLowerCase();

  return items.filter((item) => {
    if (category !== 'All' && item.category !== category) {
      return false;
    }

    if (
      requiredDietary.length > 0 &&
      !requiredDietary.every((tag) => item.dietaryTags.includes(tag))
    ) {
      return false;
    }

    if (normalizedQuery.length > 0) {
      const haystack = [
        item.name,
        item.shortNote,
        item.description,
        item.grainSpec,
        item.category,
      ]
        .join(' ')
        .toLowerCase();

      if (!haystack.includes(normalizedQuery)) {
        return false;
      }
    }

    return true;
  });
}

export function addItemToCart(
  cart: CartItem[],
  item: BakeryItem,
  variantId: string,
  quantity: number = 1,
): CartItem[] {
  const safeQuantity = Math.max(1, Math.floor(quantity));
  const variant =
    item.variants.find((v) => v.id === variantId) ?? item.variants[0];

  if (!variant) {
    return cart;
  }

  const existingIndex = cart.findIndex(
    (entry) => entry.itemId === item.id && entry.variantId === variant.id,
  );

  if (existingIndex >= 0) {
    return cart.map((entry, idx) =>
      idx === existingIndex
        ? { ...entry, quantity: entry.quantity + safeQuantity }
        : entry,
    );
  }

  return [
    ...cart,
    {
      itemId: item.id,
      variantId: variant.id,
      name: item.name,
      variantLabel: variant.label,
      priceCents: variant.priceCents,
      quantity: safeQuantity,
      imageUrl: item.imageUrl,
    },
  ];
}

export function addCustomCartItem(cart: CartItem[], customItem: CartItem): CartItem[] {
  const safeQty = Math.max(1, Math.floor(customItem.quantity));
  const existingIndex = cart.findIndex(
    (entry) =>
      entry.itemId === customItem.itemId &&
      entry.variantId === customItem.variantId,
  );

  if (existingIndex >= 0) {
    return cart.map((entry, idx) =>
      idx === existingIndex
        ? { ...entry, quantity: entry.quantity + safeQty }
        : entry,
    );
  }

  return [...cart, { ...customItem, quantity: safeQty }];
}

export function updateCartItemQuantity(
  cart: CartItem[],
  itemId: string,
  variantId: string,
  nextQuantity: number,
): CartItem[] {
  if (nextQuantity <= 0) {
    return cart.filter(
      (entry) => !(entry.itemId === itemId && entry.variantId === variantId),
    );
  }

  return cart.map((entry) =>
    entry.itemId === itemId && entry.variantId === variantId
      ? { ...entry, quantity: Math.floor(nextQuantity) }
      : entry,
  );
}

export function calculateCartSummary(cart: CartItem[]): {
  itemCount: number;
  subtotalCents: number;
  taxCents: number;
  totalCents: number;
} {
  const itemCount = cart.reduce((sum, entry) => sum + entry.quantity, 0);
  const subtotalCents = cart.reduce(
    (sum, entry) => sum + entry.priceCents * entry.quantity,
    0,
  );
  const taxCents = Math.round(subtotalCents * TAX_RATE);
  const totalCents = subtotalCents + taxCents;

  return { itemCount, subtotalCents, taxCents, totalCents };
}

export function calculateSandwichPriceCents(
  selection: SandwichSelection,
  breads: SandwichOption[],
  proteins: SandwichOption[],
  toppings: SandwichOption[],
  spreads: SandwichOption[],
): number {
  const bread = breads.find((b) => b.id === selection.breadId);
  const protein = proteins.find((p) => p.id === selection.proteinId);
  const spread = spreads.find((s) => s.id === selection.spreadId);
  const toppingsTotal = selection.toppingIds.reduce((sum, id) => {
    const match = toppings.find((t) => t.id === id);
    return sum + (match?.priceCents ?? 0);
  }, 0);

  return (
    (bread?.priceCents ?? 0) +
    (protein?.priceCents ?? 0) +
    (spread?.priceCents ?? 0) +
    toppingsTotal
  );
}

export function buildSandwichCartItem(
  selection: SandwichSelection,
  quantity: number,
  breads: SandwichOption[],
  proteins: SandwichOption[],
  toppings: SandwichOption[],
  spreads: SandwichOption[],
): CartItem {
  const bread = breads.find((b) => b.id === selection.breadId) ?? breads[0];
  const protein =
    proteins.find((p) => p.id === selection.proteinId) ?? proteins[0];
  const spread =
    spreads.find((s) => s.id === selection.spreadId) ?? spreads[0];
  const selectedToppings = toppings.filter((t) =>
    selection.toppingIds.includes(t.id),
  );

  const unitPriceCents = calculateSandwichPriceCents(
    selection,
    breads,
    proteins,
    toppings,
    spreads,
  );

  const sortedToppings = [...selection.toppingIds].sort().join(',');
  const variantId = [
    bread.id,
    protein.id,
    sortedToppings || 'none',
    spread.id,
    selection.toasted ? 'toasted' : 'fresh',
  ].join('|');

  const summaryParts = [
    protein.label,
    ...selectedToppings.map((t) => t.label),
    spread.label,
    selection.toasted ? 'Hearth Toasted' : 'Fresh Unpressed',
  ];

  return {
    itemId: 'custom-sandwich',
    variantId,
    name: `Custom ${bread.label} Sandwich`,
    variantLabel: summaryParts.join(' · '),
    priceCents: unitPriceCents,
    quantity: Math.max(1, Math.floor(quantity)),
    imageUrl: bread.imageUrl ?? '',
  };
}

export function validatePickupCheckout(
  cart: CartItem[],
  details: PickupDetails,
): PickupValidationErrors {
  const errors: PickupValidationErrors = {};

  if (cart.length === 0) {
    errors.cart = 'Add at least one loaf or pastry before placing an order.';
  }

  if (details.customerName.trim().length < 2) {
    errors.customerName = 'Please enter your full name for counter pickup.';
  }

  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailPattern.test(details.email.trim())) {
    errors.email = 'Please enter a valid email address for your pickup receipt.';
  }

  const digits = details.phone.replace(/\D/g, '');
  if (digits.length < 7) {
    errors.phone = 'Please enter a phone number (at least 7 digits).';
  }

  if (!details.pickupWindow.trim()) {
    errors.pickupWindow = 'Please select a pickup window.';
  }

  return errors;
}

export function createOrderConfirmation(
  cart: CartItem[],
  details: PickupDetails,
  orderSeed: number = Date.now(),
): OrderConfirmation {
  const { subtotalCents, taxCents, totalCents } = calculateCartSummary(cart);
  const numericSuffix = 1000 + (Math.abs(orderSeed) % 9000);

  return {
    orderNumber: `SB-${numericSuffix}`,
    placedAtIso: new Date(orderSeed).toISOString(),
    pickupDay: details.pickupDay,
    pickupWindow: details.pickupWindow,
    customerName: details.customerName.trim(),
    email: details.email.trim(),
    phone: details.phone.trim(),
    notes: details.notes.trim(),
    items: cart.map((entry) => ({ ...entry })),
    subtotalCents,
    taxCents,
    totalCents,
    status: 'Pending',
  };
}

export function prependOrderToHistory(
  history: OrderConfirmation[],
  order: OrderConfirmation,
  maxEntries: number = 20,
): OrderConfirmation[] {
  const deduplicated = history.filter(
    (entry) => entry.orderNumber !== order.orderNumber,
  );
  return [order, ...deduplicated].slice(0, Math.max(1, maxEntries));
}

export function formatOrderTimestamp(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return 'Recent order';
  }
  return new Intl.DateTimeFormat('en-MY', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

export const ORDER_STATUSES: OrderStatus[] = [
  'Pending',
  'Baking',
  'Ready for Pickup',
  'Picked Up',
  'Cancelled',
];

export const BAKERY_AVAILABILITY_OPTIONS: BakeryItem['availability'][] = [
  'In Stock',
  'Limited Batch',
  'Sold Out',
];

export const BAKE_SCHEDULE_STATUS_OPTIONS: BakeScheduleEntry['status'][] = [
  'In Deck Oven',
  'Cooling',
  'Out of Oven',
  'Sold Out',
];

export function getOrderStatus(order: OrderConfirmation): OrderStatus {
  return order.status ?? 'Pending';
}

export function updateOrderStatusInHistory(
  history: OrderConfirmation[],
  orderNumber: string,
  nextStatus: OrderStatus,
): OrderConfirmation[] {
  return history.map((entry) =>
    entry.orderNumber === orderNumber ? { ...entry, status: nextStatus } : entry,
  );
}

export function filterOrdersForAdmin(
  orders: OrderConfirmation[],
  statusFilter: OrderStatus | 'All',
  searchQuery: string,
): OrderConfirmation[] {
  const normalized = searchQuery.trim().toLowerCase();

  return orders.filter((order) => {
    const status = getOrderStatus(order);
    if (statusFilter !== 'All' && status !== statusFilter) {
      return false;
    }

    if (normalized.length > 0) {
      const haystack = [
        order.orderNumber,
        order.customerName,
        order.email,
        order.phone,
        order.notes,
        ...order.items.map((item) => item.name),
      ]
        .join(' ')
        .toLowerCase();

      if (!haystack.includes(normalized)) {
        return false;
      }
    }

    return true;
  });
}

export function calculateAdminMetrics(
  orders: OrderConfirmation[],
  menuItems: BakeryItem[],
): {
  totalOrders: number;
  activeOrders: number;
  readyForPickup: number;
  grossRevenueCents: number;
  soldOutCount: number;
} {
  let activeOrders = 0;
  let readyForPickup = 0;
  let grossRevenueCents = 0;

  for (const order of orders) {
    const status = getOrderStatus(order);
    if (status === 'Pending' || status === 'Baking' || status === 'Ready for Pickup') {
      activeOrders += 1;
    }
    if (status === 'Ready for Pickup') {
      readyForPickup += 1;
    }
    if (status !== 'Cancelled') {
      grossRevenueCents += order.totalCents;
    }
  }

  const soldOutCount = menuItems.filter(
    (item) => item.availability === 'Sold Out',
  ).length;

  return {
    totalOrders: orders.length,
    activeOrders,
    readyForPickup,
    grossRevenueCents,
    soldOutCount,
  };
}

export function updateMenuItemAvailability(
  items: BakeryItem[],
  itemId: string,
  availability: BakeryItem['availability'],
): BakeryItem[] {
  return items.map((item) =>
    item.id === itemId ? { ...item, availability } : item,
  );
}

export function updateMenuItemBasePrice(
  items: BakeryItem[],
  itemId: string,
  nextPriceCents: number,
): BakeryItem[] {
  if (!Number.isFinite(nextPriceCents) || nextPriceCents < 50) {
    return items;
  }
  const safeCents = Math.round(nextPriceCents);

  return items.map((item) => {
    if (item.id !== itemId || item.variants.length === 0) {
      return item;
    }
    return {
      ...item,
      variants: item.variants.map((variant, index) =>
        index === 0 ? { ...variant, priceCents: safeCents } : variant,
      ),
    };
  });
}

export function updateBakeScheduleEntry(
  schedule: BakeScheduleEntry[],
  entryId: string,
  patch: Partial<Pick<BakeScheduleEntry, 'status' | 'batchSize'>>,
): BakeScheduleEntry[] {
  return schedule.map((entry) =>
    entry.id === entryId ? { ...entry, ...patch } : entry,
  );
}

export function createSampleAdminOrders(
  menuItems: BakeryItem[],
  baseSeed: number = Date.now(),
): OrderConfirmation[] {
  const sourdough = menuItems.find((i) => i.id === 'sourdough') ?? menuItems[0];
  const burntCheese =
    menuItems.find((i) => i.id === 'burnt-cheese-cake') ?? menuItems[1] ?? menuItems[0];
  const croissant =
    menuItems.find((i) => i.id === 'cultured-butter-croissant') ?? menuItems[0];
  const matchaTart =
    menuItems.find((i) => i.id === 'uji-matcha-tart') ?? menuItems[0];

  const order1 = {
    ...createOrderConfirmation(
      addItemToCart(
        addItemToCart([], sourdough, sourdough.variants[0].id, 2),
        croissant,
        croissant.variants[0].id,
        4,
      ),
      {
        customerName: 'Amina Rahman',
        email: 'amina@utm.my',
        phone: '+60 12-345 6789',
        pickupDay: 'Today',
        pickupWindow: '10:00am – 12:00pm',
        notes: 'Thick sliced sourdough please',
      },
      baseSeed - 18 * 60 * 1000,
    ),
    orderNumber: 'SB-4108',
    status: 'Ready for Pickup' as const,
  };

  const order2 = {
    ...createOrderConfirmation(
      addItemToCart([], burntCheese, burntCheese.variants[0].id, 1),
      {
        customerName: 'Farid Hakimi',
        email: 'farid.h@utm.my',
        phone: '+60 19-821 4410',
        pickupDay: 'Today',
        pickupWindow: '12:00pm – 2:00pm',
        notes: 'Include cake box ribbon & candles',
      },
      baseSeed - 7 * 60 * 1000,
    ),
    orderNumber: 'SB-4112',
    status: 'Baking' as const,
  };

  const order3 = {
    ...createOrderConfirmation(
      addItemToCart([], matchaTart, matchaTart.variants[0].id, 3),
      {
        customerName: 'Nurul Huda',
        email: 'nurul.huda@graduate.utm.my',
        phone: '+60 17-409 1182',
        pickupDay: 'Tomorrow',
        pickupWindow: '8:00am – 10:00am',
        notes: '',
      },
      baseSeed - 2 * 60 * 1000,
    ),
    orderNumber: 'SB-4119',
    status: 'Pending' as const,
  };

  return [order3, order2, order1];
}

export const KITCHEN_NOTE_TAGS: KitchenNoteTag[] = [
  'Prep',
  'Deck Oven',
  'Pastry Bench',
  'Urgent',
];

export function createDefaultKitchenNotes(
  baseSeed: number = Date.now(),
): KitchenNote[] {
  return [
    {
      id: 'kn-default-1',
      text: 'Hold 4 loaves of Country Sourdough for afternoon UTM KL counter walk-ins.',
      tag: 'Deck Oven',
      createdAtIso: new Date(baseSeed - 45 * 60 * 1000).toISOString(),
      done: false,
    },
    {
      id: 'kn-default-2',
      text: 'Restock pandan coconut flakes and chilled Uji matcha cream before 10:30am batch.',
      tag: 'Pastry Bench',
      createdAtIso: new Date(baseSeed - 20 * 60 * 1000).toISOString(),
      done: false,
    },
  ];
}

export function createKitchenNote(
  text: string,
  tag: KitchenNoteTag,
  seed: number = Date.now(),
): KitchenNote {
  return {
    id: `kn-${seed}-${Math.abs(Math.floor(seed % 1000))}`,
    text: text.trim(),
    tag,
    createdAtIso: new Date(seed).toISOString(),
    done: false,
  };
}

export function toggleKitchenNoteDone(
  notes: KitchenNote[],
  noteId: string,
): KitchenNote[] {
  return notes.map((note) =>
    note.id === noteId ? { ...note, done: !note.done } : note,
  );
}

export function deleteKitchenNote(
  notes: KitchenNote[],
  noteId: string,
): KitchenNote[] {
  return notes.filter((note) => note.id !== noteId);
}

export interface SalesCategoryBreakdown {
  category: string;
  units: number;
  subtotalCents: number;
  sharePct: number;
}

export interface SalesWindowBreakdown {
  window: string;
  ordersCount: number;
  revenueCents: number;
}

export interface TopSellingItemRow {
  itemId: string;
  name: string;
  units: number;
  subtotalCents: number;
}

export interface SalesDashboardSummary {
  validOrderCount: number;
  cancelledOrderCount: number;
  subtotalCents: number;
  taxCents: number;
  grossRevenueCents: number;
  averageOrderCents: number;
  unitsSold: number;
  byCategory: SalesCategoryBreakdown[];
  byPickupWindow: SalesWindowBreakdown[];
  topItems: TopSellingItemRow[];
}

export function calculateSalesDashboard(
  orders: OrderConfirmation[],
  menuItems: BakeryItem[],
): SalesDashboardSummary {
  const categoryByItemId = new Map<string, string>();
  for (const item of menuItems) {
    categoryByItemId.set(item.id, item.category);
  }

  let validOrderCount = 0;
  let cancelledOrderCount = 0;
  let subtotalCents = 0;
  let taxCents = 0;
  let grossRevenueCents = 0;
  let unitsSold = 0;

  const categoryMap = new Map<string, { units: number; subtotalCents: number }>();
  const windowMap = new Map<string, { ordersCount: number; revenueCents: number }>();
  const itemMap = new Map<string, { name: string; units: number; subtotalCents: number }>();

  for (const order of orders) {
    const status = getOrderStatus(order);
    if (status === 'Cancelled') {
      cancelledOrderCount += 1;
      continue;
    }

    validOrderCount += 1;
    subtotalCents += order.subtotalCents;
    taxCents += order.taxCents;
    grossRevenueCents += order.totalCents;

    const winEntry = windowMap.get(order.pickupWindow) ?? {
      ordersCount: 0,
      revenueCents: 0,
    };
    winEntry.ordersCount += 1;
    winEntry.revenueCents += order.totalCents;
    windowMap.set(order.pickupWindow, winEntry);

    for (const line of order.items) {
      const lineSubtotal = line.priceCents * line.quantity;
      unitsSold += line.quantity;

      const cat =
        line.itemId === 'custom-sandwich'
          ? 'Custom Sandwich'
          : categoryByItemId.get(line.itemId) ?? 'Other';

      const catEntry = categoryMap.get(cat) ?? { units: 0, subtotalCents: 0 };
      catEntry.units += line.quantity;
      catEntry.subtotalCents += lineSubtotal;
      categoryMap.set(cat, catEntry);

      const itemEntry = itemMap.get(line.itemId) ?? {
        name: line.name,
        units: 0,
        subtotalCents: 0,
      };
      itemEntry.units += line.quantity;
      itemEntry.subtotalCents += lineSubtotal;
      itemMap.set(line.itemId, itemEntry);
    }
  }

  const averageOrderCents =
    validOrderCount > 0 ? Math.round(grossRevenueCents / validOrderCount) : 0;

  const byCategory = Array.from(categoryMap.entries())
    .map(([category, stats]) => ({
      category,
      units: stats.units,
      subtotalCents: stats.subtotalCents,
      sharePct:
        subtotalCents > 0
          ? Math.round((stats.subtotalCents / subtotalCents) * 100)
          : 0,
    }))
    .sort((a, b) => b.subtotalCents - a.subtotalCents);

  const byPickupWindow = Array.from(windowMap.entries())
    .map(([windowLabel, stats]) => ({
      window: windowLabel,
      ordersCount: stats.ordersCount,
      revenueCents: stats.revenueCents,
    }))
    .sort((a, b) => b.revenueCents - a.revenueCents);

  const topItems = Array.from(itemMap.entries())
    .map(([itemId, stats]) => ({
      itemId,
      name: stats.name,
      units: stats.units,
      subtotalCents: stats.subtotalCents,
    }))
    .sort((a, b) => b.subtotalCents - a.subtotalCents || b.units - a.units)
    .slice(0, 5);

  return {
    validOrderCount,
    cancelledOrderCount,
    subtotalCents,
    taxCents,
    grossRevenueCents,
    averageOrderCents,
    unitsSold,
    byCategory,
    byPickupWindow,
    topItems,
  };
}

export interface StockWatchSummary {
  inStockCount: number;
  limitedCount: number;
  soldOutCount: number;
  flaggedItems: BakeryItem[];
  activeBatches: BakeScheduleEntry[];
}

export function getStockWatchSummary(
  menuItems: BakeryItem[],
  bakeSchedule: BakeScheduleEntry[],
): StockWatchSummary {
  let inStockCount = 0;
  let limitedCount = 0;
  let soldOutCount = 0;

  const soldOutItems: BakeryItem[] = [];
  const limitedItems: BakeryItem[] = [];

  for (const item of menuItems) {
    if (item.availability === 'Sold Out') {
      soldOutCount += 1;
      soldOutItems.push(item);
    } else if (item.availability === 'Limited Batch') {
      limitedCount += 1;
      limitedItems.push(item);
    } else {
      inStockCount += 1;
    }
  }

  const activeBatches = bakeSchedule.filter(
    (entry) => entry.status !== 'Out of Oven',
  );

  return {
    inStockCount,
    limitedCount,
    soldOutCount,
    flaggedItems: [...soldOutItems, ...limitedItems],
    activeBatches,
  };
}

export const QUICK_FAQ_ITEMS: QuickFaqItem[] = [
  {
    id: 'location-hours',
    label: 'Pickup location & hours',
    question: 'Where is counter pickup & what are your opening hours?',
  },
  {
    id: 'stock-baking-now',
    label: "What's in stock & baking now",
    question: 'What is currently in stock, limited batch, or baking right now?',
  },
  {
    id: 'whole-cakes-pastries',
    label: 'Whole cakes, strudels & tarts',
    question: 'Which whole cakes, strudels, and tarts do you bake daily?',
  },
  {
    id: 'sandwich-options',
    label: 'Custom sandwich menu',
    question: 'What fillings, toppings, and spreads can I put in a custom sandwich?',
  },
  {
    id: 'dietary-allergens',
    label: 'Vegan & nut-free options',
    question: 'Which bakery items are Vegan or Nut-Free today?',
  },
  {
    id: 'sst-slicing',
    label: '6% SST & bread slicing',
    question: 'How do 6% SST pricing and whole-loaf slicing requests work?',
  },
];

export function buildQuickFaqReply(
  faqId: QuickFaqId,
  menuItems: BakeryItem[],
  bakeSchedule: BakeScheduleEntry[],
): string {
  switch (faqId) {
    case 'location-hours':
      return `Counter pickup is at ${BAKERY_LOCATION.name}, ${BAKERY_LOCATION.street}, ${BAKERY_LOCATION.cityPostal} (${BAKERY_LOCATION.phone}). We are open 7 days a week from 8:00am – 4:00pm, with Today or Tomorrow pickup slots: ${PICKUP_WINDOWS.join(', ')}.`;

    case 'stock-baking-now': {
      const watch = getStockWatchSummary(menuItems, bakeSchedule);
      const limitedNames = menuItems
        .filter((i) => i.availability === 'Limited Batch')
        .map((i) => `${i.name} (${formatCents(i.variants[0]?.priceCents ?? 0)})`);
      const soldOutNames = menuItems
        .filter((i) => i.availability === 'Sold Out')
        .map((i) => i.name);
      const activeOven = watch.activeBatches.map(
        (b) => `${b.time} ${b.itemName} (${b.status})`,
      );

      const parts = [
        `Right now ${watch.inStockCount} menu items are In Stock, ${watch.limitedCount} are Limited Batch, and ${watch.soldOutCount} are Sold Out.`,
      ];
      if (limitedNames.length > 0) {
        parts.push(`Limited batch: ${limitedNames.join(', ')}.`);
      }
      if (soldOutNames.length > 0) {
        parts.push(`Currently sold out: ${soldOutNames.join(', ')}.`);
      }
      if (activeOven.length > 0) {
        parts.push(`Upcoming / cooling batches: ${activeOven.join('; ')}.`);
      }
      return parts.join(' ');
    }

    case 'whole-cakes-pastries': {
      const sweetItems = menuItems.filter(
        (i) => i.category === 'Cake' || i.category === 'Strudel' || i.category === 'Tart',
      );
      const summary = sweetItems
        .map(
          (i) =>
            `${i.name} (${formatCents(i.variants[0]?.priceCents ?? 0)}, ${i.availability})`,
        )
        .join('; ');
      return `Our pastry bench bakes daily whole cakes, strudels, and tarts: ${summary}. All prices are in RM with 6% SST added at checkout.`;
    }

    case 'dietary-allergens': {
      const veganItems = menuItems
        .filter((i) => i.dietaryTags.includes('Vegan'))
        .map((i) => i.name);
      const nutFreeCount = menuItems.filter((i) =>
        i.dietaryTags.includes('Nut-Free'),
      ).length;
      return `Today's Vegan items are ${veganItems.join(', ')}. All ${nutFreeCount} nut-free menu items use zero tree nuts in their recipes (tap Options & Grains on any card for full wheat, dairy, egg, soy, or sesame allergen details).`;
    }

    case 'sst-slicing':
      return 'All menu prices are listed in Ringgit Malaysia (RM), and 6% SST is added cleanly to your subtotal at checkout in the Order Bag. Whole loaves such as Sourdough, Seeded Nordic Rye, Brown Bread, and White Bread can be ordered whole or sliced, and you can also write requests like thick-sliced or extra napkins in the Special Instructions box before confirming.';

    case 'sandwich-options': {
      const fillings = SANDWICH_PROTEINS.map(
        (p) => `${p.label} (+${formatCents(p.priceCents)})`,
      ).join(', ');
      const toppings = SANDWICH_TOPPINGS.map((t) => t.label).join(', ');
      const spreads = SANDWICH_SPREADS.map((s) => s.label).join(', ');
      return `Our Build-Your-Own Sandwich lets you pick any of 7 fresh bakery breads (from RM 5.75) with main fillings (${fillings}), fresh toppings (${toppings}), and spreads (${spreads}), toasted or unpressed.`;
    }
  }
}

export function buildChatContextPayload(
  menuItems: BakeryItem[],
  bakeSchedule: BakeScheduleEntry[],
): {
  menuContext: {
    name: string;
    category: string;
    availability: string;
    priceRm: string;
    batchTime: string;
  }[];
  scheduleContext: {
    time: string;
    itemName: string;
    batchSize: string;
    status: string;
  }[];
} {
  return {
    menuContext: menuItems.map((item) => ({
      name: item.name,
      category: item.category,
      availability: item.availability,
      priceRm: formatCents(item.variants[0]?.priceCents ?? 0),
      batchTime: item.batchTime,
    })),
    scheduleContext: bakeSchedule.map((entry) => ({
      time: entry.time,
      itemName: entry.itemName,
      batchSize: entry.batchSize,
      status: entry.status,
    })),
  };
}

export function buildLocalBakeryChatReply(
  query: string,
  menuItems: BakeryItem[],
  bakeSchedule: BakeScheduleEntry[],
): string {
  const normalized = query.trim().toLowerCase();
  if (!normalized) {
    return buildQuickFaqReply('location-hours', menuItems, bakeSchedule);
  }

  // Direct menu item matches by name or category keywords
  const matchedItems = menuItems.filter((item) => {
    const nameTokens = item.name.toLowerCase().split(/\s+/).filter((t) => t.length >= 3);
    const matchesName =
      normalized.includes(item.name.toLowerCase()) ||
      nameTokens.some((token) => normalized.includes(token));
    const matchesCategory = normalized.includes(item.category.toLowerCase());
    return matchesName || matchesCategory;
  });

  if (/\b(sandwich|sandwiches|filling|topping|spread|toast|toasted|burrata|truffle|duck|beef|salmon|chicken)\b/i.test(normalized)) {
    return buildQuickFaqReply('sandwich-options', menuItems, bakeSchedule);
  }

  if (/\b(vegan|nut|nuts|nut-free|allergen|allergy|dairy|egg|sesame)\b/i.test(normalized)) {
    return buildQuickFaqReply('dietary-allergens', menuItems, bakeSchedule);
  }

  if (matchedItems.length > 0 && matchedItems.length <= 4) {
    const summaries = matchedItems.map((item) => {
      const variantsText = item.variants
        .map((v) => `${v.label} at ${formatCents(v.priceCents)}`)
        .join(', ');
      return `${item.name} (${item.availability}, ${item.batchTime}): ${variantsText}.`;
    });
    return `${summaries.join(' ')} All prices are in RM with 6% SST added at checkout.`;
  }

  if (/\b(sst|tax|price|pricing|cost|slice|sliced|slicing|instruction|napkin)\b/i.test(normalized)) {
    return buildQuickFaqReply('sst-slicing', menuItems, bakeSchedule);
  }

  if (/\b(location|where|address|utm|kl|hour|hours|open|close|pickup|slot|time|phone|contact)\b/i.test(normalized)) {
    return buildQuickFaqReply('location-hours', menuItems, bakeSchedule);
  }

  if (/\b(stock|sold out|available|availability|batch|baking|oven|schedule|fresh|menu|what)\b/i.test(normalized)) {
    return buildQuickFaqReply('stock-baking-now', menuItems, bakeSchedule);
  }

  if (/\b(cake|cakes|strudel|strudels|tart|tarts|bread|breads|sourdough|pastry|pastries)\b/i.test(normalized)) {
    const sample = matchedItems.length > 0 ? matchedItems : menuItems.slice(0, 5);
    const list = sample
      .slice(0, 5)
      .map(
        (item) =>
          `${item.name} (${formatCents(item.variants[0]?.priceCents ?? 0)}, ${item.availability})`,
      )
      .join('; ');
    return `Fresh from today's menu: ${list}. Tap any item card on the menu to choose sizes or add it to your bag (6% SST applies at checkout).`;
  }

  return `We bake fresh daily at ${BAKERY_LOCATION.name} (${BAKERY_LOCATION.street}) for counter pickup 8:00am – 4:00pm. Today we have ${menuItems.filter((i) => i.availability !== 'Sold Out').length} items available across sourdough, daily loaves, cakes, strudels, tarts, and custom sandwiches — tap any Quick Question above or name an item for prices and batch times.`;
}

export function createDefaultChatbotLog(
  menuItems: BakeryItem[],
  bakeSchedule: BakeScheduleEntry[],
  baseSeed: number = Date.now(),
): ChatbotLogEntry[] {
  const faqLocation = QUICK_FAQ_ITEMS.find((q) => q.id === 'location-hours')!;
  const faqStock = QUICK_FAQ_ITEMS.find((q) => q.id === 'stock-baking-now')!;

  const customQ1 = 'Can I order a Whole Burnt Cheese Cake for 2:00pm pickup today?';
  const customQ2 =
    'Can I build a Smoked Duck Breast sandwich on Sourdough toasted with Burrata & Truffle Cream?';
  const customQ3 = 'Which breads and pastries are Vegan or Nut-Free today?';

  return [
    {
      id: 'chat-sample-1',
      question: customQ1,
      reply: buildLocalBakeryChatReply(customQ1, menuItems, bakeSchedule),
      timestampIso: new Date(baseSeed - 4 * 60 * 1000).toISOString(),
      source: 'custom',
    },
    {
      id: 'chat-sample-2',
      question: faqStock.question,
      reply: buildQuickFaqReply(faqStock.id, menuItems, bakeSchedule),
      timestampIso: new Date(baseSeed - 11 * 60 * 1000).toISOString(),
      source: 'faq',
    },
    {
      id: 'chat-sample-3',
      question: customQ2,
      reply: buildLocalBakeryChatReply(customQ2, menuItems, bakeSchedule),
      timestampIso: new Date(baseSeed - 23 * 60 * 1000).toISOString(),
      source: 'custom',
    },
    {
      id: 'chat-sample-4',
      question: customQ3,
      reply: buildLocalBakeryChatReply(customQ3, menuItems, bakeSchedule),
      timestampIso: new Date(baseSeed - 38 * 60 * 1000).toISOString(),
      source: 'custom',
    },
    {
      id: 'chat-sample-5',
      question: faqLocation.question,
      reply: buildQuickFaqReply(faqLocation.id, menuItems, bakeSchedule),
      timestampIso: new Date(baseSeed - 52 * 60 * 1000).toISOString(),
      source: 'faq',
    },
  ];
}

export function prependChatbotLogEntry(
  log: ChatbotLogEntry[],
  entry: ChatbotLogEntry,
  maxEntries: number = 100,
): ChatbotLogEntry[] {
  const cleanQuestion = entry.question.trim().slice(0, 600);
  const cleanReply = entry.reply.trim().slice(0, 2000);
  if (!cleanQuestion || !cleanReply) {
    return log;
  }

  const normalizedEntry: ChatbotLogEntry = {
    ...entry,
    question: cleanQuestion,
    reply: cleanReply,
  };

  const deduplicated = log.filter((item) => item.id !== normalizedEntry.id);
  return [normalizedEntry, ...deduplicated].slice(0, Math.max(1, maxEntries));
}

export function filterChatbotLog(
  log: ChatbotLogEntry[],
  sourceFilter: 'All' | ChatMessageSource,
  searchQuery: string,
): ChatbotLogEntry[] {
  const normalizedQuery = searchQuery.trim().toLowerCase();

  return log.filter((entry) => {
    if (sourceFilter !== 'All' && entry.source !== sourceFilter) {
      return false;
    }

    if (normalizedQuery.length > 0) {
      const haystack = `${entry.question} ${entry.reply}`.toLowerCase();
      if (!haystack.includes(normalizedQuery)) {
        return false;
      }
    }

    return true;
  });
}

export function deleteChatbotLogEntry(
  log: ChatbotLogEntry[],
  entryId: string,
): ChatbotLogEntry[] {
  return log.filter((entry) => entry.id !== entryId);
}



