export type Category = {
  id: string;
  name: string;
  sortOrder?: number;
};

export type SizeTier = {
  id: string;
  label: string;
  priceCents: number;
};

export type AddOn = {
  id: string;
  name: string;
  priceCents: number;
};

export type MenuItem = {
  id: string;
  name: string;
  description?: string;
  categoryId: string;
  imageUrl?: string;
  showImage?: boolean;
  visible?: boolean;
  basePriceCents: number;
  sizes?: SizeTier[];
  addOns?: AddOn[];
  ingredients?: string[];
};

export type Workplace = {
  id: string;
  name: string;
  address?: string;
  deliveryFeeCents: number;
  active?: boolean;
};

export type Settings = {
  allowOtherAddress?: boolean;
  otherAddressFeeCents?: number;
  operatingHours?: {
    startMinutes: number;
    endMinutes: number;
    slotMinutes: number;
  };
  maxOrdersPerSlot?: number;
  brandName?: string;
};

export type CartLine = {
  lineId: string;
  itemId: string;
  name: string;
  sizeLabel?: string;
  addOns: { id: string; name: string; priceCents: number }[];
  unitPriceCents: number;
  quantity: number;
  notes?: string;
};

export type Lead = {
  name: string;
  email: string;
  phone: string;
};

export type OrderType = "individual" | "group";

export type Order = {
  id?: string;
  createdAt: number;
  status: "pending" | "fulfilled" | "cancelled";
  type: OrderType;
  lead: Lead;
  workplaceId: string;
  workplaceName: string;
  customAddress?: string;
  deliverySlotISO: string;
  lines: CartLine[];
  subtotalCents: number;
  deliveryFeeCents: number;
  totalCents: number;
  fulfilledLines?: Record<string, boolean>;
  stripeSessionId?: string;
  groupLinkId?: string;
};

export type GroupLink = {
  id: string;
  label: string;
  workplaceId: string;
  deliverySlotISO: string;
  createdAt: number;
  expiresAt?: number;
};
