import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ChefHat, Download, LayoutGrid, List as ListIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { useRtdb } from "@/hooks/useRtdb";
import { writeNode, firebaseReady } from "@/lib/firebase";
import { cn, formatCurrency, formatTime, isoDate } from "@/lib/utils";
import type { MenuItem, Order } from "@/lib/types";

export default function QueuePortal() {
  const { data: ordersData } = useRtdb<Record<string, Order>>("/orders");
  const { data: recipesData } = useRtdb<Record<string, MenuItem>>("/recipes");
  const orders = ordersData || {};
  const recipes = recipesData || {};

  const [view, setView] = useState<"card" | "list">("card");
  const [tab, setTab] = useState<"pending" | "fulfilled">("pending");
  const [date, setDate] = useState<string>(() => isoDate(new Date()));

  const filtered = useMemo(() => {
    const list = Object.entries(orders).map(([id, o]) => ({ id, ...o }));
    return list
      .filter((o) => {
        const day = isoDate(new Date(o.deliverySlotISO || o.createdAt));
        if (day !== date) return false;
        if (tab === "fulfilled") return o.status === "fulfilled";
        return o.status !== "fulfilled" && o.status !== "cancelled";
      })
      .sort((a, b) => (a.deliverySlotISO || "").localeCompare(b.deliverySlotISO || ""));
  }, [orders, date, tab]);

  async function toggleLine(orderId: string, lineId: string, value: boolean) {
    const order = orders[orderId];
    if (!order) return;
    const fulfilled = { ...(order.fulfilledLines || {}), [lineId]: value };
    if (!value) delete fulfilled[lineId];
    await writeNode(`/orders/${orderId}/fulfilledLines`, fulfilled);
  }

  async function setStatus(orderId: string, status: Order["status"]) {
    await writeNode(`/orders/${orderId}/status`, status);
  }

  function exportCsv() {
    const rows: string[][] = [
      [
        "Order ID",
        "Status",
        "Customer",
        "Email",
        "Phone",
        "Type",
        "Workplace",
        "Slot",
        "Item",
        "Size",
        "Add-ons",
        "Qty",
        "Unit Price",
        "Line Total",
        "Order Total",
        "Notes",
      ],
    ];
    for (const o of filtered) {
      for (const l of o.lines) {
        rows.push([
          o.id,
          o.status,
          o.lead.name,
          o.lead.email,
          o.lead.phone,
          o.type,
          o.workplaceName,
          o.deliverySlotISO,
          l.name,
          l.sizeLabel || "",
          l.addOns.map((a) => a.name).join("; "),
          String(l.quantity),
          (l.unitPriceCents / 100).toFixed(2),
          ((l.unitPriceCents * l.quantity) / 100).toFixed(2),
          (o.totalCents / 100).toFixed(2),
          l.notes || "",
        ]);
      }
    }
    const csv = rows
      .map((r) => r.map((c) => `"${(c || "").replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `kitchen-${date}-${tab}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-card/40 backdrop-blur sticky top-0 z-30">
        <div className="container mx-auto px-4 py-3 flex items-center justify-between max-w-7xl">
          <Link to="/" className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-md bg-primary/15 text-primary flex items-center justify-center">
              <ChefHat className="h-4 w-4" />
            </div>
            <div>
              <div className="font-display font-semibold leading-tight">Kitchen Queue</div>
              <div className="text-xs text-muted-foreground font-mono">/queue</div>
            </div>
          </Link>
          <Button onClick={exportCsv} variant="outline" size="sm" className="gap-2" disabled={filtered.length === 0}>
            <Download className="h-4 w-4" />
            Export CSV
          </Button>
        </div>
      </header>

      <div className="container mx-auto px-4 py-6 max-w-7xl">
        {!firebaseReady && (
          <div className="mb-4 rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-amber-300 text-sm">
            Firebase isn't configured — the queue is read-only & empty.
          </div>
        )}

        <div className="flex flex-wrap items-end gap-3 mb-5">
          <div>
            <Label>Date</Label>
            <Input
              type="date"
              className="mt-1.5 max-w-xs"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </div>
          <Tabs value={tab} onValueChange={(v) => setTab(v as typeof tab)}>
            <TabsList>
              <TabsTrigger value="pending">Pending</TabsTrigger>
              <TabsTrigger value="fulfilled">Fulfilled</TabsTrigger>
            </TabsList>
          </Tabs>
          <Tabs value={view} onValueChange={(v) => setView(v as typeof view)} className="ml-auto">
            <TabsList>
              <TabsTrigger value="card" className="gap-1.5">
                <LayoutGrid className="h-3.5 w-3.5" /> Cards
              </TabsTrigger>
              <TabsTrigger value="list" className="gap-1.5">
                <ListIcon className="h-3.5 w-3.5" /> List
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </div>

        {filtered.length === 0 ? (
          <Card>
            <CardContent className="p-12 text-center text-sm text-muted-foreground">
              No {tab} orders for {date}.
            </CardContent>
          </Card>
        ) : view === "card" ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filtered.map((o) => (
              <OrderCard
                key={o.id}
                order={o}
                recipes={recipes}
                onToggleLine={toggleLine}
                onSetStatus={setStatus}
              />
            ))}
          </div>
        ) : (
          <OrderTable
            orders={filtered}
            recipes={recipes}
            onToggleLine={toggleLine}
            onSetStatus={setStatus}
          />
        )}
      </div>
    </div>
  );
}

