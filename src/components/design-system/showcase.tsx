"use client";

import * as React from "react";
import Link from "next/link";
import {
  Box,
  CheckCircle2,
  Heart,
  Info,
  Package,
  Ruler,
  Search,
  ShoppingCart,
  Sparkles,
  Star,
  Truck,
} from "lucide-react";

import { Wordmark } from "@/components/layout/wordmark";
import { Badge } from "@/components/ui/badge";
import { Breadcrumb } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox, RadioCards } from "@/components/ui/checkbox";
import { Chip, FilterGroup } from "@/components/ui/chip";
import { BottomSheet, Drawer, Modal } from "@/components/ui/dialog";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Price, RatingPill } from "@/components/ui/price";
import { ProductCard, ProductRow, type ProductCardData } from "@/components/ui/product-card";
import { QuantityStepper } from "@/components/ui/quantity-stepper";
import {
  EmptyState,
  ErrorState,
  Pagination,
  Skeleton,
} from "@/components/ui/skeleton";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger, Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/toast";

const swatches = [
  { name: "Ink", token: "ink", value: "#111111", className: "bg-ink", text: "text-white" },
  { name: "Surface", token: "surface", value: "#FFFFFF", className: "bg-surface border border-line", text: "text-ink" },
  { name: "Page", token: "page", value: "#F5F5F2", className: "bg-page border border-line", text: "text-ink" },
  { name: "Gold", token: "gold", value: "#C9A227", className: "bg-gold", text: "text-ink" },
  { name: "Gold dark", token: "gold-dark", value: "#A67F0A", className: "bg-gold-dark", text: "text-white" },
  { name: "Primary yellow", token: "primary", value: "#FFC107", className: "bg-primary", text: "text-ink" },
  { name: "Primary soft", token: "primary-soft", value: "#FFF4CC", className: "bg-primary-soft", text: "text-ink" },
  { name: "Border", token: "line", value: "#E5E5E0", className: "bg-line", text: "text-ink" },
  { name: "Muted", token: "muted", value: "#6B6B66", className: "bg-muted", text: "text-white" },
  { name: "Success", token: "success", value: "#1E8E3E", className: "bg-success", text: "text-white" },
  { name: "Success text", token: "success-text", value: "#157A33", className: "bg-success-text", text: "text-white" },
  { name: "Error", token: "danger", value: "#D93025", className: "bg-danger", text: "text-white" },
];

const demoProducts: ProductCardData[] = [
  {
    id: "demo-1",
    href: "#product-card",
    name: "Relaxed linen blend shirt with a camp collar",
    brandName: "House of GM",
    imageUrl: "/placeholder-product.svg",
    secondImageUrl: "/placeholder-product-alt.svg",
    sellingPaise: 149900,
    mrpPaise: 249900,
    ratingAvg: 4.3,
    ratingCount: 221,
    offerLabel: "Deal of the day",
    tag: "Free delivery",
  },
  {
    id: "demo-2",
    href: "#product-card",
    name: "Everyday cotton tee — soft, breathable, built for repeat wear",
    brandName: "GM Essentials",
    imageUrl: "/placeholder-product-alt.svg",
    sellingPaise: 79900,
    mrpPaise: 99900,
    ratingAvg: 4.1,
    ratingCount: 84,
    tag: "Only 3 left",
  },
];

function Section({
  id,
  title,
  description,
  children,
}: {
  id: string;
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-6 border-b border-line py-8 last:border-b-0">
      <div className="mb-5">
        <h2 className="text-xl font-semibold text-ink">{title}</h2>
        {description ? <p className="mt-1 max-w-2xl text-sm text-muted">{description}</p> : null}
      </div>
      {children}
    </section>
  );
}

