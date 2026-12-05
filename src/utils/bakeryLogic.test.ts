import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BAKERY_ITEMS_CATALOG as BAKERY_ITEMS,
  BAKERY_LOCATION,
  BAKE_SCHEDULE,
  SANDWICH_BREADS_CATALOG as SANDWICH_BREADS,
  SANDWICH_PROTEINS,
  SANDWICH_SPREADS,
  SANDWICH_TOPPINGS,
} from '../data/bakeryCatalog';
import {
  QUICK_FAQ_ITEMS,
  TAX_RATE,
  addCustomCartItem,
  addItemToCart,
  buildChatContextPayload,
  buildLocalBakeryChatReply,
  buildQuickFaqReply,
  buildSandwichCartItem,
  calculateAdminMetrics,
  calculateCartSummary,
  calculateSalesDashboard,
  calculateSandwichPriceCents,
  createDefaultChatbotLog,
  createDefaultKitchenNotes,
  createKitchenNote,
  createOrderConfirmation,
  createSampleAdminOrders,
  deleteChatbotLogEntry,
  deleteKitchenNote,
  filterBakeryItems,
  filterChatbotLog,
  filterOrdersForAdmin,
  formatCents,
  formatOrderTimestamp,
  getOrderStatus,
  getStockWatchSummary,
  prependChatbotLogEntry,
  prependOrderToHistory,
  toggleKitchenNoteDone,
  updateBakeScheduleEntry,
  updateCartItemQuantity,
  updateMenuItemAvailability,
  updateMenuItemBasePrice,
  updateOrderStatusInHistory,
  validatePickupCheckout,
} from './bakeryLogic';

test('formatCents formats integer sen in Ringgit Malaysia (RM) cleanly', () => {
  assert.equal(formatCents(950), 'RM 9.50');
  assert.equal(formatCents(0), 'RM 0.00');
  assert.equal(formatCents(3800), 'RM 38.00');
});

test('filterBakeryItems filters breads, whole cakes, strudels, and tarts accurately', () => {
  assert.equal(BAKERY_ITEMS.length, 17);

  const cakes = filterBakeryItems(BAKERY_ITEMS, 'Cake', '', []);
  assert.equal(cakes.length, 3);
  assert.deepEqual(
    cakes.map((c) => c.name),
    ['Burnt Cheese Cake', 'Dark Moist Chocolate Cake', 'Onde Onde Cake'],
  );

  const strudels = filterBakeryItems(BAKERY_ITEMS, 'Strudel', '', []);
  assert.equal(strudels.length, 3);

  const tarts = filterBakeryItems(BAKERY_ITEMS, 'Tart', '', []);
  assert.equal(tarts.length, 3);

  const matchaMatch = filterBakeryItems(BAKERY_ITEMS, 'All', 'matcha', []);
  assert.equal(matchaMatch.length, 1);
  assert.equal(matchaMatch[0].id, 'uji-matcha-tart');
});

test('menu keeps clean ingredients without wine, alcohol, or halal label text and verifies UTM KL address', () => {
  assert.match(BAKERY_LOCATION.name, /UTM KL/);
  assert.match(BAKERY_LOCATION.street, /Jalan Sultan Yahya Petra/);

  const proteinLabels = SANDWICH_PROTEINS.map((p) => p.label);
  assert.ok(proteinLabels.includes('Smoked Duck Breast'));
  assert.ok(proteinLabels.includes('Smash Beef Crispy Edge Patty'));
  assert.ok(!proteinLabels.includes('Smoked Turkey Breast'));

  const toppingLabels = SANDWICH_TOPPINGS.map((t) => t.label);
  assert.ok(toppingLabels.includes('Avocado Salsa'));
  assert.ok(toppingLabels.includes('Spinach'));
  assert.ok(toppingLabels.includes('Sautéed Mushrooms'));
  assert.ok(toppingLabels.includes('Jalapeño & Tomato'));

  const spreadLabels = SANDWICH_SPREADS.map((s) => s.label);
  assert.ok(spreadLabels.includes('Burrata & Truffle Cream'));

  const allText = [
    ...BAKERY_ITEMS.map((i) => `${i.name} ${i.shortNote} ${i.description} ${i.grainSpec}`),
    ...proteinLabels,
    ...toppingLabels,
    ...spreadLabels,
  ]
    .join(' ')
    .toLowerCase();

  for (const forbidden of ['halal', 'wine', 'alcohol', 'rum', 'brandy', 'liqueur', 'beer', 'pork', 'bacon', 'mirin', 'dijon']) {
    const pattern = new RegExp(`\\b${forbidden}\\b`, 'i');
    assert.equal(pattern.test(allText), false, `Found unwanted term: ${forbidden}`);
  }
});

