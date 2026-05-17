import { Link } from "react-router-dom";
import { ShoppingBag, LayoutDashboard, ChefHat, ArrowRight } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const portals = [
  {
    to: "/delivery",
    title: "Delivery",
    description: "Place an individual or group cafe order. Browse menus, pick a delivery slot, and check out securely.",
    icon: ShoppingBag,
  },
  {
    to: "/admin",
    title: "Admin",
    description: "Manage menu items, categories, workplaces, delivery windows, and pre-configured group order links.",
    icon: LayoutDashboard,
  },
  {
    to: "/queue",
    title: "Kitchen Queue",
    description: "Live KDS for staff. Card and list views, ingredient-level checkoff, filters, and CSV export.",
    icon: ChefHat,
  },
];

export default function Landing() {
  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto px-4 py-16 max-w-6xl">
        <header className="mb-12 text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 border border-primary/20 text-primary text-xs font-mono uppercase tracking-widest mb-6">
            Cafe Delivery System
          </div>
          <h1 className="font-display text-5xl font-bold tracking-tight mb-4">
            Multi-portal ordering platform
          </h1>
          <p className="text-muted-foreground max-w-2xl mx-auto text-balance">
            A unified system spanning customer ordering, business administration, and the kitchen line.
            Real-time sync via Firebase, secure payments via Stripe.
          </p>
        </header>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {portals.map((p) => (
            <Link key={p.to} to={p.to} className="group">
              <Card className="h-full hover:border-primary/50 transition-colors">
                <CardHeader>
                  <div className="h-10 w-10 rounded-md bg-primary/15 text-primary flex items-center justify-center mb-3">
                    <p.icon className="h-5 w-5" />
                  </div>
                  <CardTitle className="flex items-center justify-between">
                    {p.title}
                    <ArrowRight className="h-4 w-4 opacity-0 group-hover:opacity-100 group-hover:translate-x-1 transition-all" />
                  </CardTitle>
                  <CardDescription>{p.description}</CardDescription>
                </CardHeader>
                <CardContent className="pt-0">
                  <code className="text-xs text-muted-foreground font-mono">{p.to}</code>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>

        <footer className="mt-16 text-center text-xs text-muted-foreground font-mono">
          React · Vite · TypeScript · Tailwind · Firebase RTDB · Stripe · Netlify Functions
        </footer>
      </div>
    </div>
  );
}