export function DesignSystemShowcase() {
  const { toast } = useToast();
  const [quantity, setQuantity] = React.useState(1);
  const [wishlisted, setWishlisted] = React.useState<Record<string, boolean>>({});
  const [chip, setChip] = React.useState("All");

  return (
    <div className="min-h-screen bg-page">
      <header className="on-dark bg-ink">
        <div className="container-page flex min-h-14 items-center justify-between gap-3 md:h-16">
          <Wordmark onDark />
          <Link
            href="/"
            className="inline-flex min-h-11 items-center rounded-control border border-gold/50 px-3 text-xs font-semibold text-primary hover:bg-white/5"
          >
            Back to store
          </Link>
        </div>
      </header>

      <main id="main-content" className="container-page">
        <div className="border-b border-line py-8 md:py-10">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-gold-dark">
            Foundations
          </p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-ink">GM Garments design system</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
            Token-driven components for a dense, mobile-first marketplace. This page is a development
            catalogue and is not exposed in production unless explicitly enabled.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Badge variant="gold">WCAG AA text pairs</Badge>
            <Badge variant="neutral">44px touch targets</Badge>
            <Badge variant="neutral">Motion-safe</Badge>
            <Badge variant="neutral">Lucide only</Badge>
          </div>
        </div>

        <Section
          id="colour"
          title="Colour tokens"
          description="Every colour is a semantic token. Gold is used as a flat line, icon or border and never as text on white. The success-text token exists because the supplied success green does not meet AA for normal text."
        >
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {swatches.map((swatch) => (
              <div key={swatch.token} className="overflow-hidden rounded-card border border-line bg-surface">
                <div className={`flex h-20 items-end p-3 ${swatch.className}`}>
                  <span className={`text-xs font-semibold ${swatch.text}`}>{swatch.name}</span>
                </div>
                <div className="p-3">
                  <p className="font-mono text-[11px] text-muted">--color-{swatch.token}</p>
                  <p className="mt-0.5 font-mono text-xs text-ink">{swatch.value}</p>
                </div>
              </div>
            ))}
          </div>
        </Section>

        <Section
          id="typography"
          title="Typography"
          description="Inter Variable. Scale 12 / 14 / 16 / 18 / 20 / 24 / 32. Form controls use 16px on mobile to prevent browser zoom."
        >
          <div className="space-y-3 rounded-card border border-line bg-surface p-4 md:p-6">
            {[
              ["32 / Bold", "text-3xl font-bold", "Everything you wear, carry and live in."],
              ["24 / Semibold", "text-2xl font-semibold", "Today's deals, without the noise."],
              ["20 / Semibold", "text-xl font-semibold", "Curated essentials for every day"],
              ["18 / Semibold", "text-lg font-semibold", "New arrivals in clothing"],
              ["16 / Regular", "text-base", "A calm, confident scale that keeps product names readable."],
              ["14 / Regular", "text-sm", "Product names use 14px, capped at two lines on every card."],
              ["12 / Medium", "text-xs font-medium", "Brand labels, offer labels and supporting metadata."],
            ].map(([label, className, sample]) => (
              <div key={label} className="grid gap-1 border-b border-line pb-3 last:border-0 last:pb-0 md:grid-cols-[160px_1fr] md:items-baseline">
                <span className="font-mono text-[11px] text-muted">{label}</span>
                <span className={`${className} text-ink`}>{sample}</span>
              </div>
            ))}
          </div>
        </Section>

        <Section
          id="buttons"
          title="Buttons and actions"
          description="Primary uses yellow with black text. Buy Now and other conversion actions use black. Every button has hover, focus, active, disabled and loading states."
        >
          <div className="space-y-5 rounded-card border border-line bg-surface p-4 md:p-6">
            <div className="flex flex-wrap items-center gap-3">
              <Button>Add to cart</Button>
              <Button variant="dark">Buy now</Button>
              <Button variant="outline">View details</Button>
              <Button variant="ghost">Clear filters</Button>
              <Button variant="icon" iconOnly aria-label="Wishlist">
                <Heart aria-hidden="true" className="size-4" />
              </Button>
              <Button variant="danger">Cancel order</Button>
            </div>
            <div className="flex flex-wrap items-center gap-3 border-t border-line pt-4">
              <Button loading>Processing</Button>
              <Button disabled>Unavailable</Button>
              <Button size="sm">Small action</Button>
              <Button size="lg">Large action</Button>
              <Button variant="dark">
                <ShoppingCart aria-hidden="true" className="size-4" />
                Add and go
              </Button>
            </div>
          </div>
        </Section>

        <Section
          id="forms"
          title="Form controls"
          description="Labels, hints and errors are wired with aria-describedby. Inputs are 16px on mobile and 14px on desktop."
        >
          <div className="grid gap-5 rounded-card border border-line bg-surface p-4 md:grid-cols-2 md:p-6">
            <Input label="Full name" placeholder="Your name" />
            <Input label="Email address" type="email" hint="We use this for order updates." placeholder="you@example.com" />
            <Input label="PIN code" inputMode="numeric" error="Enter a valid 6-digit PIN code." defaultValue="56" />
            <Select label="Size" defaultValue="">
              <option value="" disabled>
                Select a size
              </option>
              <option>S</option>
              <option>M</option>
              <option>L</option>
              <option>XL</option>
            </Select>
            <div className="md:col-span-2">
              <Textarea label="Delivery instructions" optional placeholder="Landmark, gate code or preferred time" />
            </div>
            <div className="space-y-1 md:col-span-2">
              <p className="mb-1 text-xs font-semibold text-ink">Checkbox</p>
              <Checkbox label="Notify me when back in stock" description="One message when this size is available." />
              <Checkbox label="Include out-of-stock items" count={14} defaultChecked />
            </div>
            <div className="md:col-span-2">
              <p className="mb-2 text-xs font-semibold text-ink">Radio cards</p>
              <RadioCards
                defaultValue="home"
                options={[
                  { value: "home", label: "Home", description: "Deliver to my saved home address" },
                  { value: "work", label: "Work", description: "Weekday delivery at the office" },
                ]}
              />
            </div>
            <div>
              <p className="mb-2 text-xs font-semibold text-ink">Quantity stepper</p>
              <QuantityStepper value={quantity} onChange={setQuantity} max={8} />
            </div>
            <div>
              <p className="mb-2 text-xs font-semibold text-ink">Disabled and loading stepper</p>
              <div className="flex flex-wrap gap-2">
                <QuantityStepper value={1} onChange={() => undefined} disabled />
                <QuantityStepper value={2} onChange={() => undefined} loading />
              </div>
            </div>
          </div>
        </Section>

        <Section
          id="commerce"
          title="Commerce atoms"
          description="Price, discount, rating and offer treatments share the same tokens used by cards, PDP and checkout."
        >
          <div className="rounded-card border border-line bg-surface p-4 md:p-6">
            <div className="flex flex-wrap items-start gap-8">
              <div>
                <p className="text-xs font-semibold text-ink">Price</p>
                <div className="mt-2 space-y-2">
                  <Price sellingPaise={149900} mrpPaise={249900} />
                  <Price sellingPaise={149900} mrpPaise={249900} size="lg" />
                  <Price sellingPaise={79900} mrpPaise={79900} showDiscount={false} />
                </div>
              </div>
              <div>
                <p className="text-xs font-semibold text-ink">Rating</p>
                <div className="mt-2 flex items-center gap-2">
                  <RatingPill rating={4.4} count={1284} />
                  <RatingPill rating={3.8} />
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <Badge variant="offer">12% off coupon</Badge>
                <Badge variant="discount">40% off</Badge>
                <Badge variant="stock">Only 3 left</Badge>
                <Badge variant="success">
                  <CheckCircle2 aria-hidden="true" className="size-3.5" />
                  In stock
                </Badge>
                <Badge variant="out-of-stock">Out of stock</Badge>
                <Badge variant="neutral">New</Badge>
                <Badge variant="danger">Payment failed</Badge>
              </div>
            </div>
            <div className="mt-5 flex flex-wrap items-start gap-3 border-t border-line pt-5">
              <Chip label="All" selected={chip === "All"} onClick={() => setChip("All")} />
              <Chip label="Clothing" count={318} selected={chip === "Clothing"} onClick={() => setChip("Clothing")} />
              <Chip label="Footwear" count={144} selected={chip === "Footwear"} onClick={() => setChip("Footwear")} />
              <Chip label="Under ₹999" onRemove={() => undefined} />
            </div>
          </div>
        </Section>

        <Section
          id="cards"
          title="Product cards"
          description="1:1 image on white, second image on desktop hover, two-line product name, bold price and rating pill. The whole card is a link; the wishlist control is a separate 44px target."
        >
          <div className="grid gap-4 md:grid-cols-[320px_1fr]">
            <div className="rounded-card border border-line bg-surface p-4">
              <p className="mb-3 text-xs font-semibold text-ink">Product card</p>
              <ProductCard
                product={demoProducts[0]!}
                wishlistAction={
                  <button
                    type="button"
                    aria-label={wishlisted["demo-1"] ? "Remove from wishlist" : "Add to wishlist"}
                    aria-pressed={wishlisted["demo-1"] ?? false}
                    onClick={() => setWishlisted((current) => ({ ...current, "demo-1": !current["demo-1"] }))}
                    className="grid size-11 place-items-center rounded-full border border-line bg-surface/95 text-ink transition-colors hover:border-gold"
                  >
                    <Heart
                      aria-hidden="true"
                      className={`size-4 ${wishlisted["demo-1"] ? "fill-gold text-gold-dark" : ""}`}
                    />
                  </button>
                }
              />
            </div>
            <div className="rounded-card border border-line bg-surface p-4">
              <p className="mb-3 text-xs font-semibold text-ink">Out of stock</p>
              <div className="max-w-[240px]">
                <ProductCard
                  product={{
                    ...demoProducts[1]!,
                    outOfStock: true,
                    tag: undefined,
                  }}
                />
              </div>
            </div>
          </div>

          <div className="mt-5 overflow-hidden rounded-card border border-line">
            <ProductRow title="Deals of the day" href="#deals">
              {demoProducts.map((product) => (
                <div key={product.id} className="w-44 shrink-0 md:w-auto">
                  <ProductCard product={product} />
                </div>
              ))}
            </ProductRow>
          </div>
        </Section>

        <Section
          id="filters"
          title="Filters and listing controls"
          description="Filters are URL-driven in the storefront. The mobile sheet receives the same groups and exposes Apply and Clear at the bottom."
        >
          <div className="grid gap-4 md:grid-cols-[280px_1fr]">
            <div className="rounded-card border border-line bg-surface px-4">
              <FilterGroup title="Category" count={5}>
                <div className="space-y-1">
                  <Checkbox label="Clothing" count={318} defaultChecked />
                  <Checkbox label="Footwear" count={144} />
                  <Checkbox label="Bags" count={76} />
                </div>
              </FilterGroup>
              <FilterGroup title="Size" count={6}>
                <div className="flex flex-wrap gap-2">
                  <Chip label="S" />
                  <Chip label="M" selected />
                  <Chip label="L" />
                  <Chip label="XL" />
                </div>
              </FilterGroup>
              <FilterGroup title="Availability">
                <Checkbox label="Exclude out of stock" />
              </FilterGroup>
            </div>
            <div className="rounded-card border border-line bg-surface p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <Breadcrumb
                  items={[
                    { label: "Home", href: "/" },
                    { label: "Clothing", href: "#" },
                    { label: "Shirts" },
                  ]}
                />
                <p className="text-xs text-muted">1,284 results</p>
              </div>
              <div className="mt-4 flex gap-1 border-b border-line">
                <span className="border-b-2 border-ink px-3 py-2 text-xs font-semibold text-ink">Relevance</span>
                <span className="px-3 py-2 text-xs text-muted">Price: low to high</span>
                <span className="px-3 py-2 text-xs text-muted">Newest</span>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-3">
                <Skeleton variant="card" />
                <Skeleton variant="card" />
              </div>
              <Pagination currentPage={2} totalPages={9} hrefForPage={() => "#listing"} className="mt-5" />
            </div>
          </div>
        </Section>

        <Section
          id="overlays"
          title="Overlays and navigation"
          description="Radix primitives supply focus trapping, escape handling and focus restoration. Drawers slide; dialogs fade."
        >
          <div className="flex flex-wrap gap-3 rounded-card border border-line bg-surface p-4 md:p-6">
            <Modal
              title="Size guide"
              description="Measurements in centimetres."
              trigger={<Button variant="outline">Open modal</Button>}
              footer={
                <>
                  <Button variant="ghost" size="sm">Cancel</Button>
                  <Button size="sm">Got it</Button>
                </>
              }
            >
              <div className="overflow-hidden rounded-control border border-line">
                <table className="w-full text-left text-xs">
                  <thead className="bg-page">
                    <tr>
                      <th className="px-3 py-2 font-semibold">Size</th>
                      <th className="px-3 py-2 font-semibold">Chest</th>
                      <th className="px-3 py-2 font-semibold">Length</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    <tr><td className="px-3 py-2">S</td><td className="px-3 py-2">96</td><td className="px-3 py-2">68</td></tr>
                    <tr><td className="px-3 py-2">M</td><td className="px-3 py-2">101</td><td className="px-3 py-2">70</td></tr>
                    <tr><td className="px-3 py-2">L</td><td className="px-3 py-2">106</td><td className="px-3 py-2">72</td></tr>
                  </tbody>
                </table>
              </div>
            </Modal>

            <Drawer
              title="All categories"
              description="Nested navigation on mobile"
              side="left"
              trigger={<Button variant="outline">Open drawer</Button>}
            >
              <nav aria-label="Demo categories" className="space-y-1">
                {["Clothing", "Footwear", "Bags", "Accessories", "Wellness"].map((item) => (
                  <a key={item} href="#overlays" className="flex min-h-11 items-center rounded-control px-3 text-sm font-medium text-ink hover:bg-page">
                    {item}
                  </a>
                ))}
              </nav>
            </Drawer>

            <BottomSheet
              title="Sort by"
              description="Mobile listing sheet"
              trigger={<Button variant="outline">Open bottom sheet</Button>}
              footer={
                <div className="flex gap-2">
                  <Button variant="outline" className="flex-1">Clear</Button>
                  <Button className="flex-1">Apply</Button>
                </div>
              }
            >
              <RadioCards
                defaultValue="relevance"
                options={[
                  { value: "relevance", label: "Relevance" },
                  { value: "price-asc", label: "Price: low to high" },
                  { value: "price-desc", label: "Price: high to low" },
                  { value: "newest", label: "Newest first" },
                ]}
              />
            </BottomSheet>

            <Button
              variant="dark"
              onClick={() =>
                toast({
                  title: "Order added",
                  description: "Your cart now has 1 item.",
                  variant: "success",
                })
              }
            >
              Show toast
            </Button>
          </div>
        </Section>

        <Section
          id="data"
          title="Tabs, accordions and states"
          description="Dense information without visual noise. Every page must have loading, empty and error states."
        >
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="rounded-card border border-line bg-surface p-4">
              <Tabs defaultValue="details">
                <TabsList>
                  <TabsTrigger value="details">Details</TabsTrigger>
                  <TabsTrigger value="specs">Specifications</TabsTrigger>
                  <TabsTrigger value="reviews">Reviews</TabsTrigger>
                </TabsList>
                <TabsContent value="details" className="text-sm leading-6 text-muted">
                  Breathable fabric, a relaxed fit and a finish that holds up to repeat wear.
                </TabsContent>
                <TabsContent value="specs" className="text-sm text-muted">
                  Material, fit and care instructions live here.
                </TabsContent>
                <TabsContent value="reviews" className="text-sm text-muted">
                  Verified purchase reviews are moderated before publishing.
                </TabsContent>
              </Tabs>
            </div>
            <div className="rounded-card border border-line bg-surface px-4">
              <Accordion type="single" collapsible defaultValue="delivery">
                <AccordionItem value="delivery">
                  <AccordionTrigger>
                    <span className="flex items-center gap-2">
                      <Truck aria-hidden="true" className="size-4 text-gold-dark" />
                      Delivery and returns
                    </span>
                  </AccordionTrigger>
                  <AccordionContent>
                    Delivery estimates appear after a serviceable PIN code is entered. Returns are
                    accepted within the policy window on eligible items.
                  </AccordionContent>
                </AccordionItem>
                <AccordionItem value="care">
                  <AccordionTrigger>
                    <span className="flex items-center gap-2">
                      <Sparkles aria-hidden="true" className="size-4 text-gold-dark" />
                      Care guide
                    </span>
                  </AccordionTrigger>
                  <AccordionContent>Machine wash cold. Do not bleach. Line dry in shade.</AccordionContent>
                </AccordionItem>
              </Accordion>
            </div>
          </div>

          <div className="mt-4 grid gap-4 lg:grid-cols-3">
            <div className="rounded-card border border-line bg-surface p-4">
              <p className="mb-3 text-xs font-semibold text-ink">Card skeleton</p>
              <Skeleton variant="card" />
            </div>
            <div className="rounded-card border border-line bg-surface">
              <EmptyState
                title="No products found"
                description="Try a different category or clear a filter."
                action={<Button variant="outline" size="sm">Clear filters</Button>}
              />
            </div>
            <div className="rounded-card border border-line bg-surface">
              <ErrorState
                description="We could not load this page. Check your connection and retry."
                action={<Button variant="outline" size="sm">Try again</Button>}
              />
            </div>
          </div>
        </Section>

        <Section
          id="icons"
          title="Icons"
          description="Lucide is the only icon set. Icons are decorative unless they carry an action, in which case the action has a label."
        >
          <div className="flex flex-wrap gap-3 rounded-card border border-line bg-surface p-4 md:p-6">
            {[
              { icon: Search, label: "Search" },
              { icon: ShoppingCart, label: "Cart" },
              { icon: Heart, label: "Wishlist" },
              { icon: Truck, label: "Delivery" },
              { icon: Ruler, label: "Size guide" },
              { icon: Star, label: "Rating" },
              { icon: Box, label: "Package" },
              { icon: Package, label: "Orders" },
              { icon: Info, label: "Information" },
            ].map(({ icon: Icon, label }) => (
              <div key={label} className="flex w-20 flex-col items-center gap-2 rounded-control border border-line p-3">
                <Icon aria-hidden="true" className="size-5 text-ink" />
                <span className="text-[10px] text-muted">{label}</span>
              </div>
            ))}
          </div>
        </Section>

        <Section
          id="motion"
          title="Motion"
          description="150–250ms ease-out. Carousel slide, drawer/sheet slide, dropdown fade, skeleton shimmer, button press and cart bump only. Reduced-motion preferences are respected globally."
        >
          <div className="rounded-card border border-line bg-surface p-4 md:p-6">
            <Skeleton variant="row" />
          </div>
        </Section>
      </main>
    </div>
  );
}