test('cart operations add, merge variants, update quantities, and compute totals', () => {
  const focaccia = BAKERY_ITEMS[0];
  const sourdough = BAKERY_ITEMS[1];

  let cart = addItemToCart([], focaccia, 'half-slab', 1);
  cart = addItemToCart(cart, focaccia, 'half-slab', 2);
  cart = addItemToCart(cart, sourdough, 'whole-unsliced', 1);

  assert.equal(cart.length, 2);
  assert.equal(cart[0].quantity, 3);

  assert.equal(TAX_RATE, 0.06);

  const summary = calculateCartSummary(cart);
  assert.equal(summary.itemCount, 4);
  assert.equal(summary.subtotalCents, 850 * 3 + 950);
  assert.equal(summary.taxCents, 210);
  assert.equal(summary.totalCents, 3710);

  cart = updateCartItemQuantity(cart, focaccia.id, 'half-slab', 0);
  assert.equal(cart.length, 1);
  const updatedSummary = calculateCartSummary(cart);
  assert.equal(updatedSummary.subtotalCents, 950);
  assert.equal(updatedSummary.taxCents, 57);
  assert.equal(updatedSummary.totalCents, 1007);
});

test('sandwich builder calculates pricing with new fillings, toppings, and Burrata & Truffle Cream', () => {
  const selection = {
    breadId: 'sourdough', // 650
    proteinId: 'smoked-duck', // 400
    toppingIds: ['avocado-salsa', 'sauteed-mushrooms', 'spinach', 'jalapeno-tomato'], // 150 + 125 + 75 + 75 = 425
    spreadId: 'burrata-truffle-cream', // 175
    toasted: true,
  };

  const unitPrice = calculateSandwichPriceCents(
    selection,
    SANDWICH_BREADS,
    SANDWICH_PROTEINS,
    SANDWICH_TOPPINGS,
    SANDWICH_SPREADS,
  );
  assert.equal(unitPrice, 1650);

  const customItem = buildSandwichCartItem(
    selection,
    2,
    SANDWICH_BREADS,
    SANDWICH_PROTEINS,
    SANDWICH_TOPPINGS,
    SANDWICH_SPREADS,
  );

  assert.equal(customItem.name, 'Custom Sourdough Sandwich');
  assert.equal(customItem.priceCents, 1650);
  assert.equal(customItem.quantity, 2);
  assert.match(customItem.variantLabel, /Smoked Duck Breast/);
  assert.match(customItem.variantLabel, /Burrata & Truffle Cream/);
  assert.match(customItem.variantLabel, /Hearth Toasted/);

  const cart = addCustomCartItem([], customItem);
  const sandwichSummary = calculateCartSummary(cart);
  assert.equal(sandwichSummary.subtotalCents, 3300);
  assert.equal(sandwichSummary.taxCents, 198);
  assert.equal(sandwichSummary.totalCents, 3498);
});

test('validatePickupCheckout rejects empty fields and accepts valid pickup details', () => {
  const sourdough = BAKERY_ITEMS[1];
  const cart = addItemToCart([], sourdough, 'whole-unsliced', 1);

  const invalid = validatePickupCheckout([], {
    customerName: 'A',
    email: 'not-an-email',
    phone: '123',
    pickupDay: 'Today',
    pickupWindow: '',
    notes: '',
  });

  assert.ok(invalid.cart);
  assert.ok(invalid.customerName);
  assert.ok(invalid.email);
  assert.ok(invalid.phone);
  assert.ok(invalid.pickupWindow);

  const valid = validatePickupCheckout(cart, {
    customerName: 'Amina Rahman',
    email: 'amina@utm.my',
    phone: '+60 12-345 6789',
    pickupDay: 'Today',
    pickupWindow: '2:00pm – 4:00pm',
    notes: 'Please slice thick',
  });

  assert.deepEqual(valid, {});

  const receipt = createOrderConfirmation(
    cart,
    {
      customerName: 'Amina Rahman',
      email: 'amina@utm.my',
      phone: '+60 12-345 6789',
      pickupDay: 'Today',
      pickupWindow: '2:00pm – 4:00pm',
      notes: 'Please slice thick',
    },
    1700000000420,
  );

  assert.match(receipt.orderNumber, /^SB-\d{4}$/);
  assert.equal(receipt.subtotalCents, 950);
  assert.equal(receipt.taxCents, 57);
  assert.equal(receipt.totalCents, 1007);
  assert.equal(receipt.items.length, 1);
});

