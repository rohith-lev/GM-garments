"use client";

import * as React from "react";
import Image from "next/image";
import {
  Tag,
  Percent,
  Layers,
  Ticket,
  Plus,
  Edit2,
  Trash2,
  CheckCircle2,
  Clock,
  Eye,
  AlertTriangle,
  ArrowRight,
  Search,
  X,
  Calendar,
  ShoppingBag,
  Sparkles,
  ExternalLink,
} from "lucide-react";
import { useToast } from "@/components/ui/toast";
import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { StatusBadge } from "@/components/admin/status-badge";

type CategoryOption = { id: string; name: string; slug: string };
type BrandOption = { id: string; name: string; slug: string };
type VariantOption = { id: string; size: string | null; colorName: string | null; sku: string; pricePaise: number };
type ProductOption = {
  id: string;
  name: string;
  slug: string;
  minPricePaise: number;
  maxPricePaise: number;
  variants: VariantOption[];
};

export type OfferItem = {
  id: string;
  title: string;
  slug: string;
  description: string | null;
  type: string; // PERCENT, FLAT, BUY_X_GET_Y, FREE_SHIPPING
  valuePercent: number | null;
  valuePaise: number | null;
  maxDiscountPaise: number | null;
  minCartPaise: number | null;
  buyQuantity: number | null;
  getQuantity: number | null;
  priority: number;
  isActive: boolean;
  startsAt: string;
  endsAt: string | null;
  categoryIds: string[];
  brandIds: string[];
  productIds: string[];
  desktopImagePublicId?: string | null;
  promotedBanner?: { isActive: boolean; imageUrl?: string | null } | null;
};

export type ComboBundleItem = {
  id: string;
  title: string;
  slug: string;
  description: string | null;
  comboPricePaise: number | null;
  discountPercent: number | null;
  imagePublicId?: string | null;
  isActive: boolean;
  priority: number;
  startsAt: string;
  endsAt: string | null;
  items: Array<{
    id: string;
    productId: string;
    variantId: string | null;
    quantity: number;
    productName: string;
    variantLabel: string;
    pricePaise: number;
  }>;
};

export type CouponItem = {
  id: string;
  code: string;
  description: string | null;
  discountType: string; // PERCENT, FLAT
  valuePercent: number | null;
  valuePaise: number | null;
  maxDiscountPaise: number | null;
  minCartPaise: number | null;
  maxUses: number | null;
  usedCount: number;
  maxUsesPerUser: number | null;
  isActive: boolean;
  startsAt: string;
  endsAt: string | null;
};

