import { useEffect, useState } from "react";
import { Plus, Pencil, Trash2 } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { formatCurrency, uid } from "@/lib/utils";
import { useRtdb } from "@/hooks/useRtdb";
import { writeNode, deleteNode, firebaseReady } from "@/lib/firebase";
import type { Settings, Workplace } from "@/lib/types";
import { SEED_SETTINGS, SEED_WORKPLACES } from "@/lib/seedData";

export function LogisticsManagement() {
  const { data: settingsData } = useRtdb<Settings>("/settings");
  const { data: workplacesData } = useRtdb<Record<string, Workplace>>("/workplaces");
  const settings: Settings = settingsData || (firebaseReady ? {} : SEED_SETTINGS);
  const workplaces = workplacesData || (firebaseReady ? {} : SEED_WORKPLACES);

  const [editing, setEditing] = useState<Workplace | null>(null);
  const [draftSettings, setDraftSettings] = useState<Settings | null>(null);
  const [savedFlash, setSavedFlash] = useState(false);

  useEffect(() => {
    if (settings) setDraftSettings(settings);
  }, [JSON.stringify(settings)]);

  function saveSettings() {
    if (!draftSettings) return;
    void writeNode("/settings", draftSettings).then(() => {
      setSavedFlash(true);
      setTimeout(() => setSavedFlash(false), 1500);
    });
  }

  function saveWorkplace(w: Workplace) {
    void writeNode(`/workplaces/${w.id}`, w);
    setEditing(null);
  }
  function deleteWorkplace(id: string) {
    if (!confirm("Delete this workplace?")) return;
    void deleteNode(`/workplaces/${id}`);
  }

  if (!draftSettings) return null;

  const oh = draftSettings.operatingHours || { startMinutes: 480, endMinutes: 840, slotMinutes: 30 };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold">Logistics</h1>
        <p className="text-sm text-muted-foreground">
          Delivery zones, operating hours, and capacity controls.
        </p>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>Workplaces (delivery zones)</CardTitle>
            <CardDescription>Approved locations customers can choose from.</CardDescription>
          </div>
          <Button
            size="sm"
            onClick={() =>
              setEditing({
                id: uid("wp_"),
                name: "",
                address: "",
                deliveryFeeCents: 0,
                active: true,
              })
            }
          >
            <Plus className="h-4 w-4" /> Add zone
          </Button>
        </CardHeader>
        <CardContent className="p-0">
          {Object.keys(workplaces).length === 0 ? (
            <div className="p-6 text-center text-sm text-muted-foreground">No zones yet.</div>
          ) : (
            <div className="divide-y divide-border">
              {Object.values(workplaces).map((w) => (
                <div key={w.id} className="px-4 py-3 flex items-center gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="font-medium">{w.name}</div>
                    <div className="text-xs text-muted-foreground">{w.address}</div>
                    <div className="text-xs font-mono mt-1 text-primary">
                      {w.deliveryFeeCents > 0 ? `+${formatCurrency(w.deliveryFeeCents)}` : "Free"}
                    </div>
                  </div>
                  <Switch
                    checked={w.active !== false}
                    onCheckedChange={(v) => void writeNode(`/workplaces/${w.id}`, { ...w, active: v })}
                  />
                  <Button size="sm" variant="ghost" onClick={() => setEditing(w)}>
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => deleteWorkplace(w.id)}>
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Operations</CardTitle>
          <CardDescription>Operating hours, slot capacity, and "Other address" delivery.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <Label>Brand name</Label>
              <Input
                className="mt-1.5"
                value={draftSettings.brandName || ""}
                onChange={(e) => setDraftSettings({ ...draftSettings, brandName: e.target.value })}
              />
            </div>
            <div>
              <Label>Max orders per time slot</Label>
              <Input
                type="number"
                className="mt-1.5"
                value={draftSettings.maxOrdersPerSlot ?? 10}
                onChange={(e) =>
                  setDraftSettings({
                    ...draftSettings,
                    maxOrdersPerSlot: Math.max(1, Number(e.target.value)),
                  })
                }
              />
            </div>
            <div>
              <Label>Operating window start</Label>
              <Input
                type="time"
                className="mt-1.5"
                value={minutesToHHMM(oh.startMinutes)}
                onChange={(e) =>
                  setDraftSettings({
                    ...draftSettings,
                    operatingHours: { ...oh, startMinutes: hhmmToMinutes(e.target.value) },
                  })
                }
              />
            </div>
            <div>
              <Label>Operating window end</Label>
              <Input
                type="time"
                className="mt-1.5"
                value={minutesToHHMM(oh.endMinutes)}
                onChange={(e) =>
                  setDraftSettings({
                    ...draftSettings,
                    operatingHours: { ...oh, endMinutes: hhmmToMinutes(e.target.value) },
                  })
                }
              />
            </div>
            <div>
              <Label>Slot length (minutes)</Label>
              <Input
                type="number"
                className="mt-1.5"
                value={oh.slotMinutes}
                onChange={(e) =>
                  setDraftSettings({
                    ...draftSettings,
                    operatingHours: { ...oh, slotMinutes: Math.max(5, Number(e.target.value)) },
                  })
                }
              />
            </div>
          </div>

          <div className="border-t border-border pt-4 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <Label className="text-foreground normal-case tracking-normal text-sm">
                  Allow "Other address" delivery
                </Label>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Customers can enter any custom address.
                </p>
              </div>
              <Switch
                checked={draftSettings.allowOtherAddress !== false}
                onCheckedChange={(v) => setDraftSettings({ ...draftSettings, allowOtherAddress: v })}
              />
            </div>
            <div>
              <Label>Other-address delivery fee ($)</Label>
              <Input
                type="number"
                step="0.01"
                className="mt-1.5 max-w-xs"
                value={((draftSettings.otherAddressFeeCents || 0) / 100).toFixed(2)}
                onChange={(e) =>
                  setDraftSettings({
                    ...draftSettings,
                    otherAddressFeeCents: Math.round(Number(e.target.value) * 100),
                  })
                }
              />
            </div>
          </div>

          <div className="flex items-center gap-3 pt-2">
            <Button onClick={saveSettings}>Save settings</Button>
            {savedFlash && <span className="text-xs text-primary">Saved.</span>}
          </div>
        </CardContent>
      </Card>

      {editing && (
        <WorkplaceEditor
          wp={editing}
          onClose={() => setEditing(null)}
          onSave={saveWorkplace}
        />
      )}
    </div>
  );
}

function WorkplaceEditor({
  wp,
  onClose,
  onSave,
}: {
  wp: Workplace;
  onClose: () => void;
  onSave: (w: Workplace) => void;
}) {
  const [w, setW] = useState<Workplace>(wp);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Workplace</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <Label>Name</Label>
            <Input className="mt-1.5" value={w.name} onChange={(e) => setW({ ...w, name: e.target.value })} />
          </div>
          <div>
            <Label>Address</Label>
            <Input
              className="mt-1.5"
              value={w.address || ""}
              onChange={(e) => setW({ ...w, address: e.target.value })}
            />
          </div>
          <div>
            <Label>Delivery fee ($)</Label>
            <Input
              type="number"
              step="0.01"
              className="mt-1.5"
              value={(w.deliveryFeeCents / 100).toFixed(2)}
              onChange={(e) => setW({ ...w, deliveryFeeCents: Math.round(Number(e.target.value) * 100) })}
            />
          </div>
          <div className="flex items-center justify-between">
            <Label className="text-foreground normal-case tracking-normal text-sm">Active</Label>
            <Switch checked={w.active !== false} onCheckedChange={(v) => setW({ ...w, active: v })} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button onClick={() => onSave(w)} disabled={!w.name.trim()}>
              Save
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function minutesToHHMM(m: number) {
  const h = Math.floor(m / 60);
  const min = m % 60;
  return `${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
}
function hhmmToMinutes(s: string) {
  const [h, m] = s.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}
