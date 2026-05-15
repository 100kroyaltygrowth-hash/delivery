import { useState } from "react";
import { Copy, Link2, Plus, Trash2, Check } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { useRtdb } from "@/hooks/useRtdb";
import { deleteNode, firebaseReady, writeNode } from "@/lib/firebase";
import { formatTime, uid } from "@/lib/utils";
import type { GroupLink, Workplace } from "@/lib/types";
import { SEED_WORKPLACES } from "@/lib/seedData";

export function LinkGenerator() {
  const { data: linksData } = useRtdb<Record<string, GroupLink>>("/groupLinks");
  const { data: workplacesData } = useRtdb<Record<string, Workplace>>("/workplaces");
  const workplaces = workplacesData || (firebaseReady ? {} : SEED_WORKPLACES);
  const links = linksData || {};

  const wpList = Object.values(workplaces).filter((w) => w.active !== false);
  const [label, setLabel] = useState("");
  const [workplaceId, setWorkplaceId] = useState<string>(wpList[0]?.id || "");
  const [deliveryDateTime, setDeliveryDateTime] = useState<string>("");
  const [justCopied, setJustCopied] = useState<string | null>(null);

  function buildLinkUrl(id: string) {
    return `${window.location.origin}/delivery?group=${id}`;
  }

  function create() {
    if (!label.trim() || !workplaceId || !deliveryDateTime) return;
    const id = uid("gl_");
    const link: GroupLink = {
      id,
      label: label.trim(),
      workplaceId,
      deliverySlotISO: new Date(deliveryDateTime).toISOString(),
      createdAt: Date.now(),
    };
    void writeNode(`/groupLinks/${id}`, link);
    setLabel("");
    setDeliveryDateTime("");
  }

  function copy(id: string) {
    navigator.clipboard.writeText(buildLinkUrl(id)).then(() => {
      setJustCopied(id);
      setTimeout(() => setJustCopied(null), 1500);
    });
  }

  function remove(id: string) {
    if (!confirm("Delete this group link?")) return;
    void deleteNode(`/groupLinks/${id}`);
  }

  const linksList = Object.values(links).sort((a, b) => b.createdAt - a.createdAt);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold">Group order links</h1>
        <p className="text-sm text-muted-foreground">
          Create pre-configured ordering links locked to a workplace and delivery time.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>New link</CardTitle>
          <CardDescription>
            Customers who use this link will skip location and time selection.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid sm:grid-cols-3 gap-3">
            <div className="sm:col-span-3">
              <Label>Label</Label>
              <Input
                className="mt-1.5"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="e.g. Acme HQ Friday Breakfast"
              />
            </div>
            <div>
              <Label>Workplace</Label>
              <Select
                className="mt-1.5"
                value={workplaceId}
                onChange={(e) => setWorkplaceId(e.target.value)}
              >
                {wpList.length === 0 && <option value="">No active workplaces</option>}
                {wpList.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </Select>
            </div>
            <div className="sm:col-span-2">
              <Label>Delivery date & time</Label>
              <Input
                type="datetime-local"
                className="mt-1.5"
                value={deliveryDateTime}
                onChange={(e) => setDeliveryDateTime(e.target.value)}
              />
            </div>
          </div>
          <Button
            onClick={create}
            disabled={!label.trim() || !workplaceId || !deliveryDateTime}
            className="gap-2"
          >
            <Plus className="h-4 w-4" /> Create link
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Active links</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {linksList.length === 0 ? (
            <div className="p-6 text-center text-sm text-muted-foreground">
              No group links yet.
            </div>
          ) : (
            <div className="divide-y divide-border">
              {linksList.map((l) => {
                const wp = workplaces[l.workplaceId];
                const url = buildLinkUrl(l.id);
                const past = new Date(l.deliverySlotISO).getTime() < Date.now();
                return (
                  <div key={l.id} className="p-4 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-medium flex items-center gap-2">
                          <Link2 className="h-4 w-4 text-muted-foreground" />
                          {l.label}
                          {past && <Badge variant="secondary">Past</Badge>}
                        </div>
                        <div className="text-xs text-muted-foreground mt-0.5">
                          {wp?.name || l.workplaceId} ·{" "}
                          {new Date(l.deliverySlotISO).toLocaleString(undefined, {
                            weekday: "short",
                            month: "short",
                            day: "numeric",
                          })}{" "}
                          @ {formatTime(l.deliverySlotISO)}
                        </div>
                      </div>
                      <div className="flex gap-1 shrink-0">
                        <Button size="sm" variant="outline" onClick={() => copy(l.id)} className="gap-2">
                          {justCopied === l.id ? (
                            <>
                              <Check className="h-3.5 w-3.5" /> Copied
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" /> Copy
                            </>
                          )}
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => remove(l.id)}>
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    </div>
                    <code className="block text-xs font-mono text-muted-foreground bg-secondary/40 px-2 py-1.5 rounded break-all">
                      {url}
                    </code>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