test('prependOrderToHistory prepends newest orders, deduplicates, and caps history', () => {
  const sourdough = BAKERY_ITEMS[1];
  const cart = addItemToCart([], sourdough, 'whole-unsliced', 1);

  const first = createOrderConfirmation(
    cart,
    {
      customerName: 'Amina Rahman',
      email: 'amina@utm.my',
      phone: '+60 12-345 6789',
      pickupDay: 'Today',
      pickupWindow: '8:00am – 10:00am',
      notes: 'Sliced',
    },
    1700000000100,
  );
  const second = createOrderConfirmation(
    cart,
    {
      customerName: 'Hana Yusuf',
      email: 'hana@utm.my',
      phone: '+60 12-987 6543',
      pickupDay: 'Tomorrow',
      pickupWindow: '10:00am – 12:00pm',
      notes: 'Extra napkins',
    },
    1700000000250,
  );

  let history = prependOrderToHistory([], first, 2);
  history = prependOrderToHistory(history, second, 2);
  assert.equal(history.length, 2);
  assert.equal(history[0].orderNumber, second.orderNumber);

  // Deduplicates when same orderNumber is added again
  history = prependOrderToHistory(history, first, 2);
  assert.equal(history.length, 2);
  assert.equal(history[0].orderNumber, first.orderNumber);

  // Respects maxEntries cap
  const third = { ...second, orderNumber: 'SB-9999' };
  history = prependOrderToHistory(history, third, 2);
  assert.equal(history.length, 2);
  assert.equal(history[0].orderNumber, 'SB-9999');

  assert.notEqual(formatOrderTimestamp(first.placedAtIso), 'Recent order');
  assert.equal(formatOrderTimestamp('invalid-date'), 'Recent order');
});

test('admin order status, filtering, and metrics exclude cancelled orders from revenue and active queue', () => {
  const sampleOrders = createSampleAdminOrders(BAKERY_ITEMS, 1700000000000);
  assert.equal(sampleOrders.length, 3);
  assert.equal(getOrderStatus({ ...sampleOrders[0], status: undefined }), 'Pending');

  const initialMetrics = calculateAdminMetrics(sampleOrders, BAKERY_ITEMS);
  assert.equal(initialMetrics.totalOrders, 3);
  assert.equal(initialMetrics.activeOrders, 3);
  assert.equal(initialMetrics.readyForPickup, 1);
  assert.ok(initialMetrics.grossRevenueCents > 0);

  const cancelledOrderNum = sampleOrders[0].orderNumber;
  const updatedOrders = updateOrderStatusInHistory(
    sampleOrders,
    cancelledOrderNum,
    'Cancelled',
  );
  assert.equal(
    getOrderStatus(
      updatedOrders.find((o) => o.orderNumber === cancelledOrderNum)!,
    ),
    'Cancelled',
  );

  const updatedMetrics = calculateAdminMetrics(updatedOrders, BAKERY_ITEMS);
  assert.equal(updatedMetrics.activeOrders, 2);
  assert.equal(
    updatedMetrics.grossRevenueCents,
    initialMetrics.grossRevenueCents - sampleOrders[0].totalCents,
  );

  const readyMatches = filterOrdersForAdmin(
    updatedOrders,
    'Ready for Pickup',
    'amina',
  );
  assert.equal(readyMatches.length, 1);
  assert.equal(readyMatches[0].customerName, 'Amina Rahman');
});

test('admin menu and bake schedule updates mutate target items cleanly without altering siblings', () => {
  const soldOutMenu = updateMenuItemAvailability(
    BAKERY_ITEMS,
    'sourdough',
    'Sold Out',
  );
  assert.equal(
    soldOutMenu.find((i) => i.id === 'sourdough')?.availability,
    'Sold Out',
  );
  assert.equal(
    soldOutMenu.find((i) => i.id === 'olive-rosemary-focaccia')?.availability,
    'In Stock',
  );

  const repricedMenu = updateMenuItemBasePrice(soldOutMenu, 'sourdough', 1150);
  assert.equal(
    repricedMenu.find((i) => i.id === 'sourdough')?.variants[0].priceCents,
    1150,
  );

  // Ignores invalid below-minimum price
  const unchangedMenu = updateMenuItemBasePrice(repricedMenu, 'sourdough', 10);
  assert.equal(
    unchangedMenu.find((i) => i.id === 'sourdough')?.variants[0].priceCents,
    1150,
  );

  const updatedSchedule = updateBakeScheduleEntry(BAKE_SCHEDULE, 'sched-9', {
    status: 'Out of Oven',
    batchSize: '36 whole cakes',
  });
  const targetEntry = updatedSchedule.find((e) => e.id === 'sched-9');
  assert.equal(targetEntry?.status, 'Out of Oven');
  assert.equal(targetEntry?.batchSize, '36 whole cakes');
});

