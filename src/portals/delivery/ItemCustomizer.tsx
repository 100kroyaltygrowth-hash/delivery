import { useMemo, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { formatCurrency, uid } from "@/lib/utils";
import type { CartLine, MenuItem } from "@/lib/types";

export function ItemCustomizer({
  item,
  onClose,
  onAdd,
}: {
  item: MenuItem;
  onClose: () => void;
  onAdd: (line: CartLine) => void;
}) {
  const sizes = item.sizes || [];
  const [sizeId, setSizeId] = useState<string | null>(sizes[0]?.id || null);
  const [addOnIds, setAddOnIds] = useState<Record<string, boolean>>({});
  const [quantity, setQuantity] = useState(1);
  const [notes, setNotes] = useState("");

  const selectedSize = sizes.find((s) => s.id === sizeId) || null;
  const selectedAddOns = (item.addOns || []).filter((a) => addOnIds[a.id]);
  const unitPriceCents = useMemo(() => {
    const base = selectedSize ? selectedSize.priceCents : item.basePriceCents;
    return base + selectedAddOns.reduce((s, a) => s + a.priceCents, 0);
  }, [selectedSize, selectedAddOns, item]);

  function add() {
    const line: CartLine = {
      lineId: uid("ln_"),
      itemId: item.id,
      name: item.name,
      sizeLabel: selectedSize?.label,
      addOns: selectedAddOns.map((a) => ({ id: a.id, name: a.name, priceCents: a.priceCents })),
      unitPriceCents,
      quantity,
      notes: notes.trim() || undefined,
    };
    onAdd(line);
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{item.name}</DialogTitle>
          {item.description && <DialogDescription>{item.description}</DialogDescription>}
        </DialogHeader>

        <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-1">
          {sizes.length > 0 && (
            <div>
              <Label>Size</Label>
              <div className="mt-2 grid grid-cols-2 gap-2">
                {sizes.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSizeId(s.id)}
                    className={`rounded-md border p-2.5 text-left text-sm transition-colors ${
                      sizeId === s.id
                        ? "border-primary bg-primary/10"
                        : "border-border hover:border-border/80"
                    }`}
                  >
                    <div className="font-medium">{s.label}</div>
                    <div className="text-xs font-mono text-primary mt-0.5">
                      {formatCurrency(s.priceCents)}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {item.addOns && item.addOns.length > 0 && (
            <div>
              <Label>Add-ons</Label>
              <div className="mt-2 space-y-1.5">
                {item.addOns.map((a) => (
                  <label
                    key={a.id}
                    className="flex items-center gap-3 p-2.5 rounded-md border border-border hover:border-border/80 cursor-pointer transition-colors"
                  >
                    <Checkbox
                      checked={!!addOnIds[a.id]}
                      onCheckedChange={(v) =>
                        setAddOnIds((s) => ({ ...s, [a.id]: v }))
                      }
                    />
                    <div className="flex-1 text-sm">{a.name}</div>
                    <div className="text-xs font-mono text-primary">
                      +{formatCurrency(a.priceCents)}
                    </div>
                  </label>
                ))}
              </div>
            </div>
          )}

          <div>
            <Label htmlFor="notes">Special instructions (optional)</Label>
            <Textarea
              id="notes"
              className="mt-1.5"
              placeholder="e.g. extra hot, no whipped cream"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          <div>
            <Label>Quantity</Label>
            <div className="mt-1.5 flex items-center gap-2">
              <Button size="sm" variant="outline" onClick={() => setQuantity((q) => Math.max(1, q - 1))}>
                −
              </Button>
              <span className="w-8 text-center">{quantity}</span>
              <Button size="sm" variant="outline" onClick={() => setQuantity((q) => q + 1)}>
                +
              </Button>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-border pt-3">
          <div className="text-sm">
            <span className="text-muted-foreground">Total</span>
            <span className="ml-2 font-mono text-primary font-semibold">
              {formatCurrency(unitPriceCents * quantity)}
            </span>
          </div>
          <Button onClick={add}>Add to cart</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
