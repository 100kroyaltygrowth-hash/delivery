import type { Category, MenuItem, Workplace, Settings } from "./types";

export const SEED_CATEGORIES: Record<string, Category> = {
  cat_coffee: { id: "cat_coffee", name: "Coffee", sortOrder: 1 },
  cat_bowls: { id: "cat_bowls", name: "Bowls & Toasts", sortOrder: 2 },
  cat_smoothies: { id: "cat_smoothies", name: "Smoothies", sortOrder: 3 },
  cat_bakery: { id: "cat_bakery", name: "Bakery", sortOrder: 4 },
};

export const SEED_RECIPES: Record<string, MenuItem> = {
  m_latte: {
    id: "m_latte",
    name: "Oat Milk Latte",
    description: "Double-shot espresso with steamed oat milk.",
    categoryId: "cat_coffee",
    visible: true,
    showImage: true,
    basePriceCents: 525,
    sizes: [
      { id: "s", label: "Small (8oz)", priceCents: 475 },
      { id: "m", label: "Medium (12oz)", priceCents: 525 },
      { id: "l", label: "Large (16oz)", priceCents: 595 },
    ],
    addOns: [
      { id: "shot", name: "Extra Shot", priceCents: 100 },
      { id: "vanilla", name: "Vanilla", priceCents: 75 },
    ],
    ingredients: ["Espresso (2 shots)", "Oat milk (10oz steamed)", "Light foam"],
  },
  m_acai: {
    id: "m_acai",
    name: "Açaí Bowl",
    description: "Acai blended with banana, topped with granola and fresh berries.",
    categoryId: "cat_bowls",
    visible: true,
    showImage: true,
    basePriceCents: 1295,
    sizes: [
      { id: "reg", label: "Regular", priceCents: 1295 },
      { id: "lg", label: "Large", priceCents: 1495 },
    ],
    addOns: [
      { id: "pb", name: "Peanut Butter", priceCents: 150 },
      { id: "honey", name: "Honey Drizzle", priceCents: 75 },
    ],
    ingredients: ["Acai puree", "Banana", "Granola", "Strawberries", "Blueberries"],
  },
  m_smoothie: {
    id: "m_smoothie",
    name: "Green Boost Smoothie",
    description: "Spinach, kale, banana, mango, ginger, almond milk.",
    categoryId: "cat_smoothies",
    visible: true,
    showImage: true,
    basePriceCents: 995,
    addOns: [
      { id: "protein", name: "Protein", priceCents: 200 },
      { id: "collagen", name: "Collagen", priceCents: 150 },
    ],
    ingredients: ["Spinach", "Kale", "Banana", "Mango", "Ginger", "Almond milk"],
  },
  m_croissant: {
    id: "m_croissant",
    name: "Butter Croissant",
    description: "Fresh-baked, all-butter croissant.",
    categoryId: "cat_bakery",
    visible: true,
    showImage: true,
    basePriceCents: 425,
    ingredients: ["Croissant (1)"],
  },
};

export const SEED_WORKPLACES: Record<string, Workplace> = {
  wp_acme: { id: "wp_acme", name: "Acme HQ", address: "100 Market St", deliveryFeeCents: 0, active: true },
  wp_lumen: { id: "wp_lumen", name: "Lumen Tower", address: "250 Mission St", deliveryFeeCents: 200, active: true },
};

export const SEED_SETTINGS: Settings = {
  allowOtherAddress: true,
  otherAddressFeeCents: 500,
  operatingHours: { startMinutes: 8 * 60, endMinutes: 14 * 60, slotMinutes: 30 },
  maxOrdersPerSlot: 10,
  brandName: "Cafe Delivery",
};
