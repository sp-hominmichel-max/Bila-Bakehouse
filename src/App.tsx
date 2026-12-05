/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useState } from 'react';
import { AdminLoginGate } from './components/AdminLoginGate';
import { AdminView } from './components/AdminView';
import { BagDrawer } from './components/BagDrawer';
import { BakeryChatbot } from './components/BakeryChatbot';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { Hero } from './components/Hero';
import { MenuSection } from './components/MenuSection';
import { ProductModal } from './components/ProductModal';
import { SandwichBuilder } from './components/SandwichBuilder';
import { ScheduleCraftSection } from './components/ScheduleCraftSection';
import { BAKE_SCHEDULE, BAKERY_ITEMS } from './data/bakeryData';
import type {
  BakeScheduleEntry,
  BakeryCategory,
  BakeryItem,
  CartItem,
  ChatbotLogEntry,
  DietaryTag,
  KitchenNote,
  KitchenNoteTag,
  OrderConfirmation,
  OrderStatus,
  PickupDetails,
} from './types/bakery';
import {
  addCustomCartItem,
  addItemToCart,
  calculateCartSummary,
  createDefaultChatbotLog,
  createDefaultKitchenNotes,
  createKitchenNote,
  createOrderConfirmation,
  createSampleAdminOrders,
  deleteChatbotLogEntry,
  deleteKitchenNote,
  filterBakeryItems,
  prependChatbotLogEntry,
  prependOrderToHistory,
  toggleKitchenNoteDone,
  updateBakeScheduleEntry,
  updateCartItemQuantity,
  updateMenuItemAvailability,
  updateMenuItemBasePrice,
  updateOrderStatusInHistory,
} from './utils/bakeryLogic';

const CART_STORAGE_KEY = 'bila2_bakehouse_cart_v1';
const ORDER_STORAGE_KEY = 'bila2_bakehouse_last_order_v1';
const ORDER_HISTORY_STORAGE_KEY = 'bila2_bakehouse_order_history_v1';
const MENU_STORAGE_KEY = 'bila2_bakehouse_menu_v1';
const SCHEDULE_STORAGE_KEY = 'bila2_bakehouse_schedule_v1';
const KITCHEN_NOTES_STORAGE_KEY = 'bila2_bakehouse_kitchen_notes_v1';
const CHATBOT_LOG_STORAGE_KEY = 'bila2_bakehouse_chatbot_log_v1';

function readStoredCart(): CartItem[] {
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function readStoredOrder(): OrderConfirmation | null {
  try {
    const raw = window.localStorage.getItem(ORDER_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as OrderConfirmation;
  } catch {
    return null;
  }
}

function readStoredOrderHistory(): OrderConfirmation[] {
  try {
    const raw = window.localStorage.getItem(ORDER_HISTORY_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed as OrderConfirmation[];
      }
    }
    const legacyLastOrder = readStoredOrder();
    return legacyLastOrder ? [legacyLastOrder] : [];
  } catch {
    return [];
  }
}

function readStoredMenuItems(): BakeryItem[] {
  try {
    const raw = window.localStorage.getItem(MENU_STORAGE_KEY);
    if (!raw) return BAKERY_ITEMS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0
      ? (parsed as BakeryItem[])
      : BAKERY_ITEMS;
  } catch {
    return BAKERY_ITEMS;
  }
}

function readStoredSchedule(): BakeScheduleEntry[] {
  try {
    const raw = window.localStorage.getItem(SCHEDULE_STORAGE_KEY);
    if (!raw) return BAKE_SCHEDULE;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0
      ? (parsed as BakeScheduleEntry[])
      : BAKE_SCHEDULE;
  } catch {
    return BAKE_SCHEDULE;
  }
}

function readStoredKitchenNotes(): KitchenNote[] {
  try {
    const raw = window.localStorage.getItem(KITCHEN_NOTES_STORAGE_KEY);
    if (raw === null) return createDefaultKitchenNotes();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as KitchenNote[]) : [];
  } catch {
    return createDefaultKitchenNotes();
  }
}

