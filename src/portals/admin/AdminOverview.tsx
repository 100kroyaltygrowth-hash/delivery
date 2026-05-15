import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useRtdb } from "@/hooks/useRtdb";
import { formatCurrency, formatTime } from "@/lib/utils";
import type { Order, MenuItem, Workplace } from "@/lib/types";
import { firebaseReady } from "@/lib/firebase";

export function AdminOverview() {
  const { data: orders } = useRtdb<Record<string, Order>>("/orders");
  const { data: recipes } = useRtdb<Record<string, MenuItem>>("/recipes");
  const { data: workplaces } = useRtdb<Record<string, Workplace>>("/workplaces");

  const ordersList = Object.entries(orders || {})
    .map(([id, o]) => ({ id, ...o }))
    .sort((a, b) => b.createdAt - a.createdAt);

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todays = ordersList.filter((o) => o.createdAt >= today.getTime());
  const pending = ordersList.filter((o) => o.status === "pending").length;
  const revenue = ordersList.reduce((s, o) => s + (o.totalCents || 0), 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold">Overview</h1>
        <p className="text-sm text-muted-foreground">Live snapshot of your operation.</p>
      </div>

      {!firebaseReady && (
        <Card className="border-amber-500/30 bg-amber-500/5">
          <CardContent className="p-4 text-sm text-amber-200">
            Firebase isn't configured. Set <code className="font-mono">VITE_FIREBASE_DATABASE_URL</code>{" "}
            and related env vars to enable live data.
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Stat label="Orders today" value={todays.length} />
        <Stat label="Pending" value={pending} />
        <Stat label="Menu items" value={Object.keys(recipes || {}).length} />
        <Stat label="Total revenue" value={formatCurrency(revenue)} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Recent orders</CardTitle>
          <CardDescription>Latest 10 orders synced from Firebase.</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {ordersList.length === 0 ? (
            <div className="p-6 text-center text-sm text-muted-foreground">
              No orders yet.
            </div>
          ) : (
            <div className="divide-y divide-border">
              {ordersList.slice(0, 10).map((o) => (
                <div key={o.id} className="p-3 flex items-center gap-3 text-sm">
                  <Badge variant={o.status === "fulfilled" ? "default" : "warning"}>{o.status}</Badge>
                  <div className="flex-1 min-w-0">
                    <div className="font-medium truncate">{o.lead.name}</div>
                    <div className="text-xs text-muted-foreground truncate">
                      {o.workplaceName} · {o.deliverySlotISO ? formatTime(o.deliverySlotISO) : ""}
                    </div>
                  </div>
                  <div className="text-right font-mono">
                    <div>{formatCurrency(o.totalCents)}</div>
                    <div className="text-xs text-muted-foreground">
                      {o.lines.reduce((s, l) => s + l.quantity, 0)} items
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Workplaces</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {Object.values(workplaces || {}).map((w) => (
            <div key={w.id} className="px-4 py-3 border-b border-border last:border-0 flex items-center justify-between text-sm">
              <div>
                <div className="font-medium">{w.name}</div>
                <div className="text-xs text-muted-foreground">{w.address}</div>
              </div>
              <div className="text-xs font-mono text-primary">
                {w.deliveryFeeCents > 0 ? `+${formatCurrency(w.deliveryFeeCents)}` : "Free"}
              </div>
            </div>
          ))}
          {Object.keys(workplaces || {}).length === 0 && (
            <div className="p-6 text-center text-sm text-muted-foreground">
              No workplaces configured.
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <Card>
      <CardContent className="p-4">
        <div className="text-xs uppercase tracking-wider text-muted-foreground font-mono">{label}</div>
        <div className="font-display text-2xl font-semibold mt-1">{value}</div>
      </CardContent>
    </Card>
  );
}
