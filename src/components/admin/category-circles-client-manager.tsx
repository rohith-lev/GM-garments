"use client";

import * as React from "react";
import Link from "next/link";
import Image from "next/image";
import {
  Plus,
  Edit2,
  Trash2,
  Eye,
  EyeOff,
  Copy,
  ArrowUp,
  ArrowDown,
  Upload,
  X,
  CircleDot,
  ImageIcon,
  Sparkles,
  ExternalLink,
} from "lucide-react";
import { useToast } from "@/components/ui/toast";
import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { cn } from "@/lib/utils/cn";

export interface CategoryCircleItem {
  id: string;
  name: string;
  href: string;
  imageUrl: string;
  subtitle: string | null;
  badge: string | null;
  isOffer: boolean;
  position: number;
  priority: number;
  isActive: boolean;
  createdAt: string | Date;
}

export interface CategoryOption {
  id: string;
  name: string;
  slug: string;
}

interface Props {
  initialItems: CategoryCircleItem[];
  categories: CategoryOption[];
}

export function CategoryCirclesClientManager({ initialItems, categories }: Props) {
  const { toast } = useToast();
  const [items, setItems] = React.useState<CategoryCircleItem[]>(initialItems);
  const [modalOpen, setModalOpen] = React.useState(false);
  const [editingItem, setEditingItem] = React.useState<CategoryCircleItem | null>(null);
  const [submitting, setSubmitting] = React.useState(false);
  const [deleteTargetId, setDeleteTargetId] = React.useState<string | null>(null);
  const [deleting, setDeleting] = React.useState(false);
  const [isUploading, setIsUploading] = React.useState(false);

  // Form State
  const [formName, setFormName] = React.useState("");
  const [formHref, setFormHref] = React.useState("/products");
  const [formImageUrl, setFormImageUrl] = React.useState("/brand/gm-logo-transparent.png");
  const [formSubtitle, setFormSubtitle] = React.useState("");
  const [formBadge, setFormBadge] = React.useState("");
  const [formIsOffer, setFormIsOffer] = React.useState(false);
  const [formPriority, setFormPriority] = React.useState(0);
  const [formIsActive, setFormIsActive] = React.useState(true);
  const [formErrors, setFormErrors] = React.useState<Record<string, string>>({});

  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const refreshItems = async () => {
    try {
      const res = await fetch("/api/admin/category-circles");
      if (!res.ok) throw new Error("Failed to fetch circles");
      const data = await res.json();
      if (data.ok && Array.isArray(data.data.items)) {
        setItems(data.data.items);
      }
    } catch (err: any) {
      toast({ title: err.message || "Failed to refresh", variant: "error" });
    }
  };

  const openCreateModal = () => {
    setEditingItem(null);
    setFormName("");
    setFormHref(categories[0] ? `/products?category=${categories[0].slug}` : "/products");
    setFormImageUrl("/brand/gm-logo-transparent.png");
    setFormSubtitle("");
    setFormBadge("");
    setFormIsOffer(false);
    setFormPriority(items.length > 0 ? Math.max(...items.map((i) => i.priority)) + 1 : 10);
    setFormIsActive(true);
    setFormErrors({});
    setModalOpen(true);
  };

  const openEditModal = (item: CategoryCircleItem) => {
    setEditingItem(item);
    setFormName(item.name);
    setFormHref(item.href);
    setFormImageUrl(item.imageUrl);
    setFormSubtitle(item.subtitle || "");
    setFormBadge(item.badge || "");
    setFormIsOffer(item.isOffer);
    setFormPriority(item.priority);
    setFormIsActive(item.isActive);
    setFormErrors({});
    setModalOpen(true);
  };

  const handleDuplicate = async (item: CategoryCircleItem) => {
    try {
      const payload = {
        name: `${item.name} (Copy)`,
        href: item.href,
        imageUrl: item.imageUrl,
        subtitle: item.subtitle,
        badge: item.badge,
        isOffer: item.isOffer,
        priority: item.priority + 1,
        isActive: false,
      };

      const res = await fetch("/api/admin/category-circles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) throw new Error("Failed to duplicate circle");
      toast({ title: "Category circle duplicated as draft", variant: "success" });
      await refreshItems();
    } catch (err: any) {
      toast({ title: err.message || "Duplicate failed", variant: "error" });
    }
  };

  const handleToggleActive = async (item: CategoryCircleItem) => {
    try {
      const res = await fetch(`/api/admin/category-circles/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !item.isActive }),
      });

      if (!res.ok) throw new Error("Status update failed");
      toast({
        title: `Circle ${!item.isActive ? "activated" : "deactivated"}`,
        variant: "success",
      });
      await refreshItems();
    } catch (err: any) {
      toast({ title: err.message || "Failed to update status", variant: "error" });
    }
  };

  const handleMoveOrder = async (index: number, direction: "up" | "down") => {
    const targetIdx = direction === "up" ? index - 1 : index + 1;
    if (targetIdx < 0 || targetIdx >= items.length) return;

    const swapped = [...items];
    const [moved] = swapped.splice(index, 1);
    if (!moved) return;
    swapped.splice(targetIdx, 0, moved);

    const reordered = swapped.map((item, idx) => ({
      id: item.id,
      priority: (swapped.length - idx) * 10,
    }));

    try {
      const res = await fetch("/api/admin/category-circles/reorder", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: reordered }),
      });

      if (!res.ok) throw new Error("Reorder failed");
      await refreshItems();
    } catch (err: any) {
      toast({ title: err.message || "Reorder failed", variant: "error" });
    }
  };

  const handleDelete = async () => {
    if (!deleteTargetId) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/admin/category-circles/${deleteTargetId}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Delete failed");
      toast({ title: "Category circle deleted", variant: "success" });
      setDeleteTargetId(null);
      await refreshItems();
    } catch (err: any) {
      toast({ title: err.message || "Failed to delete", variant: "error" });
    } finally {
      setDeleting(false);
    }
  };

  const handleFileUpload = async (file: File) => {
    setIsUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("altText", `${formName || "Category Circle"} icon`);

      const res = await fetch("/api/admin/uploads", {
        method: "POST",
        body: fd,
      });

      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error?.message || "Upload failed");

      const uploadedUrl = data.data.url || data.data.secureUrl || data.data.publicId;
      if (!uploadedUrl) throw new Error("Upload did not return an image URL");

      setFormImageUrl(uploadedUrl);
      toast({ title: "Circle image uploaded successfully", variant: "success" });
    } catch (err: any) {
      toast({ title: err.message || "Upload failed", variant: "error" });
    } finally {
      setIsUploading(false);
    }
  };

  const handleSubmitModal = async (e: React.FormEvent) => {
    e.preventDefault();
    const errors: Record<string, string> = {};

    if (!formName.trim() || formName.trim().length < 2) {
      errors.name = "Name must be at least 2 characters.";
    }
    if (!formHref.trim()) errors.href = "Target URL required.";
    if (!formImageUrl.trim()) errors.imageUrl = "Image URL / path required.";

    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        name: formName.trim(),
        href: formHref.trim(),
        imageUrl: formImageUrl.trim(),
        subtitle: formSubtitle.trim() || null,
        badge: formBadge.trim() || null,
        isOffer: formIsOffer,
        priority: Number(formPriority) || 0,
        isActive: formIsActive,
      };

      if (editingItem) {
        const res = await fetch(`/api/admin/category-circles/${editingItem.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (!res.ok) throw new Error("Failed to update category circle");
        toast({ title: "Category circle updated", variant: "success" });
      } else {
        const res = await fetch("/api/admin/category-circles", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (!res.ok) throw new Error("Failed to create category circle");
        toast({ title: "Category circle created", variant: "success" });
      }

      setModalOpen(false);
      await refreshItems();
    } catch (err: any) {
      toast({ title: err.message || "Failed to save circle", variant: "error" });
    } finally {
      setSubmitting(false);
    }
  };

  const totalCount = items.length;
  const activeCount = items.filter((i) => i.isActive).length;
  const offerCount = items.filter((i) => i.isOffer).length;
  const badgeCount = items.filter((i) => Boolean(i.badge)).length;

  return (
    <div className="space-y-6">
      {/* ─── Header & Tab Switcher ────────────────────────────────────────── */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-line pb-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-black text-ink tracking-tight font-serif">
              Storefront Navigation
            </h1>
            <span className="rounded-full bg-gold/15 px-2.5 py-0.5 text-xs font-bold text-gold-dark border border-gold/30">
              Flipkart Style
            </span>
          </div>
          <p className="text-xs text-muted mt-1">
            Manage the visual category discovery circles strip located directly above the storefront hero carousel.
          </p>
        </div>

        {/* Tab Navigation Pill Bar */}
        <div className="flex items-center gap-2">
          <div className="inline-flex items-center rounded-lg border border-line bg-surface p-1 shadow-2xs">
            <Link
              href="/admin/banners"
              className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold text-muted hover:text-ink transition-colors"
            >
              <ImageIcon className="size-3.5" />
              <span>Hero Banners</span>
            </Link>
            <div className="inline-flex items-center gap-1.5 rounded-md bg-page px-3 py-1.5 text-xs font-bold text-ink shadow-xs border border-line/60">
              <CircleDot className="size-3.5 text-gold-dark" />
              <span>Category Circles</span>
            </div>
          </div>

          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-primary px-4 text-xs font-bold text-charcoal hover:bg-primary-dark transition-colors shadow-xs cursor-pointer"
          >
            <Plus className="size-4" />
            <span>Add Circle</span>
          </button>
        </div>
      </div>

      {/* ─── Metric Cards ─────────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-line bg-surface p-4 shadow-2xs">
          <p className="text-xs font-medium text-muted">Total Circles</p>
          <p className="mt-1 text-2xl font-black text-ink">{totalCount}</p>
          <p className="mt-0.5 text-[11px] text-muted">Curated navigation bubbles</p>
        </div>
        <div className="rounded-xl border border-line bg-surface p-4 shadow-2xs">
          <p className="text-xs font-medium text-muted">Active in Storefront</p>
          <p className="mt-1 text-2xl font-black text-success">{activeCount}</p>
          <p className="mt-0.5 text-[11px] text-muted">Live on homepage strip</p>
        </div>
        <div className="rounded-xl border border-line bg-surface p-4 shadow-2xs">
          <p className="text-xs font-medium text-muted">Promotional Highlights</p>
          <p className="mt-1 text-2xl font-black text-gold-dark">{offerCount}</p>
          <p className="mt-0.5 text-[11px] text-muted">Radiant gold halo ring</p>
        </div>
        <div className="rounded-xl border border-line bg-surface p-4 shadow-2xs">
          <p className="text-xs font-medium text-muted">Eye-Catcher Badges</p>
          <p className="mt-1 text-2xl font-black text-ink">{badgeCount}</p>
          <p className="mt-0.5 text-[11px] text-muted">HOT, Trending, SAVE</p>
        </div>
      </div>

      {/* ─── Live Strip Simulator ─────────────────────────────────────────── */}
      <div className="rounded-xl border border-line bg-page p-4 space-y-2 shadow-2xs">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-bold text-ink">
            <Sparkles className="size-3.5 text-gold" />
            <span>Live Storefront Preview</span>
          </div>
          <span className="text-[11px] text-muted">Horizontal smooth scroll view</span>
        </div>

        <div className="flex items-start gap-4 overflow-x-auto py-2.5 px-2 bg-surface rounded-xl border border-line [scrollbar-width:none]">
          {items
            .filter((i) => i.isActive)
            .map((item) => (
              <div key={item.id} className="flex flex-col items-center shrink-0 text-center select-none">
                <div
                  className={cn(
                    "relative size-14 rounded-full p-0.5 flex items-center justify-center shadow-xs transition-all",
                    item.isOffer
                      ? "bg-gradient-to-tr from-amber-400 via-yellow-200 to-amber-500"
                      : "bg-gradient-to-b from-white to-[#F2F4F7] border border-[#E5E7EB]"
                  )}
                >
                  <div className="relative size-full rounded-full overflow-hidden bg-white">
                    <Image
                      src={item.imageUrl}
                      alt={item.name}
                      fill
                      className={cn("object-cover", item.isOffer && "p-1 object-contain")}
                      sizes="56px"
                    />
                  </div>
                  {item.badge && (
                    <span
                      className={cn(
                        "absolute -top-1 -right-1 text-[8px] font-black px-1.5 py-0.5 rounded-full leading-none uppercase",
                        item.isOffer
                          ? "bg-gradient-to-r from-red-600 to-amber-600 text-white"
                          : "bg-[#14161C] text-[#F3C242] border border-gold/40"
                      )}
                    >
                      {item.badge}
                    </span>
                  )}
                </div>
                <span className="mt-1 text-[10px] font-bold text-ink truncate max-w-[68px]">
                  {item.name}
                </span>
                {item.subtitle && (
                  <span
                    className={cn(
                      "text-[9px] font-bold truncate max-w-[68px]",
                      item.isOffer ? "text-amber-700 font-black" : "text-emerald-700"
                    )}
                  >
                    {item.subtitle}
                  </span>
                )}
              </div>
            ))}
        </div>
      </div>

      {/* ─── Circles Data Table ───────────────────────────────────────────── */}
      <div className="rounded-xl border border-line bg-surface shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-ink">
            <thead className="border-b border-line bg-page text-[11px] font-bold text-muted uppercase tracking-wider">
              <tr>
                <th className="py-3 px-3 w-16 text-center">Order</th>
                <th className="py-3 px-3 w-20 text-center">Circle</th>
                <th className="py-3 px-4">Name &amp; Subtitle</th>
                <th className="py-3 px-4">Target Route / Category</th>
                <th className="py-3 px-3 text-center">Style &amp; Badge</th>
                <th className="py-3 px-3 text-center">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {items.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-muted">
                    No category circles created yet. Click "Add Circle" to start.
                  </td>
                </tr>
              ) : (
                items.map((item, index) => (
                  <tr key={item.id} className="hover:bg-page/50 transition-colors">
                    {/* Order Controls */}
                    <td className="py-3 px-3 text-center">
                      <div className="inline-flex items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => handleMoveOrder(index, "up")}
                          disabled={index === 0}
                          className="size-6 inline-flex items-center justify-center rounded border border-line bg-surface text-muted hover:text-ink disabled:opacity-30 cursor-pointer"
                          title="Move up"
                        >
                          <ArrowUp className="size-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMoveOrder(index, "down")}
                          disabled={index === items.length - 1}
                          className="size-6 inline-flex items-center justify-center rounded border border-line bg-surface text-muted hover:text-ink disabled:opacity-30 cursor-pointer"
                          title="Move down"
                        >
                          <ArrowDown className="size-3" />
                        </button>
                      </div>
                    </td>

                    {/* Circle Avatar */}
                    <td className="py-3 px-3 text-center">
                      <div className="flex justify-center">
                        <div
                          className={cn(
                            "relative size-11 rounded-full p-0.5 shadow-2xs",
                            item.isOffer
                              ? "bg-gradient-to-tr from-amber-400 via-yellow-200 to-amber-500"
                              : "border border-line bg-page"
                          )}
                        >
                          <div className="relative size-full rounded-full overflow-hidden bg-white">
                            <Image
                              src={item.imageUrl}
                              alt={item.name}
                              fill
                              className={cn("object-cover", item.isOffer && "p-0.5 object-contain")}
                              sizes="44px"
                            />
                          </div>
                          {item.badge && (
                            <span className="absolute -top-1 -right-1 text-[7px] font-black px-1 rounded-full bg-charcoal text-gold leading-tight">
                              {item.badge}
                            </span>
                          )}
                        </div>
                      </div>
                    </td>

                    {/* Name & Subtitle */}
                    <td className="py-3 px-4">
                      <p className="font-bold text-ink">{item.name}</p>
                      {item.subtitle ? (
                        <p
                          className={cn(
                            "text-[11px] font-semibold mt-0.5",
                            item.isOffer ? "text-amber-700" : "text-emerald-700"
                          )}
                        >
                          {item.subtitle}
                        </p>
                      ) : (
                        <span className="text-[11px] text-muted">—</span>
                      )}
                    </td>

                    {/* Target Route */}
                    <td className="py-3 px-4 font-mono text-[11px] text-muted">
                      <a
                        href={item.href}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 hover:text-ink hover:underline"
                      >
                        <span className="truncate max-w-[220px]">{item.href}</span>
                        <ExternalLink className="size-3 shrink-0" />
                      </a>
                    </td>

                    {/* Styling Tags */}
                    <td className="py-3 px-3 text-center">
                      <div className="flex flex-col items-center gap-1">
                        {item.isOffer ? (
                          <span className="rounded bg-amber-100 text-amber-800 border border-amber-300 px-1.5 py-0.5 text-[9px] font-bold">
                            Gold Ring Halo
                          </span>
                        ) : (
                          <span className="text-[10px] text-muted">Standard</span>
                        )}
                        {item.badge && (
                          <span className="rounded bg-charcoal text-gold border border-gold/40 px-1.5 py-0.5 text-[9px] font-bold">
                            Badge: {item.badge}
                          </span>
                        )}
                      </div>
                    </td>

                    {/* Active Status */}
                    <td className="py-3 px-3 text-center">
                      <span
                        className={cn(
                          "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold",
                          item.isActive
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            : "bg-gray-100 text-gray-600 border border-gray-200"
                        )}
                      >
                        <span className={cn("size-1.5 rounded-full", item.isActive ? "bg-emerald-500" : "bg-gray-400")} />
                        <span>{item.isActive ? "Active" : "Hidden"}</span>
                      </span>
                    </td>

                    {/* Actions */}
                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => handleToggleActive(item)}
                          title={item.isActive ? "Hide from storefront" : "Show in storefront"}
                          className="size-7 inline-flex items-center justify-center rounded text-muted hover:text-ink hover:bg-page cursor-pointer"
                        >
                          {item.isActive ? <Eye className="size-3.5 text-success" /> : <EyeOff className="size-3.5 text-muted" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDuplicate(item)}
                          title="Duplicate circle"
                          className="size-7 inline-flex items-center justify-center rounded text-muted hover:text-ink hover:bg-page cursor-pointer"
                        >
                          <Copy className="size-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(item)}
                          title="Edit circle"
                          className="size-7 inline-flex items-center justify-center rounded text-muted hover:text-ink hover:bg-page cursor-pointer"
                        >
                          <Edit2 className="size-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTargetId(item.id)}
                          title="Delete"
                          className="size-7 inline-flex items-center justify-center rounded text-muted hover:text-danger hover:bg-red-50 cursor-pointer"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Hidden File Input for Image Upload */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleFileUpload(file);
          e.target.value = "";
        }}
      />

      {/* ─── Create / Edit Modal ─────────────────────────────────────────── */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 overflow-y-auto backdrop-blur-xs">
          <div className="w-full max-w-xl rounded-2xl border border-line bg-surface p-6 shadow-2xl space-y-4 my-8">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <div className="flex items-center gap-2">
                <span className="size-2 rounded-full bg-gold" />
                <h2 className="text-base font-bold text-ink">
                  {editingItem ? `Edit Circle: ${editingItem.name}` : "Create Category Circle"}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-muted hover:text-ink cursor-pointer"
              >
                <X className="size-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitModal} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {/* Circle Name */}
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-ink mb-1">
                    Circle Label / Category Name <span className="text-danger">*</span>
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Men's Fashion, Yoga Mats, Activewear"
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    className="min-h-9 w-full rounded border border-line bg-page px-3 text-xs text-ink focus:border-gold focus:outline-hidden"
                  />
                  {formErrors.name && <p className="text-[11px] text-danger mt-1">{formErrors.name}</p>}
                </div>

                {/* Target Link */}
                <div className="sm:col-span-2">
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-semibold text-ink">
                      Target Link Route <span className="text-danger">*</span>
                    </label>
                    <div className="flex items-center gap-1 text-[10px] text-muted">
                      <span>Quick Select:</span>
                      <select
                        onChange={(e) => setFormHref(e.target.value)}
                        value={formHref}
                        className="rounded border border-line bg-page px-2 py-0.5 text-[10px] text-ink"
                      >
                        <option value="/offers">Top Offers Page (/offers)</option>
                        <option value="/offers#combos">Combo Deals (/offers#combos)</option>
                        <option value="/products">All Products (/products)</option>
                        {categories.map((c) => (
                          <option key={c.id} value={`/products?category=${c.slug}`}>
                            {c.name} (/products?category={c.slug})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <input
                    type="text"
                    placeholder="/products?category=... or /offers"
                    value={formHref}
                    onChange={(e) => setFormHref(e.target.value)}
                    className="min-h-9 w-full rounded border border-line bg-page px-3 text-xs text-ink font-mono focus:border-gold focus:outline-hidden"
                  />
                  {formErrors.href && <p className="text-[11px] text-danger mt-1">{formErrors.href}</p>}
                </div>

                {/* Image URL & Upload */}
                <div className="sm:col-span-2">
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-semibold text-ink">
                      Circle Image (Square / PNG) <span className="text-danger">*</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={isUploading}
                      className="inline-flex items-center gap-1 rounded bg-page border border-line px-2 py-0.5 text-[10px] font-bold text-ink hover:border-gold hover:text-gold-dark transition-colors cursor-pointer"
                    >
                      <Upload className="size-3" />
                      <span>{isUploading ? "Uploading..." : "Upload File"}</span>
                    </button>
                  </div>
                  <input
                    type="text"
                    placeholder="/api/images/... or /brand/... or image URL"
                    value={formImageUrl}
                    onChange={(e) => setFormImageUrl(e.target.value)}
                    className="min-h-9 w-full rounded border border-line bg-page px-3 text-xs text-ink font-mono focus:border-gold focus:outline-hidden"
                  />
                  {formErrors.imageUrl && <p className="text-[11px] text-danger mt-1">{formErrors.imageUrl}</p>}

                  {/* Image Presets */}
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[10px] text-muted">
                    <span>Presets:</span>
                    <button
                      type="button"
                      onClick={() => setFormImageUrl("/brand/gm-logo-transparent.png")}
                      className="rounded bg-page px-1.5 py-0.5 hover:text-ink border border-line cursor-pointer"
                    >
                      GM Crest
                    </button>
                    <button
                      type="button"
                      onClick={() => setFormImageUrl("/api/images/img_prod_gm_0001_1")}
                      className="rounded bg-page px-1.5 py-0.5 hover:text-ink border border-line cursor-pointer"
                    >
                      T-Shirt
                    </button>
                    <button
                      type="button"
                      onClick={() => setFormImageUrl("/api/images/img_prod_gm_0006_1")}
                      className="rounded bg-page px-1.5 py-0.5 hover:text-ink border border-line cursor-pointer"
                    >
                      Activewear
                    </button>
                    <button
                      type="button"
                      onClick={() => setFormImageUrl("/api/images/img_prod_gm_0005_1")}
                      className="rounded bg-page px-1.5 py-0.5 hover:text-ink border border-line cursor-pointer"
                    >
                      Yoga Mat
                    </button>
                  </div>
                </div>

                {/* Subtitle / Price anchor */}
                <div>
                  <label className="block text-xs font-semibold text-ink mb-1">
                    Subtitle / Price Callout
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. From ₹299, Up to 70% Off"
                    value={formSubtitle}
                    onChange={(e) => setFormSubtitle(e.target.value)}
                    className="min-h-9 w-full rounded border border-line bg-page px-3 text-xs text-ink focus:border-gold focus:outline-hidden"
                  />
                </div>

                {/* Eye-catcher Badge */}
                <div>
                  <label className="block text-xs font-semibold text-ink mb-1">
                    Promotional Badge (Optional)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. HOT, TRENDING, SAVE"
                    value={formBadge}
                    onChange={(e) => setFormBadge(e.target.value)}
                    className="min-h-9 w-full rounded border border-line bg-page px-3 text-xs text-ink uppercase focus:border-gold focus:outline-hidden"
                  />
                </div>

                {/* Priority */}
                <div>
                  <label className="block text-xs font-semibold text-ink mb-1">Priority Order</label>
                  <input
                    type="number"
                    value={formPriority}
                    onChange={(e) => setFormPriority(Number(e.target.value))}
                    className="min-h-9 w-full rounded border border-line bg-page px-3 text-xs text-ink font-bold focus:border-gold focus:outline-hidden"
                  />
                </div>

                {/* Toggles */}
                <div className="flex flex-col justify-end space-y-2">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formIsOffer}
                      onChange={(e) => setFormIsOffer(e.target.checked)}
                      className="size-4 accent-gold"
                    />
                    <span className="text-xs font-semibold text-ink">
                      Highlight as Offer (Radiant Gold Halo)
                    </span>
                  </label>

                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formIsActive}
                      onChange={(e) => setFormIsActive(e.target.checked)}
                      className="size-4 accent-gold"
                    />
                    <span className="text-xs font-semibold text-ink">Active in Storefront</span>
                  </label>
                </div>
              </div>

              {/* Live Modal Preview */}
              <div className="rounded-xl border border-line bg-page p-3 flex items-center justify-between">
                <span className="text-xs font-bold text-muted">Preview in Strip:</span>
                <div className="flex flex-col items-center text-center">
                  <div
                    className={cn(
                      "relative size-14 rounded-full p-0.5 flex items-center justify-center shadow-xs",
                      formIsOffer
                        ? "bg-gradient-to-tr from-amber-400 via-yellow-200 to-amber-500"
                        : "bg-gradient-to-b from-white to-[#F2F4F7] border border-[#E5E7EB]"
                    )}
                  >
                    <div className="relative size-full rounded-full overflow-hidden bg-white">
                      <Image
                        src={formImageUrl || "/brand/gm-logo-transparent.png"}
                        alt={formName || "Preview"}
                        fill
                        className={cn("object-cover", formIsOffer && "p-1 object-contain")}
                        sizes="56px"
                      />
                    </div>
                    {formBadge && (
                      <span
                        className={cn(
                          "absolute -top-1 -right-1 text-[8px] font-black px-1.5 py-0.5 rounded-full leading-none uppercase",
                          formIsOffer
                            ? "bg-gradient-to-r from-red-600 to-amber-600 text-white"
                            : "bg-[#14161C] text-[#F3C242] border border-gold/40"
                        )}
                      >
                        {formBadge}
                      </span>
                    )}
                  </div>
                  <span className="mt-1 text-[10px] font-bold text-ink max-w-[80px] truncate">
                    {formName || "Circle Label"}
                  </span>
                  {formSubtitle && (
                    <span
                      className={cn(
                        "text-[9px] font-bold max-w-[80px] truncate",
                        formIsOffer ? "text-amber-700 font-black" : "text-emerald-700"
                      )}
                    >
                      {formSubtitle}
                    </span>
                  )}
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex justify-end gap-2 border-t border-line pt-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="min-h-9 rounded-full border border-line bg-page px-4 text-xs font-semibold text-muted hover:text-ink cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="min-h-9 rounded-full bg-primary px-6 text-xs font-bold text-charcoal hover:bg-primary-dark transition-colors disabled:opacity-50 cursor-pointer shadow-xs"
                >
                  {submitting ? "Saving..." : editingItem ? "Save Changes" : "Create Circle"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation */}
      <ConfirmDialog
        isOpen={Boolean(deleteTargetId)}
        title="Delete Category Circle"
        message="Are you sure you want to delete this category circle? It will be immediately removed from the storefront discovery strip."
        confirmLabel={deleting ? "Deleting..." : "Delete Circle"}
        isLoading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTargetId(null)}
      />
    </div>
  );
}