test('calculateSalesDashboard computes RM net, 6% SST, category mix, pickup demand, and excludes cancelled orders', () => {
  const sampleOrders = createSampleAdminOrders(BAKERY_ITEMS, 1700000000000);
  const fullSales = calculateSalesDashboard(sampleOrders, BAKERY_ITEMS);

  assert.equal(fullSales.validOrderCount, 3);
  assert.equal(fullSales.cancelledOrderCount, 0);
  assert.equal(fullSales.unitsSold, 10);
  assert.equal(fullSales.subtotalCents, 10050);
  assert.equal(fullSales.taxCents, 603);
  assert.equal(fullSales.grossRevenueCents, 10653);
  assert.equal(fullSales.averageOrderCents, Math.round(10653 / 3));
  assert.ok(fullSales.byCategory.length >= 3);
  assert.equal(fullSales.byPickupWindow.length, 3);
  assert.ok(fullSales.topItems.length >= 3);

  const withCancelled = updateOrderStatusInHistory(
    sampleOrders,
    'SB-4119',
    'Cancelled',
  );
  const activeSales = calculateSalesDashboard(withCancelled, BAKERY_ITEMS);
  assert.equal(activeSales.validOrderCount, 2);
  assert.equal(activeSales.cancelledOrderCount, 1);
  assert.ok(activeSales.grossRevenueCents < fullSales.grossRevenueCents);
});

test('getStockWatchSummary prioritizes Sold Out before Limited Batch and filters Out of Oven batches', () => {
  const updatedMenu = updateMenuItemAvailability(
    BAKERY_ITEMS,
    'sourdough',
    'Sold Out',
  );
  const watch = getStockWatchSummary(updatedMenu, BAKE_SCHEDULE);

  assert.equal(watch.soldOutCount, 1);
  assert.ok(watch.limitedCount >= 1);
  assert.equal(watch.inStockCount + watch.limitedCount + watch.soldOutCount, updatedMenu.length);
  assert.equal(watch.flaggedItems[0].id, 'sourdough');
  assert.equal(watch.flaggedItems[0].availability, 'Sold Out');
  assert.ok(watch.activeBatches.every((b) => b.status !== 'Out of Oven'));
});

test('kitchen note helpers create, toggle completion, and delete notes cleanly', () => {
  const defaults = createDefaultKitchenNotes(1700000000000);
  assert.equal(defaults.length, 2);
  assert.equal(defaults[0].done, false);

  const created = createKitchenNote('  Extra pandan glaze  ', 'Urgent', 1700000001234);
  assert.equal(created.text, 'Extra pandan glaze');
  assert.equal(created.tag, 'Urgent');
  assert.equal(created.done, false);

  const toggled = toggleKitchenNoteDone([created, ...defaults], created.id);
  assert.equal(toggled.find((n) => n.id === created.id)?.done, true);

  const deleted = deleteKitchenNote(toggled, created.id);
  assert.equal(deleted.length, defaults.length);
  assert.equal(deleted.some((n) => n.id === created.id), false);
});

test('quick FAQ replies reflect live menu stock, RM pricing, 6% SST, UTM KL address, and clean wording', () => {
  assert.equal(QUICK_FAQ_ITEMS.length, 6);

  const locationReply = buildQuickFaqReply('location-hours', BAKERY_ITEMS, BAKE_SCHEDULE);
  assert.match(locationReply, /UTM KL/);
  assert.match(locationReply, /8:00am – 4:00pm/);

  const updatedMenu = updateMenuItemAvailability(BAKERY_ITEMS, 'sourdough', 'Sold Out');
  const stockReply = buildQuickFaqReply('stock-baking-now', updatedMenu, BAKE_SCHEDULE);
  assert.match(stockReply, /Currently sold out: Sourdough/);
  assert.match(stockReply, /Onde Onde Cake/);

  const sweetReply = buildQuickFaqReply('whole-cakes-pastries', updatedMenu, BAKE_SCHEDULE);
  assert.match(sweetReply, /Burnt Cheese Cake/);
  assert.match(sweetReply, /Apple Strudel/);
  assert.match(sweetReply, /Citron Tart/);

  const dietaryReply = buildQuickFaqReply('dietary-allergens', updatedMenu, BAKE_SCHEDULE);
  assert.match(dietaryReply, /Vegan items/);
  assert.match(dietaryReply, /nut-free/i);

  const sstReply = buildQuickFaqReply('sst-slicing', updatedMenu, BAKE_SCHEDULE);
  assert.match(sstReply, /6% SST/);
  assert.match(sstReply, /Ringgit Malaysia/);

  const sandwichReply = buildQuickFaqReply('sandwich-options', updatedMenu, BAKE_SCHEDULE);
  assert.match(sandwichReply, /Smoked Duck Breast/);
  assert.match(sandwichReply, /Smash Beef Crispy Edge Patty/);
  assert.match(sandwichReply, /Burrata & Truffle Cream/);

  const allFaqText = [
    locationReply,
    stockReply,
    sweetReply,
    dietaryReply,
    sstReply,
    sandwichReply,
  ]
    .join(' ')
    .toLowerCase();
  for (const forbidden of ['halal', 'wine', 'alcohol']) {
    assert.equal(new RegExp(`\\b${forbidden}\\b`, 'i').test(allFaqText), false);
  }

  const ctx = buildChatContextPayload(updatedMenu, BAKE_SCHEDULE);
  assert.equal(ctx.menuContext.length, BAKERY_ITEMS.length);
  assert.equal(ctx.scheduleContext.length, BAKE_SCHEDULE.length);
});