function readStoredChatbotLog(): ChatbotLogEntry[] {
  try {
    const raw = window.localStorage.getItem(CHATBOT_LOG_STORAGE_KEY);
    if (raw === null) return createDefaultChatbotLog(BAKERY_ITEMS, BAKE_SCHEDULE);
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ChatbotLogEntry[]) : [];
  } catch {
    return createDefaultChatbotLog(BAKERY_ITEMS, BAKE_SCHEDULE);
  }
}

function readInitialView(): 'storefront' | 'admin' {
  try {
    const pathname = window.location.pathname.replace(/\/+$/, '');
    const params = new URLSearchParams(window.location.search);
    if (
      pathname === '/admin' ||
      params.get('view') === 'admin' ||
      window.location.hash === '#admin'
    ) {
      return 'admin';
    }
  } catch {
    // Ignore URL parsing issues
  }
  return 'storefront';
}

export default function App() {
  const [activeView, setActiveView] = useState<'storefront' | 'admin'>(
    readInitialView,
  );
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [adminUsername, setAdminUsername] = useState<string>('');
  const [signedOutNotice, setSignedOutNotice] = useState<boolean>(false);
  const [selectedCategory, setSelectedCategory] = useState<BakeryCategory>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedDietary, setSelectedDietary] = useState<DietaryTag[]>([]);
  const [activeProduct, setActiveProduct] = useState<BakeryItem | null>(null);
  const [bagOpen, setBagOpen] = useState<boolean>(false);
  const [cart, setCart] = useState<CartItem[]>(readStoredCart);
  const [lastOrder, setLastOrder] = useState<OrderConfirmation | null>(readStoredOrder);
  const [orderHistory, setOrderHistory] = useState<OrderConfirmation[]>(
    readStoredOrderHistory,
  );
  const [menuItems, setMenuItems] = useState<BakeryItem[]>(readStoredMenuItems);
  const [bakeSchedule, setBakeSchedule] = useState<BakeScheduleEntry[]>(
    readStoredSchedule,
  );
  const [kitchenNotes, setKitchenNotes] = useState<KitchenNote[]>(
    readStoredKitchenNotes,
  );
  const [chatbotLog, setChatbotLog] = useState<ChatbotLogEntry[]>(
    readStoredChatbotLog,
  );
  const [recentlyAddedId, setRecentlyAddedId] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState<string>('');

  useEffect(() => {
    const syncViewFromLocation = () => {
      setActiveView(readInitialView());
    };
    window.addEventListener('popstate', syncViewFromLocation);
    window.addEventListener('hashchange', syncViewFromLocation);
    return () => {
      window.removeEventListener('popstate', syncViewFromLocation);
      window.removeEventListener('hashchange', syncViewFromLocation);
    };
  }, []);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.altKey && event.shiftKey && event.key.toLowerCase() === 'a') {
        const target = event.target as HTMLElement | null;
        const tagName = target?.tagName?.toLowerCase();
        if (
          tagName === 'input' ||
          tagName === 'textarea' ||
          tagName === 'select' ||
          target?.isContentEditable
        ) {
          return;
        }
        event.preventDefault();
        switchView('admin');
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    if (
      activeView !== 'admin' ||
      !adminToken ||
      adminToken.startsWith('static-session.')
    ) {
      return;
    }
    let cancelled = false;
    fetch('/api/admin/session', {
      headers: { Authorization: `Bearer ${adminToken}` },
    })
      .then((res) => {
        const contentType = res.headers.get('content-type') || '';
        if (
          res.status === 401 &&
          contentType.toLowerCase().includes('application/json') &&
          !cancelled
        ) {
          setAdminToken(null);
          setAdminUsername('');
        }
      })
      .catch(() => {
        // Ignore transient network errors on revalidation
      });
    return () => {
      cancelled = true;
    };
  }, [activeView, adminToken]);

  useEffect(() => {
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage quota issues cleanly
    }
  }, [cart]);

  useEffect(() => {
    try {
      if (lastOrder) {
        window.localStorage.setItem(ORDER_STORAGE_KEY, JSON.stringify(lastOrder));
      } else {
        window.localStorage.removeItem(ORDER_STORAGE_KEY);
      }
    } catch {
      // Ignore storage quota issues cleanly
    }
  }, [lastOrder]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        ORDER_HISTORY_STORAGE_KEY,
        JSON.stringify(orderHistory),
      );
    } catch {
      // Ignore storage quota issues cleanly
    }
  }, [orderHistory]);

  useEffect(() => {
    try {
      window.localStorage.setItem(MENU_STORAGE_KEY, JSON.stringify(menuItems));
    } catch {
      // Ignore storage quota issues cleanly
    }
  }, [menuItems]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        SCHEDULE_STORAGE_KEY,
        JSON.stringify(bakeSchedule),
      );
    } catch {
      // Ignore storage quota issues cleanly
    }
  }, [bakeSchedule]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        KITCHEN_NOTES_STORAGE_KEY,
        JSON.stringify(kitchenNotes),
      );
    } catch {
      // Ignore storage quota issues cleanly
    }
  }, [kitchenNotes]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        CHATBOT_LOG_STORAGE_KEY,
        JSON.stringify(chatbotLog),
      );
    } catch {
      // Ignore storage quota issues cleanly
    }
  }, [chatbotLog]);

  useEffect(() => {
    if (!recentlyAddedId) return;
    const timer = window.setTimeout(() => setRecentlyAddedId(null), 1200);
    return () => window.clearTimeout(timer);
  }, [recentlyAddedId]);

  const switchView = (nextView: 'storefront' | 'admin') => {
    setActiveView(nextView);
    setBagOpen(false);
    setActiveProduct(null);
    try {
      const url = new URL(window.location.href);
      if (nextView === 'admin') {
        url.pathname = '/admin';
        url.searchParams.delete('view');
        url.hash = '';
      } else {
        if (url.pathname.replace(/\/+$/, '') === '/admin') {
          url.pathname = '/';
        }
        url.searchParams.delete('view');
        url.hash = '';
      }
      window.history.replaceState({}, '', url.toString());
    } catch {
      // Ignore history errors cleanly
    }
    window.scrollTo({ top: 0 });
  };

  const handleAdminSignInSuccess = (token: string, username: string) => {
    setAdminToken(token);
    setAdminUsername(username);
    setSignedOutNotice(false);
    setAnnouncement(`Signed in as ${username}.`);
  };

  const handleAdminSignOut = () => {
    const tokenToRevoke = adminToken;
    setAdminToken(null);
    setAdminUsername('');
    setSignedOutNotice(true);
    setAnnouncement('Signed out of Admin View.');
    if (tokenToRevoke && !tokenToRevoke.startsWith('static-session.')) {
      fetch('/api/admin/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${tokenToRevoke}` },
      }).catch(() => {
        // Ignore network errors during logout
      });
    }
  };

  const filteredItems = useMemo(
    () =>
      filterBakeryItems(
        menuItems,
        selectedCategory,
        searchQuery,
        selectedDietary,
      ),
    [menuItems, selectedCategory, searchQuery, selectedDietary],
  );

  const { itemCount } = useMemo(() => calculateCartSummary(cart), [cart]);

  const handleToggleDietary = (tag: DietaryTag) => {
    setSelectedDietary((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag],
    );
  };

  const handleClearFilters = () => {
    setSelectedCategory('All');
    setSearchQuery('');
    setSelectedDietary([]);
  };

  const handleAddToBag = (
    item: BakeryItem,
    variantId: string,
    quantity: number = 1,
  ) => {
    if (item.availability === 'Sold Out') return;
    setCart((prev) => addItemToCart(prev, item, variantId, quantity));
    setRecentlyAddedId(item.id);
    setAnnouncement(`Added ${quantity} ${item.name} to your bag.`);
  };

  const handleQuickAdd = (item: BakeryItem) => {
    const defaultVariant = item.variants[0];
    if (!defaultVariant || item.availability === 'Sold Out') return;
    handleAddToBag(item, defaultVariant.id, 1);
  };

  const handleAddCustomSandwich = (customItem: CartItem) => {
    setCart((prev) => addCustomCartItem(prev, customItem));
    setAnnouncement(`Added ${customItem.quantity} ${customItem.name} to your bag.`);
  };

  const handleUpdateQuantity = (
    itemId: string,
    variantId: string,
    nextQty: number,
  ) => {
    setCart((prev) => updateCartItemQuantity(prev, itemId, variantId, nextQty));
  };

  const handlePlaceOrder = (details: PickupDetails): OrderConfirmation => {
    const confirmation = createOrderConfirmation(cart, details);
    setLastOrder(confirmation);
    setOrderHistory((prev) => prependOrderToHistory(prev, confirmation));
    setCart([]);
    setAnnouncement(
      `Order ${confirmation.orderNumber} confirmed for ${confirmation.pickupDay} pickup.`,
    );
    return confirmation;
  };

  const handleReorderItems = (items: CartItem[]) => {
    setCart((prev) =>
      items.reduce((acc, item) => addCustomCartItem(acc, item), prev),
    );
    setLastOrder(null);
    setAnnouncement('Previous order items added back to your bag.');
  };

  const handleClearOrderHistory = () => {
    setOrderHistory([]);
    setLastOrder(null);
    setAnnouncement('Order history cleared.');
  };

  const handleUpdateOrderStatus = (
    orderNumber: string,
    nextStatus: OrderStatus,
  ) => {
    setOrderHistory((prev) =>
      updateOrderStatusInHistory(prev, orderNumber, nextStatus),
    );
    setLastOrder((prev) =>
      prev && prev.orderNumber === orderNumber
        ? { ...prev, status: nextStatus }
        : prev,
    );
    setAnnouncement(`Order ${orderNumber} updated to ${nextStatus}.`);
  };

  const handleLoadSampleOrders = () => {
    const samples = createSampleAdminOrders(menuItems);
    setOrderHistory(samples);
    setAnnouncement('Loaded sample pickup orders.');
  };

  const handleUpdateMenuAvailability = (
    itemId: string,
    availability: BakeryItem['availability'],
  ) => {
    setMenuItems((prev) =>
      updateMenuItemAvailability(prev, itemId, availability),
    );
  };

  const handleUpdateMenuBasePrice = (itemId: string, nextPriceCents: number) => {
    setMenuItems((prev) =>
      updateMenuItemBasePrice(prev, itemId, nextPriceCents),
    );
  };

  const handleAddMenuItem = (item: BakeryItem) => {
    setMenuItems((prev) => [item, ...prev]);
    setAnnouncement(`Published ${item.name} to the daily menu.`);
  };

  const handleResetMenu = () => {
    setMenuItems(BAKERY_ITEMS);
    setAnnouncement('Daily menu reset to defaults.');
  };

  const handleUpdateScheduleEntry = (
    entryId: string,
    patch: Partial<Pick<BakeScheduleEntry, 'status' | 'batchSize'>>,
  ) => {
    setBakeSchedule((prev) => updateBakeScheduleEntry(prev, entryId, patch));
  };

  const handleResetSchedule = () => {
    setBakeSchedule(BAKE_SCHEDULE);
    setAnnouncement('Bake schedule reset to defaults.');
  };

  const handleAddKitchenNote = (text: string, tag: KitchenNoteTag) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    const note = createKitchenNote(trimmed, tag);
    setKitchenNotes((prev) => [note, ...prev]);
    setAnnouncement(`Added ${tag} kitchen note.`);
  };

  const handleToggleKitchenNote = (noteId: string) => {
    setKitchenNotes((prev) => toggleKitchenNoteDone(prev, noteId));
  };

  const handleDeleteKitchenNote = (noteId: string) => {
    setKitchenNotes((prev) => deleteKitchenNote(prev, noteId));
    setAnnouncement('Kitchen note removed.');
  };

  const handleRecordChatInteraction = (entry: ChatbotLogEntry) => {
    setChatbotLog((prev) => prependChatbotLogEntry(prev, entry));
  };

  const handleDeleteChatbotEntry = (entryId: string) => {
    setChatbotLog((prev) => deleteChatbotLogEntry(prev, entryId));
    setAnnouncement('Chatbot message removed.');
  };

  const handleClearChatbotLog = () => {
    setChatbotLog([]);
    setAnnouncement('Chatbot message log cleared.');
  };

  const handleLoadSampleChatbotLog = () => {
    setChatbotLog(createDefaultChatbotLog(menuItems, bakeSchedule));
    setAnnouncement('Loaded sample chatbot questions and quick FAQs.');
  };

  if (activeView === 'admin') {
    if (!adminToken) {
      return (
        <>
          <AdminLoginGate
            onSuccess={handleAdminSignInSuccess}
            onExitToStorefront={() => {
              setSignedOutNotice(false);
              switchView('storefront');
            }}
            signedOutNotice={signedOutNotice}
          />
          <div className="sr-only" aria-live="polite">
            {announcement}
          </div>
        </>
      );
    }

    return (
      <>
        <AdminView
          orders={orderHistory}
          menuItems={menuItems}
          bakeSchedule={bakeSchedule}
          kitchenNotes={kitchenNotes}
          chatbotLog={chatbotLog}
          adminUsername={adminUsername}
          onExitAdmin={() => switchView('storefront')}
          onSignOut={handleAdminSignOut}
          onUpdateOrderStatus={handleUpdateOrderStatus}
          onLoadSampleOrders={handleLoadSampleOrders}
          onClearOrders={handleClearOrderHistory}
          onUpdateMenuAvailability={handleUpdateMenuAvailability}
          onUpdateMenuBasePrice={handleUpdateMenuBasePrice}
          onAddMenuItem={handleAddMenuItem}
          onResetMenu={handleResetMenu}
          onUpdateScheduleEntry={handleUpdateScheduleEntry}
          onResetSchedule={handleResetSchedule}
          onAddKitchenNote={handleAddKitchenNote}
          onToggleKitchenNote={handleToggleKitchenNote}
          onDeleteKitchenNote={handleDeleteKitchenNote}
          onDeleteChatbotEntry={handleDeleteChatbotEntry}
          onClearChatbotLog={handleClearChatbotLog}
          onLoadSampleChatbotLog={handleLoadSampleChatbotLog}
        />
        <div className="sr-only" aria-live="polite">
          {announcement}
        </div>
      </>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F6F3] text-[#18181B] overflow-x-clip">
      <Header
        itemCount={itemCount}
        onOpenBag={() => setBagOpen(true)}
      />

      <main className="flex-1">
        <Hero />

        <MenuSection
          items={filteredItems}
          selectedCategory={selectedCategory}
          onSelectCategory={setSelectedCategory}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          selectedDietary={selectedDietary}
          onToggleDietary={handleToggleDietary}
          onClearFilters={handleClearFilters}
          onSelectProduct={setActiveProduct}
          onQuickAdd={handleQuickAdd}
          recentlyAddedId={recentlyAddedId}
        />

        <SandwichBuilder onAddSandwich={handleAddCustomSandwich} />

        <ScheduleCraftSection
          bakeSchedule={bakeSchedule}
          menuItems={menuItems}
          onQuickAdd={handleQuickAdd}
          recentlyAddedId={recentlyAddedId}
        />
      </main>

      <Footer onOpenAdminLogin={() => switchView('admin')} />

      <ProductModal
        item={activeProduct}
        onClose={() => setActiveProduct(null)}
        onAddToBag={handleAddToBag}
      />

      <BagDrawer
        isOpen={bagOpen}
        onClose={() => setBagOpen(false)}
        cart={cart}
        onUpdateQuantity={handleUpdateQuantity}
        onPlaceOrder={handlePlaceOrder}
        lastOrder={lastOrder}
        onClearLastOrder={() => setLastOrder(null)}
        orderHistory={orderHistory}
        onReorder={handleReorderItems}
        onClearHistory={handleClearOrderHistory}
      />

      <BakeryChatbot
        menuItems={menuItems}
        bakeSchedule={bakeSchedule}
        hidden={bagOpen || activeProduct !== null}
        onRecordInteraction={handleRecordChatInteraction}
      />

      <div className="sr-only" aria-live="polite">
        {announcement}
      </div>
    </div>
  );
}