export function OffersClientManager({
  initialOffers,
  initialCombos,
  initialCoupons,
  categories,
  brands,
  products,
}: {
  initialOffers: OfferItem[];
  initialCombos: ComboBundleItem[];
  initialCoupons: CouponItem[];
  categories: CategoryOption[];
  brands: BrandOption[];
  products: ProductOption[];
}) {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = React.useState<"offers" | "combos" | "coupons">("offers");
  const [searchQuery, setSearchQuery] = React.useState("");

  const [offers, setOffers] = React.useState<OfferItem[]>(initialOffers);
  const [combos, setCombos] = React.useState<ComboBundleItem[]>(initialCombos);
  const [coupons, setCoupons] = React.useState<CouponItem[]>(initialCoupons);

  // Modals state
  const [offerModalOpen, setOfferModalOpen] = React.useState(false);
  const [comboModalOpen, setComboModalOpen] = React.useState(false);
  const [couponModalOpen, setCouponModalOpen] = React.useState(false);

  // Deletion confirm
  const [deleteConfirmOpen, setDeleteConfirmOpen] = React.useState(false);
  const [deleteTarget, setDeleteTarget] = React.useState<{ id: string; type: "offer" | "combo" | "coupon"; title: string } | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  // Editing state
  const [editingOffer, setEditingOffer] = React.useState<OfferItem | null>(null);
  const [editingCombo, setEditingCombo] = React.useState<ComboBundleItem | null>(null);
  const [editingCoupon, setEditingCoupon] = React.useState<CouponItem | null>(null);

  // Offer Form fields
  const [offerTitle, setOfferTitle] = React.useState("");
  const [offerSlug, setOfferSlug] = React.useState("");
  const [offerDesc, setOfferDesc] = React.useState("");
  const [offerType, setOfferType] = React.useState("PERCENT");
  const [offerValuePercent, setOfferValuePercent] = React.useState<number>(15);
  const [offerValueRupees, setOfferValueRupees] = React.useState<number>(100);
  const [offerMaxDiscountRupees, setOfferMaxDiscountRupees] = React.useState<number>(500);
  const [offerMinCartRupees, setOfferMinCartRupees] = React.useState<number>(999);
  const [offerStartsAt, setOfferStartsAt] = React.useState("");
  const [offerEndsAt, setOfferEndsAt] = React.useState("");
  const [offerIsActive, setOfferIsActive] = React.useState(true);
  const [offerCategoryIds, setOfferCategoryIds] = React.useState<string[]>([]);
  const [offerBrandIds, setOfferBrandIds] = React.useState<string[]>([]);

  // Combo Form fields
  const [comboTitle, setComboTitle] = React.useState("");
  const [comboSlug, setComboSlug] = React.useState("");
  const [comboDesc, setComboDesc] = React.useState("");
  const [comboPriceRupees, setComboPriceRupees] = React.useState<number>(999);
  const [comboDiscountPercent, setComboDiscountPercent] = React.useState<number>(25);
  const [comboStartsAt, setComboStartsAt] = React.useState("");
  const [comboEndsAt, setComboEndsAt] = React.useState("");
  const [comboIsActive, setComboIsActive] = React.useState(true);
  const [comboItems, setComboItems] = React.useState<Array<{ productId: string; variantId: string | null; quantity: number }>>([]);

  // Coupon Form fields
  const [couponCode, setCouponCode] = React.useState("");
  const [couponDesc, setCouponDesc] = React.useState("");
  const [couponType, setCouponType] = React.useState("PERCENT");
  const [couponValuePercent, setCouponValuePercent] = React.useState<number>(10);
  const [couponValueRupees, setCouponValueRupees] = React.useState<number>(100);
  const [couponMaxDiscountRupees, setCouponMaxDiscountRupees] = React.useState<number>(500);
  const [couponMinCartRupees, setCouponMinCartRupees] = React.useState<number>(500);
  const [couponMaxUses, setCouponMaxUses] = React.useState<number>(500);
  const [couponMaxUsesPerUser, setCouponMaxUsesPerUser] = React.useState<number>(1);
  const [couponStartsAt, setCouponStartsAt] = React.useState("");
  const [couponEndsAt, setCouponEndsAt] = React.useState("");
  const [couponIsActive, setCouponIsActive] = React.useState(true);

  // Banner Promotion State
  const [offerPromoteToBanner, setOfferPromoteToBanner] = React.useState(true);
  const [offerBannerImage, setOfferBannerImage] = React.useState("");
  const [isGeneratingBanner, setIsGeneratingBanner] = React.useState(false);
  const [isUploadingBanner, setIsUploadingBanner] = React.useState(false);

  const [comboPromoteToBanner, setComboPromoteToBanner] = React.useState(true);
  const [comboBannerImage, setComboBannerImage] = React.useState("");
  const [isGeneratingComboBanner, setIsGeneratingComboBanner] = React.useState(false);

  // Compute status helpers
  const getStatus = (item: { isActive: boolean; startsAt: string; endsAt: string | null }): "LIVE" | "SCHEDULED" | "EXPIRED" | "INACTIVE" => {
    if (!item.isActive) return "INACTIVE";
    const now = Date.now();
    const start = new Date(item.startsAt).getTime();
    const end = item.endsAt ? new Date(item.endsAt).getTime() : null;
    if (now < start) return "SCHEDULED";
    if (end !== null && now > end) return "EXPIRED";
    return "LIVE";
  };

  // Helper date defaults (local YYYY-MM-DDTHH:mm for <input type="datetime-local">)
  const toLocalDateTimeInput = (iso?: string | null): string => {
    if (!iso) return "";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    const offsetMs = d.getTimezoneOffset() * 60_000;
    return new Date(d.getTime() - offsetMs).toISOString().slice(0, 16);
  };

  const getDefaultDates = () => {
    const now = new Date();
    const in30Days = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
    return {
      startsAt: toLocalDateTimeInput(now.toISOString()),
      endsAt: toLocalDateTimeInput(in30Days.toISOString()),
    };
  };

  // Open Offer Modal
  const openCreateOffer = () => {
    setEditingOffer(null);
    setOfferTitle("");
    setOfferSlug("");
    setOfferDesc("");
    setOfferType("PERCENT");
    setOfferValuePercent(20);
    setOfferValueRupees(200);
    setOfferMaxDiscountRupees(500);
    setOfferMinCartRupees(999);
    setOfferPromoteToBanner(true);
    setOfferBannerImage("");
    const dates = getDefaultDates();
    setOfferStartsAt(dates.startsAt);
    setOfferEndsAt(dates.endsAt);
    setOfferIsActive(true);
    setOfferCategoryIds([]);
    setOfferBrandIds([]);
    setOfferModalOpen(true);
  };

  const openEditOffer = (o: OfferItem) => {
    setEditingOffer(o);
    setOfferTitle(o.title);
    setOfferSlug(o.slug);
    setOfferDesc(o.description || "");
    setOfferType(o.type);
    setOfferValuePercent(o.valuePercent || 20);
    setOfferValueRupees(o.valuePaise ? Math.round(o.valuePaise / 100) : 200);
    setOfferMaxDiscountRupees(o.maxDiscountPaise ? Math.round(o.maxDiscountPaise / 100) : 500);
    setOfferMinCartRupees(o.minCartPaise ? Math.round(o.minCartPaise / 100) : 0);
    setOfferPromoteToBanner(Boolean(o.promotedBanner?.isActive || o.desktopImagePublicId));
    setOfferBannerImage(o.desktopImagePublicId || o.promotedBanner?.imageUrl || "");
    setOfferStartsAt(toLocalDateTimeInput(o.startsAt));
    setOfferEndsAt(toLocalDateTimeInput(o.endsAt));
    setOfferIsActive(o.isActive);
    setOfferCategoryIds(o.categoryIds || []);
    setOfferBrandIds(o.brandIds || []);
    setOfferModalOpen(true);
  };

  // Open Combo Modal
  const openCreateCombo = () => {
    setEditingCombo(null);
    setComboTitle("");
    setComboSlug("");
    setComboDesc("");
    setComboPriceRupees(799);
    setComboDiscountPercent(30);
    setComboPromoteToBanner(true);
    setComboBannerImage("");
    const dates = getDefaultDates();
    setComboStartsAt(dates.startsAt);
    setComboEndsAt(dates.endsAt);
    setComboIsActive(true);
    // Pick first 2 sample products
    const defaultItems = products.slice(0, 2).map((p) => ({
      productId: p.id,
      variantId: p.variants[0]?.id || null,
      quantity: 1,
    }));
    setComboItems(defaultItems);
    setComboModalOpen(true);
  };

  const openEditCombo = (c: ComboBundleItem) => {
    setEditingCombo(c);
    setComboTitle(c.title);
    setComboSlug(c.slug);
    setComboDesc(c.description || "");
    setComboPriceRupees(c.comboPricePaise ? Math.round(c.comboPricePaise / 100) : 799);
    setComboDiscountPercent(c.discountPercent || 25);
    setComboPromoteToBanner(Boolean(c.imagePublicId));
    setComboBannerImage(c.imagePublicId || "");
    setComboStartsAt(toLocalDateTimeInput(c.startsAt));
    setComboEndsAt(toLocalDateTimeInput(c.endsAt));
    setComboIsActive(c.isActive);
    setComboItems(
      c.items.map((it) => ({
        productId: it.productId,
        variantId: it.variantId,
        quantity: it.quantity,
      })),
    );
    setComboModalOpen(true);
  };

  // Open Coupon Modal
  const openCreateCoupon = () => {
    setEditingCoupon(null);
    setCouponCode("");
    setCouponDesc("");
    setCouponType("PERCENT");
    setCouponValuePercent(15);
    setCouponValueRupees(150);
    setCouponMaxDiscountRupees(400);
    setCouponMinCartRupees(999);
    setCouponMaxUses(1000);
    setCouponMaxUsesPerUser(1);
    const dates = getDefaultDates();
    setCouponStartsAt(dates.startsAt);
    setCouponEndsAt(dates.endsAt);
    setCouponIsActive(true);
    setCouponModalOpen(true);
  };

  const openEditCoupon = (c: CouponItem) => {
    setEditingCoupon(c);
    setCouponCode(c.code);
    setCouponDesc(c.description || "");
    setCouponType(c.discountType);
    setCouponValuePercent(c.valuePercent || 15);
    setCouponValueRupees(c.valuePaise ? Math.round(c.valuePaise / 100) : 150);
    setCouponMaxDiscountRupees(c.maxDiscountPaise ? Math.round(c.maxDiscountPaise / 100) : 500);
    setCouponMinCartRupees(c.minCartPaise ? Math.round(c.minCartPaise / 100) : 0);
    setCouponMaxUses(c.maxUses || 1000);
    setCouponMaxUsesPerUser(c.maxUsesPerUser || 1);
    setCouponStartsAt(toLocalDateTimeInput(c.startsAt));
    setCouponEndsAt(toLocalDateTimeInput(c.endsAt));
    setCouponIsActive(c.isActive);
    setCouponModalOpen(true);
  };

  // Auto-generate offer banner
  const handleGenerateOfferBanner = async () => {
    if (!offerTitle.trim()) {
      toast({ title: "Please enter an offer title first", variant: "error" });
      return;
    }
    setIsGeneratingBanner(true);
    try {
      let discountStr = "SPECIAL OFFER";
      if (offerType === "PERCENT") discountStr = `FLAT ${offerValuePercent}% OFF`;
      else if (offerType === "FLAT") discountStr = `FLAT ₹${offerValueRupees} OFF`;
      else if (offerType === "FREE_SHIPPING") discountStr = "FREE EXPRESS DELIVERY";

      const res = await fetch("/api/admin/banners/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: offerTitle.trim(),
          discount: discountStr,
          subtitle: offerDesc.trim() || "Direct Tirupur Surplus Wholesale & Retail Prices",
          slug: offerSlug.trim() || offerTitle.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-"),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error?.message || "Failed to generate banner");

      setOfferBannerImage(data.data.url);
      setOfferPromoteToBanner(true);
      toast({ title: "Hero Banner generated successfully with GM brand crest!", variant: "success" });
    } catch (err: any) {
      toast({ title: "Failed to generate banner", description: err.message, variant: "error" });
    } finally {
      setIsGeneratingBanner(false);
    }
  };

  const handleUploadOfferBanner = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploadingBanner(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("altText", `${offerTitle || "Offer"} Hero Banner`);
      const res = await fetch("/api/admin/uploads", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error?.message || "Failed to upload image");
      setOfferBannerImage(data.data.url);
      setOfferPromoteToBanner(true);
      toast({ title: "Banner image uploaded successfully", variant: "success" });
    } catch (err: any) {
      toast({ title: "Upload failed", description: err.message, variant: "error" });
    } finally {
      setIsUploadingBanner(false);
    }
  };

  const handleGenerateComboBanner = async () => {
    if (!comboTitle.trim()) {
      toast({ title: "Please enter a combo bundle title first", variant: "error" });
      return;
    }
    setIsGeneratingComboBanner(true);
    try {
      const discountStr = comboDiscountPercent
        ? `BUNDLE SAVINGS: ${comboDiscountPercent}% OFF`
        : `SPECIAL COMBO ₹${comboPriceRupees}`;

      const res = await fetch("/api/admin/banners/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: comboTitle.trim(),
          discount: discountStr,
          subtitle: comboDesc.trim() || "Exclusive Multi-Piece Factory Surplus Bundle",
          slug: comboSlug.trim() || comboTitle.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-"),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error?.message || "Failed to generate banner");

      setComboBannerImage(data.data.url);
      setComboPromoteToBanner(true);
      toast({ title: "Combo Hero Banner generated successfully!", variant: "success" });
    } catch (err: any) {
      toast({ title: "Failed to generate combo banner", description: err.message, variant: "error" });
    } finally {
      setIsGeneratingComboBanner(false);
    }
  };

  // Save Offer
  const handleSaveOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const generatedSlug = offerSlug.trim() || offerTitle.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-");
      const payload = {
        title: offerTitle.trim(),
        slug: generatedSlug,
        description: offerDesc.trim() || null,
        type: offerType,
        valuePercent: offerType === "PERCENT" ? Number(offerValuePercent) : null,
        valuePaise: offerType === "FLAT" ? Number(offerValueRupees) * 100 : null,
        maxDiscountPaise: offerMaxDiscountRupees ? Number(offerMaxDiscountRupees) * 100 : null,
        minCartPaise: offerMinCartRupees ? Number(offerMinCartRupees) * 100 : 0,
        startsAt: new Date(offerStartsAt).toISOString(),
        endsAt: new Date(offerEndsAt).toISOString(),
        isActive: offerIsActive,
        categoryIds: offerCategoryIds,
        brandIds: offerBrandIds,
        promoteToBanner: offerPromoteToBanner,
        bannerDesktopImage: offerBannerImage || null,
      };

      if (editingOffer) {
        const res = await fetch(`/api/admin/offers/${editingOffer.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(json.error?.message || "Failed to update offer");
        setOffers((prev) => prev.map((o) => (o.id === editingOffer.id ? { ...o, ...json.data.offer } : o)));
        toast({ title: "Offer updated successfully", variant: "success" });
      } else {
        const res = await fetch("/api/admin/offers", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(json.error?.message || "Failed to create offer");
        setOffers((prev) => [json.data.offer, ...prev]);
        toast({ title: "Offer created successfully", variant: "success" });
      }
      setOfferModalOpen(false);
    } catch (err: any) {
      toast({ title: "Failed to save offer", description: err.message, variant: "error" });
    } finally {
      setSubmitting(false);
    }
  };

  // Save Combo
  const handleSaveCombo = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const generatedSlug = comboSlug.trim() || comboTitle.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-");
      const payload = {
        title: comboTitle.trim(),
        slug: generatedSlug,
        description: comboDesc.trim() || null,
        comboPricePaise: Number(comboPriceRupees) * 100,
        discountPercent: Number(comboDiscountPercent),
        items: comboItems.map((it) => ({
          productId: it.productId,
          variantId: it.variantId || null,
          quantity: it.quantity,
        })),
        startsAt: new Date(comboStartsAt).toISOString(),
        endsAt: comboEndsAt ? new Date(comboEndsAt).toISOString() : null,
        isActive: comboIsActive,
        promoteToBanner: comboPromoteToBanner,
        bannerDesktopImage: comboBannerImage || null,
      };

      if (editingCombo) {
        const res = await fetch(`/api/admin/combos/${editingCombo.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(json.error?.message || "Failed to update combo");
        setCombos((prev) => prev.map((c) => (c.id === editingCombo.id ? { ...c, ...json.data.combo } : c)));
        toast({ title: "Combo bundle updated", variant: "success" });
      } else {
        const res = await fetch("/api/admin/combos", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(json.error?.message || "Failed to create combo");
        setCombos((prev) => [json.data.combo, ...prev]);
        toast({ title: "Combo bundle created", variant: "success" });
      }
      setComboModalOpen(false);
    } catch (err: any) {
      toast({ title: "Failed to save combo", description: err.message, variant: "error" });
    } finally {
      setSubmitting(false);
    }
  };

  // Save Coupon
  const handleSaveCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const payload = {
        code: couponCode.trim().toUpperCase(),
        description: couponDesc.trim() || null,
        discountType: couponType,
        valuePercent: couponType === "PERCENT" ? Number(couponValuePercent) : null,
        valuePaise: couponType === "FLAT" ? Number(couponValueRupees) * 100 : null,
        maxDiscountPaise: couponMaxDiscountRupees ? Number(couponMaxDiscountRupees) * 100 : null,
        minCartPaise: couponMinCartRupees ? Number(couponMinCartRupees) * 100 : 0,
        maxUses: couponMaxUses ? Number(couponMaxUses) : null,
        maxUsesPerUser: Number(couponMaxUsesPerUser) || 1,
        startsAt: new Date(couponStartsAt).toISOString(),
        endsAt: couponEndsAt ? new Date(couponEndsAt).toISOString() : null,
        isActive: couponIsActive,
      };

      if (editingCoupon) {
        const res = await fetch(`/api/admin/coupons/${editingCoupon.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(json.error?.message || "Failed to update coupon");
        setCoupons((prev) => prev.map((c) => (c.id === editingCoupon.id ? { ...c, ...json.data.coupon } : c)));
        toast({ title: "Coupon updated", variant: "success" });
      } else {
        const res = await fetch("/api/admin/coupons", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(json.error?.message || "Failed to create coupon");
        setCoupons((prev) => [json.data.coupon, ...prev]);
        toast({ title: "Coupon created", variant: "success" });
      }
      setCouponModalOpen(false);
    } catch (err: any) {
      toast({ title: "Failed to save coupon", description: err.message, variant: "error" });
    } finally {
      setSubmitting(false);
    }
  };

  // Delete Action
  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    try {
      let endpoint = "";
      if (deleteTarget.type === "offer") endpoint = `/api/admin/offers/${deleteTarget.id}`;
      else if (deleteTarget.type === "combo") endpoint = `/api/admin/combos/${deleteTarget.id}`;
      else if (deleteTarget.type === "coupon") endpoint = `/api/admin/coupons/${deleteTarget.id}`;

      const res = await fetch(endpoint, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete item");

      if (deleteTarget.type === "offer") {
        setOffers((prev) => prev.filter((o) => o.id !== deleteTarget.id));
      } else if (deleteTarget.type === "combo") {
        setCombos((prev) => prev.filter((c) => c.id !== deleteTarget.id));
      } else if (deleteTarget.type === "coupon") {
        setCoupons((prev) => prev.filter((c) => c.id !== deleteTarget.id));
      }

      toast({ title: `${deleteTarget.type.toUpperCase()} removed`, variant: "success" });
    } catch (err: any) {
      toast({ title: "Failed to delete", description: err.message, variant: "error" });
    } finally {
      setDeleteConfirmOpen(false);
      setDeleteTarget(null);
    }
  };

  // Filtered Items
  const filteredOffers = offers.filter(
    (o) =>
      o.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      o.slug.toLowerCase().includes(searchQuery.toLowerCase()),
  );

  const filteredCombos = combos.filter(
    (c) =>
      c.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.slug.toLowerCase().includes(searchQuery.toLowerCase()),
  );

  const filteredCoupons = coupons.filter(
    (c) =>
      c.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (c.description || "").toLowerCase().includes(searchQuery.toLowerCase()),
  );

  return (
    <div className="space-y-6">
      {/* Top Header Card */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between rounded-xl border border-line bg-white p-5 shadow-soft">
        <div>
          <div className="flex items-center gap-2">
            <span className="rounded bg-gold/15 px-2 py-0.5 text-[10px] font-bold text-gold-dark uppercase tracking-wider">
              Marketing &amp; Promotions
            </span>
            <span className="text-xs text-muted">• Store Catalog</span>
          </div>
          <h1 className="mt-1 text-2xl font-black text-charcoal">Offers, Combos &amp; Coupons</h1>
          <p className="text-xs text-muted">
            Configure promotional discount rules, multi-product combo bundles, and customer coupon codes.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {activeTab === "offers" && (
            <button
              onClick={openCreateOffer}
              className="inline-flex items-center gap-2 rounded-full bg-gold px-5 py-2.5 text-xs font-black uppercase text-charcoal shadow-sm hover:bg-gold-dark transition-transform hover:scale-105 active:scale-95"
            >
              <Plus className="size-4" /> Add Custom Offer
            </button>
          )}
          {activeTab === "combos" && (
            <button
              onClick={openCreateCombo}
              className="inline-flex items-center gap-2 rounded-full bg-gold px-5 py-2.5 text-xs font-black uppercase text-charcoal shadow-sm hover:bg-gold-dark transition-transform hover:scale-105 active:scale-95"
            >
              <Plus className="size-4" /> Create Combo Bundle
            </button>
          )}
          {activeTab === "coupons" && (
            <button
              onClick={openCreateCoupon}
              className="inline-flex items-center gap-2 rounded-full bg-gold px-5 py-2.5 text-xs font-black uppercase text-charcoal shadow-sm hover:bg-gold-dark transition-transform hover:scale-105 active:scale-95"
            >
              <Plus className="size-4" /> New Coupon Code
            </button>
          )}
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-gold/30 bg-gradient-to-br from-white to-[#FFFDF7] p-5 shadow-soft">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-muted">Custom Offers</span>
            <div className="grid size-8 place-items-center rounded-full bg-gold/15 text-gold-dark">
              <Tag className="size-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-black text-charcoal">{offers.length}</span>
            <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-bold text-emerald-700">
              {offers.filter((o) => getStatus(o) === "LIVE").length} live
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-emerald-500/30 bg-gradient-to-br from-white to-[#F6FDF9] p-5 shadow-soft">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-muted">Combo Bundles</span>
            <div className="grid size-8 place-items-center rounded-full bg-emerald-100 text-emerald-800">
              <Layers className="size-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-black text-charcoal">{combos.length}</span>
            <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-bold text-emerald-700">
              {combos.filter((c) => getStatus(c) === "LIVE").length} active
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-purple-500/30 bg-gradient-to-br from-white to-[#FAF6FF] p-5 shadow-soft">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-muted">Active Coupons</span>
            <div className="grid size-8 place-items-center rounded-full bg-purple-100 text-purple-800">
              <Ticket className="size-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-black text-charcoal">{coupons.length}</span>
            <span className="rounded-full bg-purple-50 px-2 py-0.5 text-xs font-bold text-purple-700">
              {coupons.filter((c) => c.isActive).length} active
            </span>
          </div>
        </div>
      </div>

      {/* Tabs and Search Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between rounded-xl bg-white p-3 border border-line shadow-soft">
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setActiveTab("offers")}
            className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold transition-all ${
              activeTab === "offers"
                ? "bg-[#101116] text-gold border border-gold/40 shadow-xs"
                : "bg-page text-muted hover:text-charcoal hover:bg-white border border-line"
            }`}
          >
            <Tag className="size-3.5" /> Custom Offers ({offers.length})
          </button>
          <button
            onClick={() => setActiveTab("combos")}
            className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold transition-all ${
              activeTab === "combos"
                ? "bg-[#101116] text-gold border border-gold/40 shadow-xs"
                : "bg-page text-muted hover:text-charcoal hover:bg-white border border-line"
            }`}
          >
            <Layers className="size-3.5" /> Combo Bundles ({combos.length})
          </button>
          <button
            onClick={() => setActiveTab("coupons")}
            className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold transition-all ${
              activeTab === "coupons"
                ? "bg-[#101116] text-gold border border-gold/40 shadow-xs"
                : "bg-page text-muted hover:text-charcoal hover:bg-white border border-line"
            }`}
          >
            <Ticket className="size-3.5" /> Coupon Codes ({coupons.length})
          </button>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="absolute left-3 top-2.5 size-3.5 text-muted" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search offers, combos &amp; codes..."
            className="w-full rounded-full border border-line bg-page pl-9 pr-3 py-2 text-xs text-ink placeholder:text-muted focus:border-gold focus:bg-white focus:outline-none transition-colors"
          />
        </div>
      </div>

      {/* TAB 1: CUSTOM OFFERS */}
      {activeTab === "offers" && (
        <div className="overflow-x-auto rounded-xl border border-line bg-white shadow-soft">
          <table className="w-full text-left text-xs text-ink">
            <thead className="border-b border-white/10 bg-[#101116] text-[10px] font-black uppercase tracking-wider text-white">
              <tr>
                <th className="py-3 px-4">Offer Title</th>
                <th className="py-3 px-4">Type / Benefit</th>
                <th className="py-3 px-4">Targeting</th>
                <th className="py-3 px-4">Min Spend</th>
                <th className="py-3 px-4">Schedule</th>
                <th className="py-3 px-4 text-center">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line/70">
              {filteredOffers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-muted">
                    No custom promotional offers found.
                  </td>
                </tr>
              ) : (
                filteredOffers.map((o) => {
                  const status = getStatus(o);
                  return (
                    <tr key={o.id} className="hover:bg-page/70 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="font-bold text-ink">{o.title}</p>
                          <a
                            href={`/offers/${o.slug}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-full bg-gold/15 px-2 py-0.5 text-[10px] font-bold text-gold-dark hover:bg-gold hover:text-charcoal transition-colors shrink-0"
                            title="View offer landing page"
                          >
                            <span>Live Page</span>
                            <ExternalLink className="size-2.5" />
                          </a>
                          {(o.promotedBanner?.isActive || o.desktopImagePublicId) && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[9px] font-bold text-emerald-700 shrink-0">
                              <Sparkles className="size-2.5 text-emerald-600" />
                              <span>Hero Banner</span>
                            </span>
                          )}
                        </div>
                        <p className="font-mono text-[10px] text-muted">/{o.slug}</p>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="inline-block rounded-full bg-gold/15 px-2.5 py-0.5 text-[10px] font-black text-gold-dark">
                          {o.type === "PERCENT" && `${o.valuePercent}% OFF`}
                          {o.type === "FLAT" && `₹${Math.round((o.valuePaise || 0) / 100)} OFF`}
                          {o.type === "BUY_X_GET_Y" && "BUY X GET Y"}
                          {o.type === "FREE_SHIPPING" && "FREE EXPRESS SHIPPING"}
                        </span>
                        {o.maxDiscountPaise && (
                          <p className="text-[10px] text-muted mt-0.5">
                            Up to ₹{Math.round(o.maxDiscountPaise / 100)}
                          </p>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-muted">
                        {o.categoryIds.length > 0 && <span>{o.categoryIds.length} Categories</span>}
                        {o.brandIds.length > 0 && <span className="ml-1">| {o.brandIds.length} Brands</span>}
                        {o.categoryIds.length === 0 && o.brandIds.length === 0 && (
                          <span className="text-ink font-semibold">Storewide</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-ink">
                        {o.minCartPaise ? `₹${Math.round(o.minCartPaise / 100)}` : "None"}
                      </td>
                      <td className="py-3.5 px-4 text-muted text-[11px]">
                        <div>{new Date(o.startsAt).toLocaleDateString("en-IN", { month: "short", day: "numeric" })}</div>
                        <div className="text-[10px]">
                          {o.endsAt ? `to ${new Date(o.endsAt).toLocaleDateString("en-IN", { month: "short", day: "numeric" })}` : "Ongoing"}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <StatusBadge status={status} />
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() => openEditOffer(o)}
                            className="rounded p-1 text-muted hover:bg-page hover:text-ink transition-colors"
                            title="Edit Offer"
                          >
                            <Edit2 className="size-3.5" />
                          </button>
                          <button
                            onClick={() => {
                              setDeleteTarget({ id: o.id, type: "offer", title: o.title });
                              setDeleteConfirmOpen(true);
                            }}
                            className="rounded p-1 text-rose-500 hover:bg-rose-50 hover:text-rose-700 transition-colors"
                            title="Delete Offer"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB 2: COMBO BUNDLES */}
      {activeTab === "combos" && (
        <div className="overflow-x-auto rounded-xl border border-line bg-white shadow-soft">
          <table className="w-full text-left text-xs text-ink">
            <thead className="border-b border-white/10 bg-[#101116] text-[10px] font-black uppercase tracking-wider text-white">
              <tr>
                <th className="py-3 px-4">Bundle Title</th>
                <th className="py-3 px-4">Items Included</th>
                <th className="py-3 px-4">Combo Price</th>
                <th className="py-3 px-4">Discount</th>
                <th className="py-3 px-4">Schedule</th>
                <th className="py-3 px-4 text-center">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line/70">
              {filteredCombos.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-muted">
                    No combo bundle offers created yet.
                  </td>
                </tr>
              ) : (
                filteredCombos.map((c) => {
                  const status = getStatus(c);
                  return (
                    <tr key={c.id} className="hover:bg-page/70 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2">
                          <p className="font-bold text-ink">{c.title}</p>
                          <a
                            href={`/offers/${c.slug}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-full bg-gold/15 px-2 py-0.5 text-[10px] font-bold text-gold-dark hover:bg-gold hover:text-charcoal transition-colors shrink-0"
                            title="View this combo on public storefront"
                          >
                            <span>Live Page</span>
                            <ExternalLink className="size-2.5" />
                          </a>
                        </div>
                        <p className="font-mono text-[10px] text-muted">/{c.slug}</p>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="space-y-0.5">
                          {c.items.map((item, idx) => (
                            <div key={idx} className="flex items-center gap-1.5 text-[11px] text-muted">
                              <span className="font-bold text-ink">{item.quantity}x</span>
                              <span className="truncate max-w-[160px]">{item.productName}</span>
                            </div>
                          ))}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="text-sm font-black text-ink">
                          ₹{c.comboPricePaise ? Math.round(c.comboPricePaise / 100) : "Auto"}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-black text-emerald-800">
                          {c.discountPercent ? `${c.discountPercent}% OFF` : "Bundle Deal"}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-muted text-[11px]">
                        <div>{new Date(c.startsAt).toLocaleDateString("en-IN", { month: "short", day: "numeric" })}</div>
                        <div className="text-[10px]">
                          {c.endsAt ? `to ${new Date(c.endsAt).toLocaleDateString("en-IN", { month: "short", day: "numeric" })}` : "Ongoing"}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <StatusBadge status={status} />
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() => openEditCombo(c)}
                            className="rounded p-1 text-muted hover:bg-page hover:text-ink transition-colors"
                            title="Edit Combo"
                          >
                            <Edit2 className="size-3.5" />
                          </button>
                          <button
                            onClick={() => {
                              setDeleteTarget({ id: c.id, type: "combo", title: c.title });
                              setDeleteConfirmOpen(true);
                            }}
                            className="rounded p-1 text-rose-500 hover:bg-rose-50 hover:text-rose-700 transition-colors"
                            title="Delete Combo"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB 3: COUPON CODES */}
      {activeTab === "coupons" && (
        <div className="overflow-x-auto rounded-xl border border-line bg-white shadow-soft">
          <table className="w-full text-left text-xs text-ink">
            <thead className="border-b border-white/10 bg-[#101116] text-[10px] font-black uppercase tracking-wider text-white">
              <tr>
                <th className="py-3 px-4">Coupon Code</th>
                <th className="py-3 px-4">Discount</th>
                <th className="py-3 px-4">Min Spend</th>
                <th className="py-3 px-4">Usage</th>
                <th className="py-3 px-4">Validity</th>
                <th className="py-3 px-4 text-center">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line/70">
              {filteredCoupons.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-muted">
                    No active discount coupon codes.
                  </td>
                </tr>
              ) : (
                filteredCoupons.map((c) => {
                  const status = getStatus(c);
                  return (
                    <tr key={c.id} className="hover:bg-page/70 transition-colors">
                      <td className="py-3.5 px-4">
                        <span className="font-mono text-xs font-bold tracking-wider text-purple-950 bg-purple-50 px-2 py-0.5 rounded border border-purple-200">
                          {c.code}
                        </span>
                        {c.description && (
                          <p className="mt-1 text-[11px] text-muted line-clamp-1">{c.description}</p>
                        )}
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="inline-block rounded-full bg-purple-100 px-2 py-0.5 text-[10px] font-black text-purple-800">
                          {c.discountType === "PERCENT"
                            ? `${c.valuePercent}% OFF`
                            : `₹${Math.round((c.valuePaise || 0) / 100)} FLAT`}
                        </span>
                        {c.maxDiscountPaise && (
                          <p className="text-[10px] text-muted mt-0.5">
                            Max ₹{Math.round(c.maxDiscountPaise / 100)}
                          </p>
                        )}
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-ink">
                        {c.minCartPaise ? `₹${Math.round(c.minCartPaise / 100)}` : "₹0"}
                      </td>
                      <td className="py-3.5 px-4 text-muted">
                        <span className="font-bold text-ink">{c.usedCount}</span>
                        {c.maxUses && <span> / {c.maxUses}</span>}
                        <span className="block text-[10px] text-muted">({c.maxUsesPerUser} per user)</span>
                      </td>
                      <td className="py-3.5 px-4 text-muted text-[11px]">
                        <div>{new Date(c.startsAt).toLocaleDateString("en-IN", { month: "short", day: "numeric" })}</div>
                        <div className="text-[10px]">
                          {c.endsAt ? `to ${new Date(c.endsAt).toLocaleDateString("en-IN", { month: "short", day: "numeric" })}` : "Ongoing"}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <StatusBadge status={status} />
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() => openEditCoupon(c)}
                            className="rounded p-1 text-muted hover:bg-page hover:text-ink transition-colors"
                            title="Edit Coupon"
                          >
                            <Edit2 className="size-3.5" />
                          </button>
                          <button
                            onClick={() => {
                              setDeleteTarget({ id: c.id, type: "coupon", title: c.code });
                              setDeleteConfirmOpen(true);
                            }}
                            className="rounded p-1 text-rose-500 hover:bg-rose-50 hover:text-rose-700 transition-colors"
                            title="Delete Coupon"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* MODAL 1: OFFER FORM */}
      {offerModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-xl rounded-lg border border-line bg-surface p-5 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <h2 className="text-base font-bold text-ink">
                {editingOffer ? "Edit Promotional Offer" : "Create New Promotional Offer"}
              </h2>
              <button
                onClick={() => setOfferModalOpen(false)}
                className="rounded p-1 text-muted hover:text-ink"
              >
                <X className="size-4" />
              </button>
            </div>

            <form onSubmit={handleSaveOffer} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-ink">Offer Title *</label>
                <input
                  type="text"
                  required
                  value={offerTitle}
                  onChange={(e) => setOfferTitle(e.target.value)}
                  placeholder="e.g. Tirupur Surplus Monsoon Sale"
                  className="mt-1 w-full rounded border border-line bg-page px-3 py-1.5 text-xs text-ink focus:border-gold focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-ink">Discount Type</label>
                  <select
                    value={offerType}
                    onChange={(e) => setOfferType(e.target.value)}
                    className="mt-1 w-full rounded border border-line bg-page px-3 py-1.5 text-xs text-ink focus:border-gold focus:outline-none"
                  >
                    <option value="PERCENT">Percentage Discount (%)</option>
                    <option value="FLAT">Flat Rupee Off (₹)</option>
                    <option value="FREE_SHIPPING">Free Shipping</option>
                  </select>
                </div>

                {offerType === "PERCENT" && (
                  <div>
                    <label className="block text-xs font-semibold text-ink">Percentage Off (%) *</label>
                    <input
                      type="number"
                      min={1}
                      max={99}
                      required
                      value={offerValuePercent}
                      onChange={(e) => setOfferValuePercent(Number(e.target.value))}
                      className="mt-1 w-full rounded border border-line bg-page px-3 py-1.5 text-xs text-ink focus:border-gold focus:outline-none"
                    />
                  </div>
                )}

                {offerType === "FLAT" && (
                  <div>
                    <label className="block text-xs font-semibold text-ink">Rupees Off (₹) *</label>
                    <input
                      type="number"
                      min={1}
                      required
                      value={offerValueRupees}
                      onChange={(e) => setOfferValueRupees(Number(e.target.value))}
                      className="mt-1 w-full rounded border border-line bg-page px-3 py-1.5 text-xs text-ink focus:border-gold focus:outline-none"
                    />
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-ink">Min Cart Spend (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={offerMinCartRupees}
                    onChange={(e) => setOfferMinCartRupees(Number(e.target.value))}
                    placeholder="e.g. 999"
                    className="mt-1 w-full rounded border border-line bg-page px-3 py-1.5 text-xs text-ink focus:border-gold focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink">Max Discount Cap (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={offerMaxDiscountRupees}
                    onChange={(e) => setOfferMaxDiscountRupees(Number(e.target.value))}
                    placeholder="e.g. 500"
                    className="mt-1 w-full rounded border border-line bg-page px-3 py-1.5 text-xs text-ink focus:border-gold focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-ink">Starts At *</label>
                  <input
                    type="datetime-local"
                    required
                    value={offerStartsAt}
                    onChange={(e) => setOfferStartsAt(e.target.value)}
                    className="mt-1 w-full rounded border border-line bg-page px-3 py-1.5 text-xs text-ink focus:border-gold focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink">Ends At *</label>
                  <input
                    type="datetime-local"
                    required
                    value={offerEndsAt}
                    onChange={(e) => setOfferEndsAt(e.target.value)}
                    className="mt-1 w-full rounded border border-line bg-page px-3 py-1.5 text-xs text-ink focus:border-gold focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink">Target Categories</label>
                <div className="mt-1 max-h-32 overflow-y-auto rounded border border-line bg-page p-2 grid grid-cols-2 gap-1.5">
                  {categories.map((c) => (
                    <label key={c.id} className="flex items-center gap-1.5 text-xs text-ink cursor-pointer">
                      <input
                        type="checkbox"
                        checked={offerCategoryIds.includes(c.id)}
                        onChange={(e) => {
                          if (e.target.checked) setOfferCategoryIds((prev) => [...prev, c.id]);
                          else setOfferCategoryIds((prev) => prev.filter((id) => id !== c.id));
                        }}
                        className="rounded border-line text-gold focus:ring-gold"
                      />
                      <span>{c.name}</span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Hero Banner Carousel Promotion */}
              <div className="rounded-lg border border-gold/40 bg-[#12141B] p-3.5 space-y-3">
                <div className="flex items-center justify-between">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={offerPromoteToBanner}
                      onChange={(e) => setOfferPromoteToBanner(e.target.checked)}
                      className="size-4 rounded border-line text-gold focus:ring-gold"
                    />
                    <div className="flex items-center gap-1.5">
                      <Sparkles className="size-4 text-gold" />
                      <span className="text-xs font-bold text-white">Promote as Hero Banner on Homepage Carousel</span>
                    </div>
                  </label>
                  <span className="rounded bg-gold/20 px-2 py-0.5 text-[10px] font-bold text-gold uppercase tracking-wider">
                    Homepage Hero
                  </span>
                </div>

                {offerPromoteToBanner && (
                  <div className="space-y-3 pt-2.5 border-t border-[#232733]">
                    <p className="text-[11px] text-[#A6ACB8]">
                      Feature this promotional offer on the customer storefront hero carousel. Clicking the banner will link directly to this offer page.
                    </p>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={handleGenerateOfferBanner}
                        disabled={isGeneratingBanner}
                        className="flex items-center gap-1.5 rounded-full bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500 px-3.5 py-1.5 text-xs font-black text-[#101116] hover:brightness-110 shadow-sm transition-all disabled:opacity-50"
                      >
                        <Sparkles className="size-3.5" />
                        <span>{isGeneratingBanner ? "Generating 1600x520 Banner..." : "✨ Auto-Generate Branded Banner"}</span>
                      </button>

                      <label className="flex items-center gap-1.5 rounded-full border border-line bg-[#1A1D24] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#242833] cursor-pointer transition-colors">
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleUploadOfferBanner}
                          disabled={isUploadingBanner}
                          className="hidden"
                        />
                        <span>{isUploadingBanner ? "Uploading..." : "Upload Custom Banner"}</span>
                      </label>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-[#A6ACB8]">Banner Image Asset URL</label>
                      <input
                        type="text"
                        value={offerBannerImage}
                        onChange={(e) => setOfferBannerImage(e.target.value)}
                        placeholder="e.g. /uploads/banners/summer-deal.png or auto-generated above"
                        className="mt-1 w-full rounded border border-[#2B303D] bg-[#0E1016] px-3 py-1.5 text-xs text-white focus:border-gold focus:outline-none"
                      />
                    </div>

                    {/* Live Preview Card */}
                    {offerBannerImage && (
                      <div className="mt-2 rounded border border-[#2B303D] bg-[#0A0D14] p-2 overflow-hidden">
                        <div className="flex items-center justify-between mb-1">
                          <p className="text-[10px] font-bold text-gold uppercase tracking-wider">
                            Live Hero Carousel Slide Preview:
                          </p>
                          <span className="text-[10px] text-emerald-400 font-bold">1600 x 520 High-Res</span>
                        </div>
                        <div className="relative aspect-[16/5.2] w-full rounded overflow-hidden border border-[#232733]">
                          <Image
                            src={offerBannerImage}
                            alt="Banner preview"
                            fill
                            className="object-cover"
                            sizes="500px"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2 pt-2 border-t border-line">
                <input
                  type="checkbox"
                  id="offerIsActive"
                  checked={offerIsActive}
                  onChange={(e) => setOfferIsActive(e.target.checked)}
                  className="rounded border-line text-gold focus:ring-gold"
                />
                <label htmlFor="offerIsActive" className="text-xs font-semibold text-ink cursor-pointer">
                  Activate this offer immediately upon save
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setOfferModalOpen(false)}
                  className="rounded border border-line px-3 py-1.5 text-xs font-medium text-muted hover:text-ink"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded bg-gold px-4 py-1.5 text-xs font-bold text-ink hover:bg-gold-light disabled:opacity-50"
                >
                  {submitting ? "Saving..." : editingOffer ? "Update Offer" : "Create Offer"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: COMBO FORM */}
      {comboModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-xl rounded-lg border border-line bg-surface p-5 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <h2 className="text-base font-bold text-ink">
                {editingCombo ? "Edit Combo Bundle" : "Create Combo Bundle"}
              </h2>
              <button
                onClick={() => setComboModalOpen(false)}
                className="rounded p-1 text-muted hover:text-ink"
              >
                <X className="size-4" />
              </button>
            </div>

            <form onSubmit={handleSaveCombo} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-ink">Bundle Title *</label>
                <input
                  type="text"
                  required
                  value={comboTitle}
                  onChange={(e) => setComboTitle(e.target.value)}
                  placeholder="e.g. 3 Pure Cotton Crew Neck Tees Pack"
                  className="mt-1 w-full rounded border border-line bg-page px-3 py-1.5 text-xs text-ink focus:border-gold focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-ink">Bundle Special Price (₹) *</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={comboPriceRupees}
                    onChange={(e) => setComboPriceRupees(Number(e.target.value))}
                    className="mt-1 w-full rounded border border-line bg-page px-3 py-1.5 text-xs text-ink focus:border-gold focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink">Customer Savings (%)</label>
                  <input
                    type="number"
                    min={1}
                    max={90}
                    value={comboDiscountPercent}
                    onChange={(e) => setComboDiscountPercent(Number(e.target.value))}
                    className="mt-1 w-full rounded border border-line bg-page px-3 py-1.5 text-xs text-ink focus:border-gold focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink">Bundle Items (Minimum 2 products) *</label>
                <div className="mt-1 space-y-2 max-h-48 overflow-y-auto rounded border border-line bg-page p-2">
                  {comboItems.map((item, idx) => {
                    const selectedProd = products.find((p) => p.id === item.productId);
                    return (
                    <div key={idx} className="flex flex-wrap items-center gap-2 border-b border-line pb-2 last:border-none">
                      <select
                        value={item.productId}
                        onChange={(e) => {
                          const newProdId = e.target.value;
                          const nextProd = products.find((p) => p.id === newProdId);
                          setComboItems((prev) =>
                            prev.map((it, i) =>
                              i === idx
                                ? { ...it, productId: newProdId, variantId: nextProd?.variants[0]?.id || null }
                                : it,
                            ),
                          );
                        }}
                        className="min-w-[160px] flex-1 rounded border border-line bg-surface px-2 py-1 text-xs text-ink"
                      >
                        {products.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} (₹{Math.round(p.minPricePaise / 100)})
                          </option>
                        ))}
                      </select>

                      {selectedProd && selectedProd.variants.length > 0 && (
                        <select
                          value={item.variantId || ""}
                          onChange={(e) => {
                            const nextVarId = e.target.value || null;
                            setComboItems((prev) =>
                              prev.map((it, i) => (i === idx ? { ...it, variantId: nextVarId } : it)),
                            );
                          }}
                          className="w-36 rounded border border-line bg-surface px-2 py-1 text-xs text-ink"
                        >
                          <option value="">Default Variant</option>
                          {selectedProd.variants.map((v) => (
                            <option key={v.id} value={v.id}>
                              {[v.size, v.colorName].filter(Boolean).join(" / ") || v.sku}
                            </option>
                          ))}
                        </select>
                      )}

                      <input
                        type="number"
                        min={1}
                        max={10}
                        value={item.quantity}
                        onChange={(e) => {
                          const qty = Number(e.target.value);
                          setComboItems((prev) =>
                            prev.map((it, i) => (i === idx ? { ...it, quantity: qty } : it)),
                          );
                        }}
                        className="w-16 rounded border border-line bg-surface px-2 py-1 text-xs text-ink text-center"
                      />

                      {comboItems.length > 2 && (
                        <button
                          type="button"
                          onClick={() => setComboItems((prev) => prev.filter((_, i) => i !== idx))}
                          className="rounded p-1 text-rose-500 hover:text-rose-700"
                        >
                          <X className="size-3.5" />
                        </button>
                      )}
                    </div>
                  );
                  })}

                  <button
                    type="button"
                    onClick={() => {
                      const firstProduct = products[0];
                      if (firstProduct) {
                        setComboItems((prev) => [
                          ...prev,
                          {
                            productId: firstProduct.id,
                            variantId: firstProduct.variants[0]?.id || null,
                            quantity: 1,
                          },
                        ]);
                      }
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-gold hover:text-gold-dark mt-1"
                  >
                    <Plus className="size-3" /> Add Another Item
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-ink">Starts At *</label>
                  <input
                    type="datetime-local"
                    required
                    value={comboStartsAt}
                    onChange={(e) => setComboStartsAt(e.target.value)}
                    className="mt-1 w-full rounded border border-line bg-page px-3 py-1.5 text-xs text-ink focus:border-gold focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink">Ends At *</label>
                  <input
                    type="datetime-local"
                    required
                    value={comboEndsAt}
                    onChange={(e) => setComboEndsAt(e.target.value)}
                    className="mt-1 w-full rounded border border-line bg-page px-3 py-1.5 text-xs text-ink focus:border-gold focus:outline-none"
                  />
                </div>
              </div>

              {/* Hero Banner Carousel Promotion */}
              <div className="rounded-lg border border-gold/40 bg-[#12141B] p-3.5 space-y-3">
                <div className="flex items-center justify-between">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={comboPromoteToBanner}
                      onChange={(e) => setComboPromoteToBanner(e.target.checked)}
                      className="size-4 rounded border-line text-gold focus:ring-gold"
                    />
                    <div className="flex items-center gap-1.5">
                      <Sparkles className="size-4 text-gold" />
                      <span className="text-xs font-bold text-white">Promote as Hero Banner on Homepage Carousel</span>
                    </div>
                  </label>
                  <span className="rounded bg-gold/20 px-2 py-0.5 text-[10px] font-bold text-gold uppercase tracking-wider">
                    Homepage Hero
                  </span>
                </div>

                {comboPromoteToBanner && (
                  <div className="space-y-3 pt-2.5 border-t border-[#232733]">
                    <p className="text-[11px] text-[#A6ACB8]">
                      Feature this combo bundle prominently on the customer storefront hero carousel.
                    </p>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={handleGenerateComboBanner}
                        disabled={isGeneratingComboBanner}
                        className="flex items-center gap-1.5 rounded-full bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500 px-3.5 py-1.5 text-xs font-black text-[#101116] hover:brightness-110 shadow-sm transition-all disabled:opacity-50"
                      >
                        <Sparkles className="size-3.5" />
                        <span>{isGeneratingComboBanner ? "Generating 1600x520 Banner..." : "✨ Auto-Generate Combo Banner"}</span>
                      </button>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-[#A6ACB8]">Banner Image Asset URL</label>
                      <input
                        type="text"
                        value={comboBannerImage}
                        onChange={(e) => setComboBannerImage(e.target.value)}
                        placeholder="e.g. /uploads/banners/combo-deal.png or click Auto-Generate above"
                        className="mt-1 w-full rounded border border-[#2B303D] bg-[#0E1016] px-3 py-1.5 text-xs text-white focus:border-gold focus:outline-none"
                      />
                    </div>

                    {comboBannerImage && (
                      <div className="mt-2 rounded border border-[#2B303D] bg-[#0A0D14] p-2 overflow-hidden">
                        <div className="flex items-center justify-between mb-1">
                          <p className="text-[10px] font-bold text-gold uppercase tracking-wider">
                            Live Hero Carousel Slide Preview:
                          </p>
                          <span className="text-[10px] text-emerald-400 font-bold">1600 x 520 High-Res</span>
                        </div>
                        <div className="relative aspect-[16/5.2] w-full rounded overflow-hidden border border-[#232733]">
                          <Image
                            src={comboBannerImage}
                            alt="Combo banner preview"
                            fill
                            className="object-cover"
                            sizes="500px"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2 pt-2 border-t border-line">
                <input
                  type="checkbox"
                  id="comboIsActive"
                  checked={comboIsActive}
                  onChange={(e) => setComboIsActive(e.target.checked)}
                  className="rounded border-line text-gold focus:ring-gold"
                />
                <label htmlFor="comboIsActive" className="text-xs font-semibold text-ink cursor-pointer">
                  Activate bundle immediately
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setComboModalOpen(false)}
                  className="rounded border border-line px-3 py-1.5 text-xs font-medium text-muted hover:text-ink"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded bg-gold px-4 py-1.5 text-xs font-bold text-ink hover:bg-gold-light disabled:opacity-50"
                >
                  {submitting ? "Saving..." : editingCombo ? "Update Combo" : "Create Combo"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: COUPON FORM */}
      {couponModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-xl rounded-lg border border-line bg-surface p-5 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <h2 className="text-base font-bold text-ink">
                {editingCoupon ? "Edit Coupon Code" : "Create Coupon Code"}
              </h2>
              <button
                onClick={() => setCouponModalOpen(false)}
                className="rounded p-1 text-muted hover:text-ink"
              >
                <X className="size-4" />
              </button>
            </div>

            <form onSubmit={handleSaveCoupon} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-ink">Coupon Code *</label>
                <input
                  type="text"
                  required
                  value={couponCode}
                  onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                  placeholder="e.g. FESTIVE20"
                  className="mt-1 w-full rounded border border-line bg-page px-3 py-1.5 font-mono text-xs text-ink uppercase tracking-wider focus:border-gold focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-ink">Discount Type</label>
                  <select
                    value={couponType}
                    onChange={(e) => setCouponType(e.target.value)}
                    className="mt-1 w-full rounded border border-line bg-page px-3 py-1.5 text-xs text-ink focus:border-gold focus:outline-none"
                  >
                    <option value="PERCENT">Percentage (%)</option>
                    <option value="FLAT">Flat Rupee (₹)</option>
                  </select>
                </div>

                {couponType === "PERCENT" ? (
                  <div>
                    <label className="block text-xs font-semibold text-ink">Percentage Off (%) *</label>
                    <input
                      type="number"
                      min={1}
                      max={99}
                      required
                      value={couponValuePercent}
                      onChange={(e) => setCouponValuePercent(Number(e.target.value))}
                      className="mt-1 w-full rounded border border-line bg-page px-3 py-1.5 text-xs text-ink focus:border-gold focus:outline-none"
                    />
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-semibold text-ink">Flat Off (₹) *</label>
                    <input
                      type="number"
                      min={1}
                      required
                      value={couponValueRupees}
                      onChange={(e) => setCouponValueRupees(Number(e.target.value))}
                      className="mt-1 w-full rounded border border-line bg-page px-3 py-1.5 text-xs text-ink focus:border-gold focus:outline-none"
                    />
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-ink">Min Cart Spend (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={couponMinCartRupees}
                    onChange={(e) => setCouponMinCartRupees(Number(e.target.value))}
                    placeholder="e.g. 500"
                    className="mt-1 w-full rounded border border-line bg-page px-3 py-1.5 text-xs text-ink focus:border-gold focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink">Max Uses Limit</label>
                  <input
                    type="number"
                    min={1}
                    value={couponMaxUses}
                    onChange={(e) => setCouponMaxUses(Number(e.target.value))}
                    placeholder="e.g. 500"
                    className="mt-1 w-full rounded border border-line bg-page px-3 py-1.5 text-xs text-ink focus:border-gold focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-ink">Starts At *</label>
                  <input
                    type="datetime-local"
                    required
                    value={couponStartsAt}
                    onChange={(e) => setCouponStartsAt(e.target.value)}
                    className="mt-1 w-full rounded border border-line bg-page px-3 py-1.5 text-xs text-ink focus:border-gold focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink">Ends At *</label>
                  <input
                    type="datetime-local"
                    required
                    value={couponEndsAt}
                    onChange={(e) => setCouponEndsAt(e.target.value)}
                    className="mt-1 w-full rounded border border-line bg-page px-3 py-1.5 text-xs text-ink focus:border-gold focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2 pt-2 border-t border-line">
                <input
                  type="checkbox"
                  id="couponIsActive"
                  checked={couponIsActive}
                  onChange={(e) => setCouponIsActive(e.target.checked)}
                  className="rounded border-line text-gold focus:ring-gold"
                />
                <label htmlFor="couponIsActive" className="text-xs font-semibold text-ink cursor-pointer">
                  Activate coupon immediately
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setCouponModalOpen(false)}
                  className="rounded border border-line px-3 py-1.5 text-xs font-medium text-muted hover:text-ink"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded bg-gold px-4 py-1.5 text-xs font-bold text-ink hover:bg-gold-light disabled:opacity-50"
                >
                  {submitting ? "Saving..." : editingCoupon ? "Update Coupon" : "Create Coupon"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirmation Dialog */}
      <ConfirmDialog
        isOpen={deleteConfirmOpen}
        title={`Delete ${deleteTarget?.type.toUpperCase()}?`}
        message={`Are you sure you want to delete "${deleteTarget?.title}"? This promotional rule will be immediately deactivated.`}
        confirmLabel="Delete"
        isDestructive
        onConfirm={handleDeleteConfirm}
        onCancel={() => {
          setDeleteConfirmOpen(false);
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}
