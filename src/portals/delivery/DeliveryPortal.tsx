import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChefHat,
  CheckCircle2,
  Loader2,
  ShoppingCart,
  User,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { cn, formatCurrency, formatTime, isoDate, uid } from "@/lib/utils";
import { useRtdb } from "@/hooks/useRtdb";
import { firebaseReady, pushNode } from "@/lib/firebase";
import { sendLeadToCRM } from "@/lib/crm";
import { startStripeCheckout, buildLineItems } from "@/lib/checkout";
import type {
  CartLine,
  Category,
  GroupLink,
  Lead,
  MenuItem,
  Order,
  OrderType,
  Settings,
  Workplace,
} from "@/lib/types";
import { SEED_CATEGORIES, SEED_RECIPES, SEED_SETTINGS, SEED_WORKPLACES } from "@/lib/seedData";
import { ItemCustomizer } from "./ItemCustomizer";

type Step = "lead" | "location" | "menu" | "cart" | "review";

const STEPS: { id: Step; title: string }[] = [
  { id: "lead", title: "Your details" },
  { id: "location", title: "Location & time" },
  { id: "menu", title: "Menu" },
  { id: "cart", title: "Cart" },
  { id: "review", title: "Review" },
];

export default function DeliveryPortal() {
  const [params] = useSearchParams();
  const groupLinkId = params.get("group") || null;
  const status = params.get("status");

  const recipesRtdb = useRtdb<Record<string, MenuItem>>("/recipes");
  const categoriesRtdb = useRtdb<Record<string, Category>>("/categories");
  const settingsRtdb = useRtdb<Settings>("/settings");
  const workplacesRtdb = useRtdb<Record<string, Workplace>>("/workplaces");
  const ordersRtdb = useRtdb<Record<string, Order>>("/orders");
  const groupLinksRtdb = useRtdb<Record<string, GroupLink>>("/groupLinks");

  const recipes = recipesRtdb.data || SEED_RECIPES;
  const categories = categoriesRtdb.data || SEED_CATEGORIES;
  const settings: Settings = settingsRtdb.data || SEED_SETTINGS;
  const workplaces = workplacesRtdb.data || SEED_WORKPLACES;
  const orders = ordersRtdb.data || {};
  const groupLinks = groupLinksRtdb.data || {};

  const lockedGroup = groupLinkId ? groupLinks[groupLinkId] : null;

  const [step, setStep] = useState<Step>("lead");
  const [orderType, setOrderType] = useState<OrderType>(lockedGroup ? "group" : "individual");
  const [lead, setLead] = useState<Lead>({ name: "", email: "", phone: "" });
  const [leadSent, setLeadSent] = useState(false);
  const [workplaceId, setWorkplaceId] = useState<string>(lockedGroup?.workplaceId || "");
  const [customAddress, setCustomAddress] = useState<string>("");
  const [deliverySlotISO, setDeliverySlotISO] = useState<string>(lockedGroup?.deliverySlotISO || "");
  const [cart, setCart] = useState<CartLine[]>([]);
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [customizingItem, setCustomizingItem] = useState<MenuItem | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    if (lockedGroup) {
      setOrderType("group");
      setWorkplaceId(lockedGroup.workplaceId);
      setDeliverySlotISO(lockedGroup.deliverySlotISO);
    }
  }, [lockedGroup]);

  const selectedWorkplace = workplaceId === "__other" ? null : workplaces[workplaceId];
  const isOtherAddress = workplaceId === "__other";
  const deliveryFeeCents = isOtherAddress
    ? settings.otherAddressFeeCents || 0
    : selectedWorkplace?.deliveryFeeCents || 0;

  const subtotalCents = useMemo(
    () => cart.reduce((sum, l) => sum + l.unitPriceCents * l.quantity, 0),
    [cart]
  );
  const totalCents = subtotalCents + (cart.length ? deliveryFeeCents : 0);

  const stepIndex = STEPS.findIndex((s) => s.id === step);

  function next() {
    const idx = STEPS.findIndex((s) => s.id === step);
    if (idx < STEPS.length - 1) setStep(STEPS[idx + 1].id);
  }
  function prev() {
    const idx = STEPS.findIndex((s) => s.id === step);
    if (idx > 0) setStep(STEPS[idx - 1].id);
  }

  async function handleLeadNext() {
    if (!lead.name.trim() || !lead.email.trim() || !lead.phone.trim()) return;
    if (!leadSent) {
      sendLeadToCRM(lead, { orderType, groupLinkId }).then(() => setLeadSent(true));
    }
    next();
  }

  function handleAddToCart(line: CartLine) {
    setCart((c) => [...c, line]);
    setCustomizingItem(null);
  }

  function updateQty(lineId: string, qty: number) {
    setCart((c) =>
      c
        .map((l) => (l.lineId === lineId ? { ...l, quantity: Math.max(0, qty) } : l))
        .filter((l) => l.quantity > 0)
    );
  }
  function removeLine(lineId: string) {
    setCart((c) => c.filter((l) => l.lineId !== lineId));
  }

  async function handlePlaceOrder() {
    setSubmitting(true);
    setSubmitError(null);
    try {
      const workplaceName = isOtherAddress
        ? `Custom: ${customAddress}`
        : selectedWorkplace?.name || "Unknown";
      const order: Order = {
        createdAt: Date.now(),
        status: "pending",
        type: orderType,
        lead,
        workplaceId: isOtherAddress ? "__other" : workplaceId,
        workplaceName,
        customAddress: isOtherAddress ? customAddress : undefined,
        deliverySlotISO,
        lines: cart,
        subtotalCents,
        deliveryFeeCents,
        totalCents,
        groupLinkId: groupLinkId || undefined,
        fulfilledLines: {},
      };

      let orderId: string | null = null;
      if (firebaseReady) {
        orderId = await pushNode("/orders", order);
      } else {
        orderId = uid("ord_");
        console.info("[Order] Firebase not configured; order would be:", { id: orderId, ...order });
      }

      await sendLeadToCRM(lead, {
        event: "order.placed",
        orderId,
        orderType,
        totalCents,
        deliverySlotISO,
        workplaceName,
        itemCount: cart.reduce((s, l) => s + l.quantity, 0),
      });

      try {
        const url = await startStripeCheckout({
          items: buildLineItems(cart, deliveryFeeCents),
          customer: { email: lead.email, name: lead.name, phone: lead.phone },
          metadata: {
            order_id: orderId || "",
            order_type: orderType,
            delivery_slot: deliverySlotISO,
            workplace: workplaceName,
          },
        });
        window.location.href = url;
      } catch (e) {
        console.warn("[Stripe] Checkout unavailable, marking order as placed without redirect.", e);
        setStep("review");
        setSubmitError(
          "Order saved, but Stripe Checkout is not configured. Configure STRIPE_SECRET_KEY in your Netlify environment to enable payments."
        );
      }
    } catch (e) {
      setSubmitError(String(e));
    } finally {
      setSubmitting(false);
    }
  }

  const canNext = (() => {
    if (step === "lead") return lead.name && lead.email && lead.phone;
    if (step === "location") {
      const haveLoc = workplaceId && (!isOtherAddress || customAddress.trim().length > 0);
      return Boolean(haveLoc && deliverySlotISO);
    }
    if (step === "menu") return cart.length > 0;
    if (step === "cart") return cart.length > 0;
    return true;
  })();

  if (status === "success") {
    return <SuccessScreen />;
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-card/40 backdrop-blur sticky top-0 z-30">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between max-w-5xl">
          <Link to="/" className="flex items-center gap-2 group">
            <div className="h-8 w-8 rounded-md bg-primary/15 text-primary flex items-center justify-center">
              <ShoppingCart className="h-4 w-4" />
            </div>
            <div>
              <div className="font-display font-semibold leading-tight">
                {settings.brandName || "Cafe Delivery"}
              </div>
              <div className="text-xs text-muted-foreground font-mono">/delivery</div>
            </div>
          </Link>
          {lockedGroup && (
            <Badge variant="warning" className="gap-1">
              <Users className="h-3 w-3" /> Group order: {lockedGroup.label}
            </Badge>
          )}
        </div>
      </header>

      <div className="container mx-auto px-4 py-6 max-w-5xl">
        {status === "cancel" && (
          <div className="mb-4 rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-amber-300 text-sm">
            Payment was cancelled. Your cart was not charged.
          </div>
        )}

        <StepBar steps={STEPS} active={stepIndex} />

        <div className="mt-6">
          {step === "lead" && (
            <LeadStep
              lead={lead}
              onChange={setLead}
              orderType={orderType}
              onOrderTypeChange={setOrderType}
              locked={Boolean(lockedGroup)}
            />
          )}
          {step === "location" && (
            <LocationStep
              workplaces={workplaces}
              settings={settings}
              orders={orders}
              workplaceId={workplaceId}
              onWorkplaceChange={setWorkplaceId}
              customAddress={customAddress}
              onCustomAddressChange={setCustomAddress}
              deliverySlotISO={deliverySlotISO}
              onDeliverySlotChange={setDeliverySlotISO}
              locked={Boolean(lockedGroup)}
            />
          )}
          {step === "menu" && (
            <MenuStep
              recipes={recipes}
              categories={categories}
              filter={categoryFilter}
              onFilter={setCategoryFilter}
              cart={cart}
              onCustomize={(item) => setCustomizingItem(item)}
            />
          )}
          {step === "cart" && (
            <CartStep
              cart={cart}
              onQty={updateQty}
              onRemove={removeLine}
              deliveryFeeCents={deliveryFeeCents}
              workplaceName={
                isOtherAddress ? `Custom: ${customAddress}` : selectedWorkplace?.name || ""
              }
              deliverySlotISO={deliverySlotISO}
            />
          )}
          {step === "review" && (
            <ReviewStep
              lead={lead}
              cart={cart}
              workplaceName={
                isOtherAddress ? `Custom: ${customAddress}` : selectedWorkplace?.name || ""
              }
              deliverySlotISO={deliverySlotISO}
              subtotalCents={subtotalCents}
              deliveryFeeCents={deliveryFeeCents}
              totalCents={totalCents}
              orderType={orderType}
              onPlace={handlePlaceOrder}
              submitting={submitting}
              error={submitError}
            />
          )}
        </div>

        <div className="mt-8 flex items-center justify-between">
          <Button
            variant="ghost"
            onClick={prev}
            disabled={step === "lead"}
            className="gap-2"
          >
            <ArrowLeft className="h-4 w-4" /> Back
          </Button>
          {step !== "review" && (
            <Button
              onClick={step === "lead" ? handleLeadNext : next}
              disabled={!canNext}
              className="gap-2"
            >
              {step === "cart" ? "Review" : "Next"}
              <ArrowRight className="h-4 w-4" />
            </Button>
          )}
        </div>

        {cart.length > 0 && step !== "cart" && step !== "review" && (
          <div className="fixed bottom-4 right-4 z-40">
            <Card className="shadow-lg">
              <CardContent className="p-3 flex items-center gap-3">
                <ShoppingCart className="h-4 w-4 text-primary" />
                <div className="text-sm">
                  <span className="font-medium">{cart.reduce((s, l) => s + l.quantity, 0)}</span>{" "}
                  items · {formatCurrency(subtotalCents)}
                </div>
                <Button size="sm" onClick={() => setStep("cart")}>
                  View
                </Button>
              </CardContent>
            </Card>
          </div>
        )}
      </div>

      {customizingItem && (
        <ItemCustomizer
          item={customizingItem}
          onClose={() => setCustomizingItem(null)}
          onAdd={handleAddToCart}
        />
      )}
    </div>
  );
}

