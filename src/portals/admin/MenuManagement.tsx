import { useState } from "react";
import { Plus, Pencil, Trash2, Image as ImageIcon, Eye, EyeOff } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { formatCurrency, uid } from "@/lib/utils";
import { useRtdb } from "@/hooks/useRtdb";
import { writeNode, deleteNode, firebaseReady } from "@/lib/firebase";
import type { AddOn, Category, MenuItem, SizeTier } from "@/lib/types";
import { SEED_CATEGORIES, SEED_RECIPES } from "@/lib/seedData";

export function MenuManagement() {
  const { data: recipesData } = useRtdb<Record<string, MenuItem>>("/recipes");
  const { data: catsData } = useRtdb<Record<string, Category>>("/categories");
  const recipes = recipesData || (firebaseReady ? {} : SEED_RECIPES);
  const categories = catsData || (firebaseReady ? {} : SEED_CATEGORIES);

  const [editing, setEditing] = useState<MenuItem | null>(null);
  const [editingCat, setEditingCat] = useState<Category | null>(null);

  function saveCategory(cat: Category) {
    void writeNode(`/categories/${cat.id}`, cat);
    setEditingCat(null);
  }
  function deleteCategory(id: string) {
    if (!confirm("Delete this category?")) return;
    void deleteNode(`/categories/${id}`);
  }
  function saveItem(item: MenuItem) {
    void writeNode(`/recipes/${item.id}`, item);
    setEditing(null);
  }
  function deleteItem(id: string) {
    if (!confirm("Delete this item?")) return;
    void deleteNode(`/recipes/${id}`);
  }
  function toggleVisible(item: MenuItem) {
    void writeNode(`/recipes/${item.id}`, { ...item, visible: item.visible === false ? true : false });
  }
  function toggleImage(item: MenuItem) {
    void writeNode(`/recipes/${item.id}`, { ...item, showImage: item.showImage === false ? true : false });
  }

  const cats = Object.values(categories).sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
  const items = Object.values(recipes);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold">Menu</h1>
          <p className="text-sm text-muted-foreground">Manage categories, items, and pricing tiers.</p>
        </div>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>Categories</CardTitle>
            <CardDescription>Group menu items into customer-facing sections.</CardDescription>
          </div>
          <Button
            size="sm"
            onClick={() =>
              setEditingCat({ id: uid("cat_"), name: "", sortOrder: cats.length + 1 })
            }
          >
            <Plus className="h-4 w-4" /> Add category
          </Button>
        </CardHeader>
        <CardContent className="p-0">
          {cats.length === 0 ? (
            <div className="p-6 text-center text-sm text-muted-foreground">No categories yet.</div>
          ) : (
            <div className="divide-y divide-border">
              {cats.map((c) => (
                <div key={c.id} className="px-4 py-3 flex items-center justify-between">
                  <div>
                    <div className="font-medium">{c.name}</div>
                    <div className="text-xs text-muted-foreground font-mono">
                      sort: {c.sortOrder || 0}
                    </div>
                  </div>
                  <div className="flex gap-1">
                    <Button size="sm" variant="ghost" onClick={() => setEditingCat(c)}>
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => deleteCategory(c.id)}>
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>Items</CardTitle>
            <CardDescription>{items.length} total · visibility, images, sizes, add-ons.</CardDescription>
          </div>
          <Button
            size="sm"
            disabled={cats.length === 0}
            onClick={() =>
              setEditing({
                id: uid("m_"),
                name: "",
                categoryId: cats[0]?.id || "",
                basePriceCents: 500,
                visible: true,
                showImage: true,
                sizes: [],
                addOns: [],
                ingredients: [],
              })
            }
          >
            <Plus className="h-4 w-4" /> Add item
          </Button>
        </CardHeader>
        <CardContent className="p-0">
          {items.length === 0 ? (
            <div className="p-6 text-center text-sm text-muted-foreground">No items yet.</div>
          ) : (
            <div className="divide-y divide-border">
              {items.map((it) => {
                const cat = categories[it.categoryId];
                const minPrice = it.sizes && it.sizes.length
                  ? Math.min(...it.sizes.map((s) => s.priceCents))
                  : it.basePriceCents;
                return (
                  <div key={it.id} className="px-4 py-3 flex items-center gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-medium truncate">{it.name || "Untitled"}</span>
                        {it.visible === false && <Badge variant="secondary">Hidden</Badge>}
                      </div>
                      <div className="text-xs text-muted-foreground truncate">
                        {cat?.name || "Uncategorized"} ·{" "}
                        {it.sizes && it.sizes.length
                          ? `from ${formatCurrency(minPrice)}`
                          : formatCurrency(it.basePriceCents)}
                        {it.addOns && it.addOns.length ? ` · ${it.addOns.length} add-ons` : ""}
                      </div>
                    </div>
                    <div className="flex gap-1">
                      <Button size="sm" variant="ghost" onClick={() => toggleImage(it)} title="Toggle image">
                        {it.showImage === false ? (
                          <ImageIcon className="h-4 w-4 text-muted-foreground" />
                        ) : (
                          <ImageIcon className="h-4 w-4 text-primary" />
                        )}
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => toggleVisible(it)} title="Toggle visibility">
                        {it.visible === false ? (
                          <EyeOff className="h-4 w-4 text-muted-foreground" />
                        ) : (
                          <Eye className="h-4 w-4 text-primary" />
                        )}
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setEditing(it)}>
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => deleteItem(it.id)}>
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {editing && (
        <ItemEditor
          item={editing}
          categories={cats}
          onClose={() => setEditing(null)}
          onSave={saveItem}
        />
      )}
      {editingCat && (
        <CategoryEditor cat={editingCat} onClose={() => setEditingCat(null)} onSave={saveCategory} />
      )}
    </div>
  );
}

function CategoryEditor({
  cat,
  onClose,
  onSave,
}: {
  cat: Category;
  onClose: () => void;
  onSave: (c: Category) => void;
}) {
  const [c, setC] = useState(cat);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Category</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <Label>Name</Label>
            <Input className="mt-1.5" value={c.name} onChange={(e) => setC({ ...c, name: e.target.value })} />
          </div>
          <div>
            <Label>Sort order</Label>
            <Input
              type="number"
              className="mt-1.5"
              value={c.sortOrder || 0}
              onChange={(e) => setC({ ...c, sortOrder: Number(e.target.value) })}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button onClick={() => onSave(c)} disabled={!c.name.trim()}>
              Save
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function ItemEditor({
  item,
  categories,
  onClose,
  onSave,
}: {
  item: MenuItem;
  categories: Category[];
  onClose: () => void;
  onSave: (i: MenuItem) => void;
}) {
  const [it, setIt] = useState<MenuItem>(item);

  function addSize() {
    setIt({
      ...it,
      sizes: [...(it.sizes || []), { id: uid("s_"), label: "", priceCents: it.basePriceCents }],
    });
  }
  function updateSize(i: number, patch: Partial<SizeTier>) {
    const sizes = [...(it.sizes || [])];
    sizes[i] = { ...sizes[i], ...patch };
    setIt({ ...it, sizes });
  }
  function removeSize(i: number) {
    const sizes = [...(it.sizes || [])];
    sizes.splice(i, 1);
    setIt({ ...it, sizes });
  }
  function addAddon() {
    setIt({
      ...it,
      addOns: [...(it.addOns || []), { id: uid("a_"), name: "", priceCents: 100 }],
    });
  }
  function updateAddon(i: number, patch: Partial<AddOn>) {
    const a = [...(it.addOns || [])];
    a[i] = { ...a[i], ...patch };
    setIt({ ...it, addOns: a });
  }
  function removeAddon(i: number) {
    const a = [...(it.addOns || [])];
    a.splice(i, 1);
    setIt({ ...it, addOns: a });
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>{item.name ? `Edit: ${item.name}` : "New item"}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 max-h-[70vh] overflow-y-auto pr-1">
          <div className="grid sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <Label>Name</Label>
              <Input className="mt-1.5" value={it.name} onChange={(e) => setIt({ ...it, name: e.target.value })} />
            </div>
            <div className="sm:col-span-2">
              <Label>Description</Label>
              <Textarea
                className="mt-1.5"
                value={it.description || ""}
                onChange={(e) => setIt({ ...it, description: e.target.value })}
              />
            </div>
            <div>
              <Label>Category</Label>
              <Select
                className="mt-1.5"
                value={it.categoryId}
                onChange={(e) => setIt({ ...it, categoryId: e.target.value })}
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label>Base price ($)</Label>
              <Input
                type="number"
                step="0.01"
                className="mt-1.5"
                value={(it.basePriceCents / 100).toFixed(2)}
                onChange={(e) => setIt({ ...it, basePriceCents: Math.round(Number(e.target.value) * 100) })}
              />
            </div>
            <div className="sm:col-span-2">
              <Label>Image URL</Label>
              <Input
                className="mt-1.5"
                value={it.imageUrl || ""}
                placeholder="https://..."
                onChange={(e) => setIt({ ...it, imageUrl: e.target.value })}
              />
            </div>
            <div className="sm:col-span-2">
              <Label>Ingredients (one per line)</Label>
              <Textarea
                className="mt-1.5"
                value={(it.ingredients || []).join("\n")}
                onChange={(e) =>
                  setIt({
                    ...it,
                    ingredients: e.target.value
                      .split("\n")
                      .map((s) => s.trim())
                      .filter(Boolean),
                  })
                }
              />
            </div>

            <div className="flex items-center justify-between">
              <Label>Visible to customers</Label>
              <Switch
                checked={it.visible !== false}
                onCheckedChange={(v) => setIt({ ...it, visible: v })}
              />
            </div>
            <div className="flex items-center justify-between">
              <Label>Show image</Label>
              <Switch
                checked={it.showImage !== false}
                onCheckedChange={(v) => setIt({ ...it, showImage: v })}
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <Label>Size tiers</Label>
              <Button size="sm" variant="outline" onClick={addSize}>
                <Plus className="h-3.5 w-3.5" /> Add size
              </Button>
            </div>
            <div className="space-y-2">
              {(it.sizes || []).map((s, i) => (
                <div key={s.id} className="grid grid-cols-12 gap-2 items-center">
                  <Input
                    className="col-span-7"
                    placeholder="Label (e.g. Medium 12oz)"
                    value={s.label}
                    onChange={(e) => updateSize(i, { label: e.target.value })}
                  />
                  <Input
                    className="col-span-4"
                    type="number"
                    step="0.01"
                    value={(s.priceCents / 100).toFixed(2)}
                    onChange={(e) => updateSize(i, { priceCents: Math.round(Number(e.target.value) * 100) })}
                  />
                  <Button size="sm" variant="ghost" className="col-span-1" onClick={() => removeSize(i)}>
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              ))}
              {(!it.sizes || it.sizes.length === 0) && (
                <p className="text-xs text-muted-foreground">No sizes — uses base price.</p>
              )}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <Label>Add-ons</Label>
              <Button size="sm" variant="outline" onClick={addAddon}>
                <Plus className="h-3.5 w-3.5" /> Add add-on
              </Button>
            </div>
            <div className="space-y-2">
              {(it.addOns || []).map((a, i) => (
                <div key={a.id} className="grid grid-cols-12 gap-2 items-center">
                  <Input
                    className="col-span-7"
                    placeholder="Name"
                    value={a.name}
                    onChange={(e) => updateAddon(i, { name: e.target.value })}
                  />
                  <Input
                    className="col-span-4"
                    type="number"
                    step="0.01"
                    value={(a.priceCents / 100).toFixed(2)}
                    onChange={(e) => updateAddon(i, { priceCents: Math.round(Number(e.target.value) * 100) })}
                  />
                  <Button size="sm" variant="ghost" className="col-span-1" onClick={() => removeAddon(i)}>
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-2 border-t border-border pt-3">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={() => onSave(it)} disabled={!it.name.trim() || !it.categoryId}>
            Save
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
