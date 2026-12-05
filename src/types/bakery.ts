export type BakeryCategory =
  | 'All'
  | 'Sourdough'
  | 'Daily Loaves'
  | 'Morning Bake'
  | 'Savory'
  | 'Cake'
  | 'Strudel'
  | 'Tart';

export type DietaryTag = 'Vegan' | 'Nut-Free';

export interface ProductVariant {
  id: string;
  label: string;
  priceCents: number;
  weightGrams?: number;
}

export interface BakeryItem {
  id: string;
  name: string;
  category: Exclude<BakeryCategory, 'All'>;
  batchTime: string;
  shortNote: string;
  description: string;
  grainSpec: string;
  hydration?: string;
  fermentation: string;
  allergens: string[];
  dietaryTags: DietaryTag[];
  imageUrl: string;
  imageAlt: string;
  variants: ProductVariant[];
  availability: 'In Stock' | 'Limited Batch' | 'Sold Out';
}

export interface BakeScheduleEntry {
  id: string;
  time: string;
  itemId: string;
  itemName: string;
  category: Exclude<BakeryCategory, 'All'>;
  batchSize: string;
  status: 'Out of Oven' | 'Cooling' | 'In Deck Oven' | 'Sold Out';
}

export type OrderStatus =
  | 'Pending'
  | 'Baking'
  | 'Ready for Pickup'
  | 'Picked Up'
  | 'Cancelled';

export type AdminSection = 'dashboard' | 'orders' | 'menu' | 'schedule' | 'chat';

export type KitchenNoteTag = 'Prep' | 'Deck Oven' | 'Pastry Bench' | 'Urgent';

export interface KitchenNote {
  id: string;
  text: string;
  tag: KitchenNoteTag;
  createdAtIso: string;
  done: boolean;
}

export interface CartItem {
  itemId: string;
  variantId: string;
  name: string;
  variantLabel: string;
  priceCents: number;
  quantity: number;
  imageUrl: string;
}

export interface PickupDetails {
  customerName: string;
  email: string;
  phone: string;
  pickupDay: 'Today' | 'Tomorrow';
  pickupWindow: string;
  notes: string;
}

export interface PickupValidationErrors {
  customerName?: string;
  email?: string;
  phone?: string;
  pickupWindow?: string;
  cart?: string;
}

export interface OrderConfirmation {
  orderNumber: string;
  placedAtIso: string;
  pickupDay: 'Today' | 'Tomorrow';
  pickupWindow: string;
  customerName: string;
  email: string;
  phone: string;
  notes: string;
  items: CartItem[];
  subtotalCents: number;
  taxCents: number;
  totalCents: number;
  status?: OrderStatus;
}

export interface SandwichOption {
  id: string;
  label: string;
  priceCents: number;
  note?: string;
  imageUrl?: string;
}

export interface SandwichSelection {
  breadId: string;
  proteinId: string;
  toppingIds: string[];
  spreadId: string;
  toasted: boolean;
}

export type ChatRole = 'user' | 'assistant';

export interface ChatMessage {
  id: string;
  role: ChatRole;
  text: string;
  timestampIso: string;
  isError?: boolean;
}

export type QuickFaqId =
  | 'location-hours'
  | 'stock-baking-now'
  | 'whole-cakes-pastries'
  | 'sandwich-options'
  | 'dietary-allergens'
  | 'sst-slicing';

export interface QuickFaqItem {
  id: QuickFaqId;
  label: string;
  question: string;
}

export type ChatMessageSource = 'faq' | 'custom';

export interface ChatbotLogEntry {
  id: string;
  question: string;
  reply: string;
  timestampIso: string;
  source: ChatMessageSource;
}