function StepBar({ steps, active }: { steps: { id: Step; title: string }[]; active: number }) {
  return (
    <div className="flex items-center gap-2 overflow-x-auto pb-1">
      {steps.map((s, i) => (
        <div key={s.id} className="flex items-center gap-2 shrink-0">
          <div
            className={cn(
              "flex items-center gap-2 px-3 py-1.5 rounded-md text-xs font-mono uppercase tracking-wider transition-colors",
              i === active && "bg-primary text-primary-foreground",
              i < active && "bg-primary/15 text-primary",
              i > active && "bg-secondary text-muted-foreground"
            )}
          >
            <span className="h-4 w-4 rounded-full bg-background/30 flex items-center justify-center text-[10px]">
              {i < active ? <Check className="h-3 w-3" /> : i + 1}
            </span>
            {s.title}
          </div>
          {i < steps.length - 1 && <div className="h-px w-4 bg-border" />}
        </div>
      ))}
    </div>
  );
}

function LeadStep({
  lead,
  onChange,
  orderType,
  onOrderTypeChange,
  locked,
}: {
  lead: Lead;
  onChange: (l: Lead) => void;
  orderType: OrderType;
  onOrderTypeChange: (t: OrderType) => void;
  locked: boolean;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Tell us about you</CardTitle>
        <CardDescription>We use this to keep you posted on your order.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid sm:grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => onOrderTypeChange("individual")}
            disabled={locked}
            className={cn(
              "rounded-md border p-3 text-left transition-colors",
              orderType === "individual" ? "border-primary bg-primary/10" : "border-border hover:border-border/80",
              locked && "opacity-50 cursor-not-allowed"
            )}
          >
            <div className="flex items-center gap-2 font-medium">
              <User className="h-4 w-4" /> Individual order
            </div>
            <div className="text-xs text-muted-foreground mt-1">Just for you.</div>
          </button>
          <button
            type="button"
            onClick={() => onOrderTypeChange("group")}
            disabled={locked}
            className={cn(
              "rounded-md border p-3 text-left transition-colors",
              orderType === "group" ? "border-primary bg-primary/10" : "border-border hover:border-border/80",
              locked && "opacity-50 cursor-not-allowed"
            )}
          >
            <div className="flex items-center gap-2 font-medium">
              <Users className="h-4 w-4" /> Group / Host order
            </div>
            <div className="text-xs text-muted-foreground mt-1">Ordering on behalf of a team.</div>
          </button>
        </div>

        <div className="grid sm:grid-cols-2 gap-3">
          <div>
            <Label htmlFor="name">Name</Label>
            <Input
              id="name"
              className="mt-1.5"
              value={lead.name}
              onChange={(e) => onChange({ ...lead, name: e.target.value })}
              placeholder="Alex Doe"
              required
            />
          </div>
          <div>
            <Label htmlFor="phone">Phone</Label>
            <Input
              id="phone"
              type="tel"
              className="mt-1.5"
              value={lead.phone}
              onChange={(e) => onChange({ ...lead, phone: e.target.value })}
              placeholder="(555) 123-4567"
              required
            />
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              className="mt-1.5"
              value={lead.email}
              onChange={(e) => onChange({ ...lead, email: e.target.value })}
              placeholder="alex@company.com"
              required
            />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function LocationStep({
  workplaces,
  settings,
  orders,
  workplaceId,
  onWorkplaceChange,
  customAddress,
  onCustomAddressChange,
  deliverySlotISO,
  onDeliverySlotChange,
  locked,
}: {
  workplaces: Record<string, Workplace>;
  settings: Settings;
  orders: Record<string, Order>;
  workplaceId: string;
  onWorkplaceChange: (id: string) => void;
  customAddress: string;
  onCustomAddressChange: (v: string) => void;
  deliverySlotISO: string;
  onDeliverySlotChange: (v: string) => void;
  locked: boolean;
}) {
  const [selectedDate, setSelectedDate] = useState<string>(() => isoDate(new Date()));

  const isOther = workplaceId === "__other";
  const activeWorkplaces = Object.values(workplaces).filter((w) => w.active !== false);
  const slots = useMemo(
    () => buildSlots(selectedDate, settings, orders),
    [selectedDate, settings, orders]
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle>Where & when</CardTitle>
        <CardDescription>Pick your delivery location and time slot.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <div>
          <Label>Workplace</Label>
          <div className="mt-2 grid sm:grid-cols-2 gap-2">
            {activeWorkplaces.map((w) => (
              <button
                key={w.id}
                type="button"
                disabled={locked && w.id !== workplaceId}
                onClick={() => onWorkplaceChange(w.id)}
                className={cn(
                  "rounded-md border p-3 text-left transition-colors",
                  workplaceId === w.id
                    ? "border-primary bg-primary/10"
                    : "border-border hover:border-border/80",
                  locked && w.id !== workplaceId && "opacity-50 cursor-not-allowed"
                )}
              >
                <div className="font-medium">{w.name}</div>
                <div className="text-xs text-muted-foreground mt-0.5">{w.address}</div>
                <div className="text-xs font-mono mt-1 text-primary">
                  {w.deliveryFeeCents > 0 ? `+${formatCurrency(w.deliveryFeeCents)} delivery` : "Free delivery"}
                </div>
              </button>
            ))}
            {settings.allowOtherAddress && !locked && (
              <button
                type="button"
                onClick={() => onWorkplaceChange("__other")}
                className={cn(
                  "rounded-md border p-3 text-left transition-colors",
                  isOther ? "border-primary bg-primary/10" : "border-border hover:border-border/80"
                )}
              >
                <div className="font-medium">Other address</div>
                <div className="text-xs text-muted-foreground mt-0.5">Custom delivery location</div>
                <div className="text-xs font-mono mt-1 text-primary">
                  +{formatCurrency(settings.otherAddressFeeCents || 0)} delivery
                </div>
              </button>
            )}
          </div>
          {isOther && (
            <div className="mt-3">
              <Label htmlFor="custom-addr">Delivery address</Label>
              <Textarea
                id="custom-addr"
                className="mt-1.5"
                value={customAddress}
                onChange={(e) => onCustomAddressChange(e.target.value)}
                placeholder="123 Main St, Suite 400, San Francisco CA"
              />
            </div>
          )}
        </div>

        <div>
          <Label>Date</Label>
          <Input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            min={isoDate(new Date())}
            className="mt-1.5 max-w-xs"
            disabled={locked}
          />
        </div>

        <div>
          <Label>Time slot</Label>
          <div className="mt-2 grid grid-cols-2 sm:grid-cols-4 gap-2">
            {slots.map((s) => {
              const selected = deliverySlotISO === s.iso;
              return (
                <button
                  key={s.iso}
                  type="button"
                  onClick={() => onDeliverySlotChange(s.iso)}
                  disabled={s.full || (locked && !selected)}
                  className={cn(
                    "rounded-md border px-3 py-2 text-sm transition-colors flex flex-col items-center",
                    selected
                      ? "border-primary bg-primary/10 text-foreground"
                      : "border-border hover:border-border/80 text-foreground",
                    (s.full || (locked && !selected)) && "opacity-40 cursor-not-allowed line-through"
                  )}
                >
                  <span className="font-mono">{formatTime(s.iso)}</span>
                  <span className="text-[10px] text-muted-foreground mt-0.5">
                    {s.full ? "Full" : `${s.remaining} left`}
                  </span>
                </button>
              );
            })}
            {slots.length === 0 && (
              <div className="col-span-full text-sm text-muted-foreground">
                No slots available for this date.
              </div>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function buildSlots(
  isoDay: string,
  settings: Settings,
  orders: Record<string, Order>
): { iso: string; full: boolean; remaining: number }[] {
  const oh = settings.operatingHours;
  if (!oh) return [];
  const result: { iso: string; full: boolean; remaining: number }[] = [];
  const cap = settings.maxOrdersPerSlot || 999;
  const now = new Date();

  const ordersBySlot: Record<string, number> = {};
  for (const o of Object.values(orders)) {
    if (!o.deliverySlotISO) continue;
    if (o.status === "cancelled") continue;
    ordersBySlot[o.deliverySlotISO] = (ordersBySlot[o.deliverySlotISO] || 0) + 1;
  }

  for (let m = oh.startMinutes; m < oh.endMinutes; m += oh.slotMinutes) {
    const h = Math.floor(m / 60);
    const min = m % 60;
    const d = new Date(`${isoDay}T00:00:00`);
    d.setHours(h, min, 0, 0);
    if (d.getTime() < now.getTime()) continue;
    const iso = d.toISOString();
    const count = ordersBySlot[iso] || 0;
    const remaining = Math.max(0, cap - count);
    result.push({ iso, full: remaining <= 0, remaining });
  }
  return result;
}

function MenuStep({
  recipes,
  categories,
  filter,
  onFilter,
  cart,
  onCustomize,
}: {
  recipes: Record<string, MenuItem>;
  categories: Record<string, Category>;
  filter: string;
  onFilter: (v: string) => void;
  cart: CartLine[];
  onCustomize: (item: MenuItem) => void;
}) {
  const cats = Object.values(categories).sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
  const items = Object.values(recipes)
    .filter((r) => r.visible !== false)
    .filter((r) => (filter === "all" ? true : r.categoryId === filter));

  return (
    <div className="space-y-4">
      <div className="flex gap-2 overflow-x-auto pb-1">
        <button
          onClick={() => onFilter("all")}
          className={cn(
            "px-3 py-1.5 rounded-md text-xs font-mono uppercase tracking-wider transition-colors shrink-0",
            filter === "all" ? "bg-primary text-primary-foreground" : "bg-secondary hover:bg-secondary/70"
          )}
        >
          All
        </button>
        {cats.map((c) => (
          <button
            key={c.id}
            onClick={() => onFilter(c.id)}
            className={cn(
              "px-3 py-1.5 rounded-md text-xs font-mono uppercase tracking-wider transition-colors shrink-0",
              filter === c.id ? "bg-primary text-primary-foreground" : "bg-secondary hover:bg-secondary/70"
            )}
          >
            {c.name}
          </button>
        ))}
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {items.map((it) => {
          const inCart = cart.filter((l) => l.itemId === it.id).reduce((s, l) => s + l.quantity, 0);
          return (
            <Card key={it.id} className="flex flex-col hover:border-primary/40 transition-colors">
              {it.showImage !== false && it.imageUrl && (
                <div className="aspect-[16/9] rounded-t-lg overflow-hidden bg-secondary">
                  <img src={it.imageUrl} alt={it.name} className="w-full h-full object-cover" />
                </div>
              )}
              <CardContent className="p-4 flex-1 flex flex-col">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-display font-semibold">{it.name}</h3>
                    {it.description && (
                      <p className="text-xs text-muted-foreground mt-1">{it.description}</p>
                    )}
                  </div>
                  {inCart > 0 && <Badge>{inCart}×</Badge>}
                </div>
                <div className="mt-3 flex items-center justify-between">
                  <div className="text-sm font-mono text-primary">
                    {it.sizes && it.sizes.length
                      ? `from ${formatCurrency(Math.min(...it.sizes.map((s) => s.priceCents)))}`
                      : formatCurrency(it.basePriceCents)}
                  </div>
                  <Button size="sm" onClick={() => onCustomize(it)}>
                    Add
                  </Button>
                </div>
              </CardContent>
            </Card>
          );
        })}
        {items.length === 0 && (
          <div className="col-span-full text-center text-muted-foreground py-12 text-sm">
            No items in this category.
          </div>
        )}
      </div>
    </div>
  );
}

function CartStep({
  cart,
  onQty,
  onRemove,
  deliveryFeeCents,
  workplaceName,
  deliverySlotISO,
}: {
  cart: CartLine[];
  onQty: (id: string, qty: number) => void;
  onRemove: (id: string) => void;
  deliveryFeeCents: number;
  workplaceName: string;
  deliverySlotISO: string;
}) {
  const subtotal = cart.reduce((s, l) => s + l.unitPriceCents * l.quantity, 0);
  return (
    <Card>
      <CardHeader>
        <CardTitle>Your cart</CardTitle>
        <CardDescription>
          {workplaceName} · {deliverySlotISO ? formatTime(deliverySlotISO) : ""}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {cart.length === 0 && (
          <div className="text-sm text-muted-foreground py-8 text-center">Your cart is empty.</div>
        )}
        {cart.map((line) => (
          <div
            key={line.lineId}
            className="flex items-start gap-3 p-3 rounded-md border border-border bg-secondary/30"
          >
            <div className="flex-1 min-w-0">
              <div className="font-medium">{line.name}</div>
              {line.sizeLabel && (
                <div className="text-xs text-muted-foreground mt-0.5">{line.sizeLabel}</div>
              )}
              {line.addOns.length > 0 && (
                <div className="text-xs text-muted-foreground mt-0.5">
                  + {line.addOns.map((a) => a.name).join(", ")}
                </div>
              )}
              {line.notes && (
                <div className="text-xs italic text-muted-foreground mt-0.5">{line.notes}</div>
              )}
            </div>
            <div className="flex items-center gap-1">
              <Button size="sm" variant="outline" onClick={() => onQty(line.lineId, line.quantity - 1)}>
                −
              </Button>
              <span className="w-6 text-center text-sm">{line.quantity}</span>
              <Button size="sm" variant="outline" onClick={() => onQty(line.lineId, line.quantity + 1)}>
                +
              </Button>
            </div>
            <div className="text-right shrink-0">
              <div className="font-mono text-sm">
                {formatCurrency(line.unitPriceCents * line.quantity)}
              </div>
              <button
                onClick={() => onRemove(line.lineId)}
                className="text-xs text-destructive hover:underline mt-1"
              >
                Remove
              </button>
            </div>
          </div>
        ))}

        {cart.length > 0 && (
          <div className="pt-3 border-t border-border space-y-1.5 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Subtotal</span>
              <span className="font-mono">{formatCurrency(subtotal)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Delivery</span>
              <span className="font-mono">{formatCurrency(deliveryFeeCents)}</span>
            </div>
            <div className="flex justify-between text-base font-semibold pt-1">
              <span>Total</span>
              <span className="font-mono text-primary">
                {formatCurrency(subtotal + deliveryFeeCents)}
              </span>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function ReviewStep({
  lead,
  cart,
  workplaceName,
  deliverySlotISO,
  subtotalCents,
  deliveryFeeCents,
  totalCents,
  orderType,
  onPlace,
  submitting,
  error,
}: {
  lead: Lead;
  cart: CartLine[];
  workplaceName: string;
  deliverySlotISO: string;
  subtotalCents: number;
  deliveryFeeCents: number;
  totalCents: number;
  orderType: OrderType;
  onPlace: () => void;
  submitting: boolean;
  error: string | null;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Review & pay</CardTitle>
        <CardDescription>You'll be redirected to Stripe to complete payment.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid sm:grid-cols-2 gap-4 text-sm">
          <div>
            <div className="text-xs uppercase text-muted-foreground font-mono">Customer</div>
            <div className="mt-1">{lead.name}</div>
            <div className="text-muted-foreground">{lead.email}</div>
            <div className="text-muted-foreground">{lead.phone}</div>
            <Badge variant="outline" className="mt-2">
              {orderType === "group" ? "Group order" : "Individual"}
            </Badge>
          </div>
          <div>
            <div className="text-xs uppercase text-muted-foreground font-mono">Delivery</div>
            <div className="mt-1">{workplaceName}</div>
            <div className="text-muted-foreground">
              {deliverySlotISO ? formatTime(deliverySlotISO) : ""}
            </div>
          </div>
        </div>

        <div className="border-t border-border pt-3 space-y-2">
          {cart.map((l) => (
            <div key={l.lineId} className="flex justify-between text-sm">
              <span>
                {l.quantity}× {l.name}
                {l.sizeLabel ? ` (${l.sizeLabel})` : ""}
              </span>
              <span className="font-mono">{formatCurrency(l.unitPriceCents * l.quantity)}</span>
            </div>
          ))}
          <div className="border-t border-border pt-2 space-y-1">
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Subtotal</span>
              <span className="font-mono">{formatCurrency(subtotalCents)}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Delivery</span>
              <span className="font-mono">{formatCurrency(deliveryFeeCents)}</span>
            </div>
            <div className="flex justify-between text-base font-semibold">
              <span>Total</span>
              <span className="font-mono text-primary">{formatCurrency(totalCents)}</span>
            </div>
          </div>
        </div>

        {error && (
          <div className="rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-amber-300 text-xs">
            {error}
          </div>
        )}

        <Button onClick={onPlace} disabled={submitting} className="w-full" size="lg">
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" /> Redirecting to Stripe...
            </>
          ) : (
            <>Place order · {formatCurrency(totalCents)}</>
          )}
        </Button>
      </CardContent>
    </Card>
  );
}

function SuccessScreen() {
  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <Card className="max-w-md w-full text-center">
        <CardContent className="p-8">
          <div className="h-12 w-12 mx-auto rounded-full bg-primary/15 text-primary flex items-center justify-center mb-4">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <h1 className="font-display text-2xl font-semibold">Order confirmed</h1>
          <p className="text-muted-foreground mt-2 text-sm">
            Thanks! Your payment has been received. You'll get an email confirmation shortly and we'll
            be in touch when your order is on its way.
          </p>
          <div className="mt-6 flex gap-2 justify-center">
            <Button asChild variant="outline">
              <Link to="/">Home</Link>
            </Button>
            <Button asChild>
              <Link to="/delivery">
                <ChefHat className="h-4 w-4" />
                Order again
              </Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