test('buildLocalBakeryChatReply answers menu item, SST, location, sandwich, dietary, and general queries locally', () => {
  const cakeReply = buildLocalBakeryChatReply('How much is Burnt Cheese Cake?', BAKERY_ITEMS, BAKE_SCHEDULE);
  assert.match(cakeReply, /Burnt Cheese Cake/);
  assert.match(cakeReply, /RM 38\.00/);
  assert.match(cakeReply, /6% SST/);

  const hoursReply = buildLocalBakeryChatReply('Where at UTM KL can I pick up?', BAKERY_ITEMS, BAKE_SCHEDULE);
  assert.match(hoursReply, /8:00am – 4:00pm/);

  const sstReply = buildLocalBakeryChatReply('Can you slice my bread and explain tax?', BAKERY_ITEMS, BAKE_SCHEDULE);
  assert.match(sstReply, /6% SST/);

  const sandwichReply = buildLocalBakeryChatReply('What fillings for smoked duck sandwich?', BAKERY_ITEMS, BAKE_SCHEDULE);
  assert.match(sandwichReply, /Smoked Duck Breast/);

  const veganReply = buildLocalBakeryChatReply('Which items are vegan or nut-free?', BAKERY_ITEMS, BAKE_SCHEDULE);
  assert.match(veganReply, /Vegan items/);

  const fallbackReply = buildLocalBakeryChatReply('hello there', BAKERY_ITEMS, BAKE_SCHEDULE);
  assert.match(fallbackReply, /UTM KL/);
});

test('chatbot log helpers create defaults, prepend, filter by source/search, and delete entries cleanly', () => {
  const defaults = createDefaultChatbotLog(BAKERY_ITEMS, BAKE_SCHEDULE, 1700000000000);
  assert.equal(defaults.length, 5);
  assert.equal(filterChatbotLog(defaults, 'custom', '').length, 3);
  assert.equal(filterChatbotLog(defaults, 'faq', '').length, 2);

  let log = prependChatbotLogEntry([], {
    id: 'chat-1',
    question: '  Where is pickup?  ',
    reply: '  Counter pickup at UTM KL. ',
    timestampIso: '2026-12-05T08:00:00.000Z',
    source: 'faq',
  });
  log = prependChatbotLogEntry(log, {
    id: 'chat-2',
    question: 'Do you have Burnt Cheese Cake today?',
    reply: 'Yes, Burnt Cheese Cake is RM 38.00.',
    timestampIso: '2026-12-05T08:05:00.000Z',
    source: 'custom',
  });

  assert.equal(log.length, 2);
  assert.equal(log[0].id, 'chat-2');
  assert.equal(log[1].question, 'Where is pickup?');

  // Ignores blank entries
  log = prependChatbotLogEntry(log, {
    id: 'chat-blank',
    question: '   ',
    reply: 'Reply',
    timestampIso: '2026-12-05T08:06:00.000Z',
    source: 'custom',
  });
  assert.equal(log.length, 2);

  assert.equal(filterChatbotLog(log, 'custom', '').length, 1);
  assert.equal(filterChatbotLog(log, 'faq', '').length, 1);
  assert.equal(filterChatbotLog(log, 'All', 'cheese').length, 1);

  const afterDelete = deleteChatbotLogEntry(log, 'chat-1');
  assert.equal(afterDelete.length, 1);
  assert.equal(afterDelete[0].id, 'chat-2');
});