function OrderCard({
  order,
  recipes,
  onToggleLine,
  onSetStatus,
}: {
  order: Order & { id: string };
  recipes: Record<string, MenuItem>;
  onToggleLine: (orderId: string, lineId: string, value: boolean) => void;
  onSetStatus: (orderId: string, status: Order["status"]) => void;
}) {
  const fulfilled = order.fulfilledLines || {};
  const allLineKeys = order.lines.flatMap((l) => {
    const recipe = recipes[l.itemId];
    const ingredients = recipe?.ingredients || [l.name];
    return ingredients.map((_, idx) => `${l.lineId}__${idx}`);
  });
  const completedCount = allLineKeys.filter((k) => fulfilled[k]).length;
  const totalCount = allLineKeys.length;
  const allDone = totalCount > 0 && completedCount === totalCount;

  return (
    <Card className={cn("flex flex-col", allDone && "border-primary/50")}>
      <div className="px-4 py-3 border-b border-border flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="font-display font-semibold truncate">{order.lead.name}</div>
          <div className="text-xs text-muted-foreground truncate">
            {order.workplaceName} · {formatTime(order.deliverySlotISO)}
          </div>
        </div>
        <div className="flex flex-col items-end gap-1 shrink-0">
          <Badge variant={order.status === "fulfilled" ? "default" : "warning"}>
            {order.status}
          </Badge>
          <Badge variant="outline" className="text-[10px]">
            {order.type}
          </Badge>
        </div>
      </div>

      <CardContent className="p-0 flex-1 overflow-y-auto max-h-[420px]">
        <div className="divide-y divide-border">
          {order.lines.map((l) => {
            const recipe = recipes[l.itemId];
            const ingredients = recipe?.ingredients?.length ? recipe.ingredients : [l.name];
            return (
              <div key={l.lineId} className="p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="font-medium text-sm">
                    {l.quantity}× {l.name}
                    {l.sizeLabel && (
                      <span className="text-muted-foreground"> · {l.sizeLabel}</span>
                    )}
                  </div>
                </div>
                {l.addOns.length > 0 && (
                  <div className="text-xs text-muted-foreground">
                    + {l.addOns.map((a) => a.name).join(", ")}
                  </div>
                )}
                {l.notes && (
                  <div className="text-xs italic text-amber-300">⚠ {l.notes}</div>
                )}
                <ul className="space-y-1">
                  {ingredients.map((ing, idx) => {
                    const key = `${l.lineId}__${idx}`;
                    const done = !!fulfilled[key];
                    return (
                      <li key={key} className="flex items-center gap-2 text-sm">
                        <Checkbox
                          checked={done}
                          onCheckedChange={(v) => onToggleLine(order.id, key, v)}
                        />
                        <span className={cn("flex-1", done && "strike-through")}>{ing}</span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </div>
      </CardContent>

      <div className="px-4 py-2 border-t border-border flex items-center gap-2 text-xs">
        <span className="text-muted-foreground">
          {completedCount}/{totalCount}
        </span>
        <span className="font-mono ml-auto">{formatCurrency(order.totalCents)}</span>
        {order.status !== "fulfilled" ? (
          <Button
            size="sm"
            variant={allDone ? "default" : "outline"}
            onClick={() => onSetStatus(order.id, "fulfilled")}
          >
            Fulfill
          </Button>
        ) : (
          <Button size="sm" variant="outline" onClick={() => onSetStatus(order.id, "pending")}>
            Reopen
          </Button>
        )}
      </div>
    </Card>
  );
}

function OrderTable({
  orders,
  recipes,
  onToggleLine,
  onSetStatus,
}: {
  orders: (Order & { id: string })[];
  recipes: Record<string, MenuItem>;
  onToggleLine: (orderId: string, lineId: string, value: boolean) => void;
  onSetStatus: (orderId: string, status: Order["status"]) => void;
}) {
  return (
    <Card>
      <CardContent className="p-0 overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-secondary/40 text-xs uppercase tracking-wider text-muted-foreground">
            <tr>
              <th className="text-left px-4 py-2">Slot</th>
              <th className="text-left px-4 py-2">Customer</th>
              <th className="text-left px-4 py-2">Location</th>
              <th className="text-left px-4 py-2">Items</th>
              <th className="text-left px-4 py-2">Status</th>
              <th className="text-right px-4 py-2">Total</th>
              <th className="px-4 py-2"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {orders.map((o) => {
              const fulfilled = o.fulfilledLines || {};
              return (
                <tr key={o.id} className="align-top">
                  <td className="px-4 py-3 font-mono whitespace-nowrap">
                    {formatTime(o.deliverySlotISO)}
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium">{o.lead.name}</div>
                    <div className="text-xs text-muted-foreground">{o.lead.phone}</div>
                  </td>
                  <td className="px-4 py-3 text-xs">{o.workplaceName}</td>
                  <td className="px-4 py-3">
                    <ul className="space-y-1">
                      {o.lines.map((l) => {
                        const recipe = recipes[l.itemId];
                        const ingredients = recipe?.ingredients?.length
                          ? recipe.ingredients
                          : [l.name];
                        return (
                          <li key={l.lineId}>
                            <div className="font-medium">
                              {l.quantity}× {l.name}
                              {l.sizeLabel ? ` (${l.sizeLabel})` : ""}
                            </div>
                            <ul className="ml-3 mt-0.5">
                              {ingredients.map((ing, idx) => {
                                const key = `${l.lineId}__${idx}`;
                                const done = !!fulfilled[key];
                                return (
                                  <li key={key} className="flex items-center gap-2 text-xs">
                                    <Checkbox
                                      checked={done}
                                      onCheckedChange={(v) => onToggleLine(o.id, key, v)}
                                    />
                                    <span className={cn(done && "strike-through")}>{ing}</span>
                                  </li>
                                );
                              })}
                            </ul>
                          </li>
                        );
                      })}
                    </ul>
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant={o.status === "fulfilled" ? "default" : "warning"}>
                      {o.status}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-right font-mono">{formatCurrency(o.totalCents)}</td>
                  <td className="px-4 py-3 text-right">
                    {o.status !== "fulfilled" ? (
                      <Button size="sm" onClick={() => onSetStatus(o.id, "fulfilled")}>
                        Fulfill
                      </Button>
                    ) : (
                      <Button size="sm" variant="outline" onClick={() => onSetStatus(o.id, "pending")}>
                        Reopen
                      </Button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </CardContent>
    </Card>
  );
}
