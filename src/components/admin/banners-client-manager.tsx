"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Plus,
  Edit2,
  Trash2,
  Copy,
  ArrowUp,
  ArrowDown,
  Calendar,
  Clock,
  Eye,
  EyeOff,
  RefreshCw,
  X,
  Upload,
  Monitor,
  Smartphone,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  FolderOpen,
  CircleDot,
  ImageIcon,
} from "lucide-react";
import { useToast } from "@/components/ui/toast";
import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { StatusBadge } from "@/components/admin/status-badge";
import { resolveBannerImageUrl } from "@/lib/banners/banner-utils";

export type BannerItem = {
  id: string;
  title: string;
  placement: string;
  desktopImagePublicId: string | null;
  mobileImagePublicId: string | null;
  altText: string;
  linkType: string;
  linkUrl: string | null;
  startsAt: string | null;
  endsAt: string | null;
  priority: number;
  isActive: boolean;
};

type CategoryOption = { id: string; name: string; slug: string };

export function BannersClientManager({
  initialBanners,
  categories,
}: {
  initialBanners: BannerItem[];
  categories: CategoryOption[];
}) {
  const { toast } = useToast();
  const [banners, setBanners] = React.useState<BannerItem[]>(initialBanners);
  const [loading, setLoading] = React.useState(false);

  // Modal State
  const [modalOpen, setModalOpen] = React.useState(false);
  const [editingBanner, setEditingBanner] = React.useState<BannerItem | null>(null);

  // Form Fields
  const [formTitle, setFormTitle] = React.useState("");
  const [formPlacement, setFormPlacement] = React.useState("HOME_HERO");
  const [formDesktopImage, setFormDesktopImage] = React.useState("");
  const [formMobileImage, setFormMobileImage] = React.useState("");
  const [formAltText, setFormAltText] = React.useState("");
  const [formLinkType, setFormLinkType] = React.useState<"category" | "product" | "offer" | "external">("category");
  const [formLinkUrl, setFormLinkUrl] = React.useState("/products?category=men");
  const [formStartsAt, setFormStartsAt] = React.useState("");
  const [formEndsAt, setFormEndsAt] = React.useState("");
  const [formPriority, setFormPriority] = React.useState(0);
  const [formIsActive, setFormIsActive] = React.useState(true);
  const [formErrors, setFormErrors] = React.useState<Record<string, string>>({});
  const [submitting, setSubmitting] = React.useState(false);

  // Upload & Generator State
  const [isUploadingDesktop, setIsUploadingDesktop] = React.useState(false);
  const [isUploadingMobile, setIsUploadingMobile] = React.useState(false);
  const [isGenerating, setIsGenerating] = React.useState(false);

  const desktopFileInputRef = React.useRef<HTMLInputElement>(null);
  const mobileFileInputRef = React.useRef<HTMLInputElement>(null);

  // Preview Mode
  const [previewTab, setPreviewTab] = React.useState<"desktop" | "mobile">("desktop");

  // Delete State
  const [deleteTargetId, setDeleteTargetId] = React.useState<string | null>(null);
  const [deleting, setDeleting] = React.useState(false);

  const refreshBanners = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/banners");
      const json = await res.json();
      if (json.ok) {
        setBanners(json.data.banners);
      }
    } catch {
      toast({ title: "Failed to reload banners", variant: "error" });
    } finally {
      setLoading(false);
    }
  };

  const getComputedStatus = (b: BannerItem): "LIVE" | "SCHEDULED" | "EXPIRED" | "INACTIVE" => {
    if (!b.isActive) return "INACTIVE";
    const now = Date.now();
    const start = b.startsAt ? new Date(b.startsAt).getTime() : 0;
    const end = b.endsAt ? new Date(b.endsAt).getTime() : Infinity;
    if (now < start) return "SCHEDULED";
    if (now > end) return "EXPIRED";
    return "LIVE";
  };

  const toLocalDateTimeInput = (iso?: string | null): string => {
    if (!iso) return "";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    const offsetMs = d.getTimezoneOffset() * 60_000;
    return new Date(d.getTime() - offsetMs).toISOString().slice(0, 16);
  };

  const openCreateModal = () => {
    setEditingBanner(null);
    setFormTitle("");
    setFormPlacement("HOME_HERO");
    setFormDesktopImage("/placeholder-hero.svg");
    setFormMobileImage("/placeholder-hero.svg");
    setFormAltText("GM Garments banner");
    setFormLinkType("category");
    setFormLinkUrl(categories[0] ? `/products?category=${categories[0].slug}` : "/products");

    const now = new Date();
    const plus30Days = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
    setFormStartsAt(toLocalDateTimeInput(now.toISOString()));
    setFormEndsAt(toLocalDateTimeInput(plus30Days.toISOString()));
    setFormPriority(banners.length);
    setFormIsActive(true);
    setFormErrors({});
    setModalOpen(true);
  };

  const openEditModal = (b: BannerItem) => {
    setEditingBanner(b);
    setFormTitle(b.title);
    setFormPlacement(b.placement);
    setFormDesktopImage(b.desktopImagePublicId || "/placeholder-hero.svg");
    setFormMobileImage(b.mobileImagePublicId || "/placeholder-hero.svg");
    setFormAltText(b.altText);
    setFormLinkType(b.linkType as any);
    setFormLinkUrl(b.linkUrl || "");
    setFormStartsAt(toLocalDateTimeInput(b.startsAt));
    setFormEndsAt(toLocalDateTimeInput(b.endsAt));
    setFormPriority(b.priority);
    setFormIsActive(b.isActive);
    setFormErrors({});
    setModalOpen(true);
  };

  const handleDuplicate = async (b: BannerItem) => {
    try {
      const payload = {
        title: `${b.title} (Copy)`,
        placement: b.placement,
        desktopImagePublicId: b.desktopImagePublicId,
        mobileImagePublicId: b.mobileImagePublicId,
        altText: b.altText,
        linkType: b.linkType,
        linkUrl: b.linkUrl,
        startsAt: new Date(),
        endsAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        priority: b.priority + 1,
        isActive: false, // created as draft/inactive
      };

      const res = await fetch("/api/admin/banners", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) throw new Error("Failed to duplicate banner");
      toast({ title: "Banner duplicated as draft", variant: "success" });
      await refreshBanners();
    } catch (err: any) {
      toast({ title: err.message || "Failed to duplicate", variant: "error" });
    }
  };

  const handleToggleActive = async (b: BannerItem) => {
    try {
      const res = await fetch(`/api/admin/banners/${b.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !b.isActive }),
      });

      if (!res.ok) throw new Error("Status update failed");
      toast({ title: `Banner ${!b.isActive ? "activated" : "deactivated"}`, variant: "success" });
      await refreshBanners();
    } catch (err: any) {
      toast({ title: err.message || "Failed to update", variant: "error" });
    }
  };

  const handleMoveOrder = async (index: number, direction: "up" | "down") => {
    const targetIdx = direction === "up" ? index - 1 : index + 1;
    if (targetIdx < 0 || targetIdx >= banners.length) return;

    const swapped = [...banners];
    const [moved] = swapped.splice(index, 1);
    if (!moved) return;
    swapped.splice(targetIdx, 0, moved);

    const reordered = swapped.map((item, idx) => ({
      id: item.id,
      priority: idx,
    }));

    try {
      const res = await fetch("/api/admin/banners/reorder", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: reordered }),
      });

      if (!res.ok) throw new Error("Reorder failed");
      await refreshBanners();
    } catch (err: any) {
      toast({ title: err.message || "Reorder failed", variant: "error" });
    }
  };

  const handleDelete = async () => {
    if (!deleteTargetId) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/admin/banners/${deleteTargetId}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Delete failed");
      toast({ title: "Banner deleted", variant: "success" });
      setDeleteTargetId(null);
      await refreshBanners();
    } catch (err: any) {
      toast({ title: err.message || "Failed to delete banner", variant: "error" });
    } finally {
      setDeleting(false);
    }
  };

  // Direct Image File Upload Handler
  const handleFileUpload = async (file: File, target: "desktop" | "mobile") => {
    if (target === "desktop") setIsUploadingDesktop(true);
    else setIsUploadingMobile(true);

    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("altText", `${formTitle || "Banner"} ${target} asset`);

      const res = await fetch("/api/admin/uploads", {
        method: "POST",
        body: fd,
      });

      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error?.message || "Failed to upload image");

      const uploadedUrl = data.data.url || data.data.secureUrl || data.data.publicId;
      if (!uploadedUrl) {
        throw new Error("Server upload completed but returned no valid URL");
      }

      if (target === "desktop") {
        setFormDesktopImage(uploadedUrl);
        // If mobile is still empty or placeholder, auto-populate mobile too
        if (!formMobileImage || formMobileImage === "/placeholder-hero.svg" || formMobileImage.trim() === "") {
          setFormMobileImage(uploadedUrl);
        }
      } else {
        setFormMobileImage(uploadedUrl);
      }

      toast({ title: `${target === "desktop" ? "Desktop" : "Mobile"} banner uploaded!`, variant: "success" });
    } catch (err: any) {
      toast({ title: err.message || "Upload failed", variant: "error" });
    } finally {
      if (target === "desktop") setIsUploadingDesktop(false);
      else setIsUploadingMobile(false);
    }
  };

  // Auto-Generate Banner using GM Brand Crest and Python generator
  const handleGenerateBanner = async () => {
    const title = formTitle.trim() || "GM Garments Festive Drop";
    setIsGenerating(true);
    try {
      const res = await fetch("/api/admin/banners/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          discount: "DIRECT SURPLUS • UP TO 50% OFF",
          subtitle: "Premium Tirupur Knitwear & Cotton Collections",
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error?.message || "Failed to generate banner");

      const generatedUrl = data.data.url;
      setFormDesktopImage(generatedUrl);
      setFormMobileImage(generatedUrl);
      toast({ title: "Custom high-res promotional banner generated!", variant: "success" });
    } catch (err: any) {
      toast({ title: err.message || "Generation failed", variant: "error" });
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSubmitModal = async (e: React.FormEvent) => {
    e.preventDefault();
    const errors: Record<string, string> = {};

    if (!formTitle.trim() || formTitle.length < 2) errors.title = "Title must be at least 2 characters.";
    if (!formDesktopImage.trim()) errors.desktopImage = "Desktop image URL / path required.";
    if (!formMobileImage.trim()) errors.mobileImage = "Mobile image URL / path required.";
    if (!formLinkUrl.trim()) errors.linkUrl = "Link target URL required.";
    if (!formStartsAt) errors.startsAt = "Start time required.";
    if (!formEndsAt) errors.endsAt = "End time required.";
    if (new Date(formEndsAt) <= new Date(formStartsAt)) {
      errors.endsAt = "End date must be after start date.";
    }

    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        title: formTitle.trim(),
        placement: formPlacement,
        desktopImagePublicId: formDesktopImage.trim(),
        mobileImagePublicId: formMobileImage.trim(),
        altText: formAltText.trim() || formTitle.trim(),
        linkType: formLinkType,
        linkUrl: formLinkUrl.trim(),
        startsAt: new Date(formStartsAt),
        endsAt: new Date(formEndsAt),
        priority: Number(formPriority) || 0,
        isActive: formIsActive,
      };

      if (editingBanner) {
        const res = await fetch(`/api/admin/banners/${editingBanner.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(json.error?.message || "Failed to update banner");
        toast({ title: "Banner updated successfully", variant: "success" });
      } else {
        const res = await fetch("/api/admin/banners", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(json.error?.message || "Failed to create banner");
        toast({ title: "Banner created successfully", variant: "success" });
      }

      setModalOpen(false);
      await refreshBanners();
    } catch (err: any) {
      toast({ title: err.message || "An error occurred", variant: "error" });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4 pb-16 font-sans">
      {/* Top Header Card */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between rounded-xl border border-line bg-white p-5 shadow-soft">
        <div>
          <div className="flex items-center gap-2">
            <span className="rounded bg-gold/15 px-2 py-0.5 text-[10px] font-bold text-gold-dark uppercase tracking-wider">
              Storefront Merchandising
            </span>
            <span className="text-xs text-muted">• Hero Carousel &amp; Mid-page Banners</span>
          </div>
          <h1 className="mt-1 text-2xl font-black text-charcoal">Hero Banners ({banners.length})</h1>
          <p className="text-xs text-muted">
            Full admin access: upload custom 1600x500 banner assets, auto-generate AI banners with brand crest, schedule promotions, and control display order.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {/* Section Switcher */}
          <div className="inline-flex items-center rounded-lg border border-line bg-page p-1 shadow-2xs">
            <div className="inline-flex items-center gap-1.5 rounded-md bg-white px-3 py-1.5 text-xs font-bold text-ink shadow-xs border border-line/60">
              <ImageIcon className="size-3.5 text-gold-dark" />
              <span>Hero Banners</span>
            </div>
            <Link
              href="/admin/category-circles"
              className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold text-muted hover:text-ink transition-colors"
            >
              <CircleDot className="size-3.5" />
              <span>Category Circles</span>
            </Link>
          </div>

          <button
            type="button"
            onClick={refreshBanners}
            className="inline-flex min-h-10 items-center justify-center rounded-full border border-line bg-white px-3 text-muted hover:text-ink transition-colors shadow-xs"
            title="Refresh Banners"
          >
            <RefreshCw className={`size-3.5 ${loading ? "animate-spin" : ""}`} />
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex min-h-10 items-center gap-2 rounded-full bg-gold px-5 py-2 text-xs font-black uppercase text-charcoal shadow-sm hover:bg-gold-dark transition-transform hover:scale-105 active:scale-95 cursor-pointer"
          >
            <Plus className="size-4" />
            <span>Add Banner</span>
          </button>
        </div>
      </div>

      {/* Banners List Table */}
      <div className="overflow-hidden rounded-xl border border-line bg-white shadow-soft">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-white/10 bg-[#101116] text-[10px] font-black uppercase tracking-wider text-white">
              <tr>
                <th className="py-3 px-3 w-12 text-center">Order</th>
                <th className="py-3 px-3">Thumbnail</th>
                <th className="py-3 px-3">Title &amp; Placement</th>
                <th className="py-3 px-3">Link Target</th>
                <th className="py-3 px-3">Schedule</th>
                <th className="py-3 px-3 text-center">Status</th>
                <th className="py-3 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {banners.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-muted">
                    No banners configured. Click "Add Banner" to upload your first hero carousel slide.
                  </td>
                </tr>
              ) : (
                banners.map((b, idx) => {
                  const status = getComputedStatus(b);
                  const bannerImgSrc = resolveBannerImageUrl(b.desktopImagePublicId);

                  return (
                    <tr key={b.id} className="hover:bg-page/40 transition-colors">
                      <td className="py-3 px-3 text-center">
                        <div className="flex flex-col items-center gap-0.5">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => handleMoveOrder(idx, "up")}
                            className="size-5 inline-flex items-center justify-center rounded text-muted hover:text-ink disabled:opacity-20 cursor-pointer"
                            title="Move up"
                          >
                            <ArrowUp className="size-3" />
                          </button>
                          <span className="font-mono text-[10px] text-muted">#{idx + 1}</span>
                          <button
                            type="button"
                            disabled={idx === banners.length - 1}
                            onClick={() => handleMoveOrder(idx, "down")}
                            className="size-5 inline-flex items-center justify-center rounded text-muted hover:text-ink disabled:opacity-20 cursor-pointer"
                            title="Move down"
                          >
                            <ArrowDown className="size-3" />
                          </button>
                        </div>
                      </td>

                      <td className="py-3 px-3">
                        <div className="relative aspect-[3/1] w-28 overflow-hidden rounded border border-line bg-page shadow-2xs">
                          <Image
                            src={bannerImgSrc}
                            alt={b.altText || b.title}
                            fill
                            className="object-cover"
                            sizes="112px"
                          />
                        </div>
                      </td>

                      <td className="py-3 px-3">
                        <p className="font-bold text-ink text-xs line-clamp-1">{b.title}</p>
                        <span className="rounded bg-page px-1.5 py-0.5 text-[10px] font-semibold text-muted">
                          {b.placement}
                        </span>
                      </td>

                      <td className="py-3 px-3">
                        <div className="flex items-center gap-1.5">
                          <span className="rounded bg-gold/15 px-1.5 py-0.5 text-[9px] font-bold uppercase text-gold-dark">
                            {b.linkType}
                          </span>
                          <span className="font-mono text-[11px] text-muted truncate max-w-[140px]">
                            {b.linkUrl || "—"}
                          </span>
                        </div>
                      </td>

                      <td className="py-3 px-3">
                        <div className="space-y-0.5 text-[11px] text-muted">
                          <p>
                            From:{" "}
                            <span className="font-semibold text-ink">
                              {b.startsAt
                                ? new Date(b.startsAt).toLocaleDateString("en-IN", {
                                    month: "short",
                                    day: "numeric",
                                  })
                                : "Immediate"}
                            </span>
                          </p>
                          <p>
                            To:{" "}
                            <span className="font-semibold text-ink">
                              {b.endsAt
                                ? new Date(b.endsAt).toLocaleDateString("en-IN", {
                                    month: "short",
                                    day: "numeric",
                                  })
                                : "No expiry"}
                            </span>
                          </p>
                        </div>
                      </td>

                      <td className="py-3 px-3 text-center">
                        <StatusBadge status={status} />
                      </td>

                      <td className="py-3 px-3 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => handleToggleActive(b)}
                            title={b.isActive ? "Deactivate" : "Activate"}
                            className="size-7 inline-flex items-center justify-center rounded text-muted hover:text-ink hover:bg-page cursor-pointer"
                          >
                            {b.isActive ? <Eye className="size-3.5 text-success" /> : <EyeOff className="size-3.5 text-muted" />}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDuplicate(b)}
                            title="Duplicate as Draft"
                            className="size-7 inline-flex items-center justify-center rounded text-muted hover:text-ink hover:bg-page cursor-pointer"
                          >
                            <Copy className="size-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(b)}
                            title="Edit Banner"
                            className="size-7 inline-flex items-center justify-center rounded text-muted hover:text-ink hover:bg-page cursor-pointer"
                          >
                            <Edit2 className="size-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTargetId(b.id)}
                            title="Delete"
                            className="size-7 inline-flex items-center justify-center rounded text-muted hover:text-danger hover:bg-red-50 cursor-pointer"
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
      </div>

      {/* Hidden File Inputs */}
      <input
        ref={desktopFileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleFileUpload(file, "desktop");
          e.target.value = "";
        }}
      />
      <input
        ref={mobileFileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleFileUpload(file, "mobile");
          e.target.value = "";
        }}
      />

      {/* Create / Edit Modal with Live Carousel Preview & Direct Upload */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 overflow-y-auto backdrop-blur-xs">
          <div className="w-full max-w-4xl rounded-2xl border border-line bg-surface p-6 shadow-2xl space-y-5 my-8">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <div className="flex items-center gap-2">
                <span className="size-2 rounded-full bg-gold" />
                <h2 className="text-base font-bold text-ink">
                  {editingBanner ? `Edit Banner: ${editingBanner.title}` : "Create Hero Banner"}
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
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                {/* Form Fields Column */}
                <div className="space-y-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-ink mb-1">
                      Banner Title <span className="text-danger">*</span>
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Festive Gold Collection — Up to 50% Off"
                      value={formTitle}
                      onChange={(e) => setFormTitle(e.target.value)}
                      className="min-h-9 w-full rounded border border-line bg-page px-3 text-xs text-ink focus:border-gold focus:outline-hidden"
                    />
                    {formErrors.title && <p className="text-[11px] text-danger mt-1">{formErrors.title}</p>}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-ink mb-1">Placement</label>
                    <select
                      value={formPlacement}
                      onChange={(e) => setFormPlacement(e.target.value)}
                      className="min-h-9 w-full rounded border border-line bg-page px-3 text-xs text-ink focus:border-gold focus:outline-hidden"
                    >
                      <option value="HOME_HERO">HOME_HERO (Landing Page Top Carousel)</option>
                      <option value="HOME_PROMO">HOME_PROMO (Mid-page Deals Strip)</option>
                      <option value="OFFER_PAGE">OFFER_PAGE (Offers &amp; Combos Page)</option>
                    </select>
                  </div>

                  {/* Desktop Image with Upload & Auto-Generator */}
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-semibold text-ink">
                        Desktop Image (3:1 Ratio · 1500×500 px) <span className="text-danger">*</span>
                      </label>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => desktopFileInputRef.current?.click()}
                          disabled={isUploadingDesktop}
                          className="inline-flex items-center gap-1 rounded bg-page border border-line px-2 py-0.5 text-[10px] font-bold text-ink hover:border-gold hover:text-gold-dark transition-colors cursor-pointer"
                        >
                          <Upload className="size-3" />
                          <span>{isUploadingDesktop ? "Uploading..." : "Upload File"}</span>
                        </button>
                        <button
                          type="button"
                          onClick={handleGenerateBanner}
                          disabled={isGenerating}
                          className="inline-flex items-center gap-1 rounded bg-gold/15 border border-gold/40 px-2 py-0.5 text-[10px] font-bold text-gold-dark hover:bg-gold/30 transition-colors cursor-pointer"
                        >
                          <Sparkles className="size-3" />
                          <span>{isGenerating ? "Generating..." : "AI Generate"}</span>
                        </button>
                      </div>
                    </div>

                    <input
                      type="text"
                      placeholder="/uploads/banners/... or /brand/... or image URL"
                      value={formDesktopImage}
                      onChange={(e) => setFormDesktopImage(e.target.value)}
                      className="min-h-9 w-full rounded border border-line bg-page px-3 text-xs text-ink font-mono focus:border-gold focus:outline-hidden"
                    />
                    {formErrors.desktopImage && (
                      <p className="text-[11px] text-danger mt-1">{formErrors.desktopImage}</p>
                    )}

                    {/* Quick Presets */}
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[10px] text-muted">
                      <span>Presets:</span>
                      <button
                        type="button"
                        onClick={() => setFormDesktopImage("/placeholder-hero.svg")}
                        className="rounded bg-page px-1.5 py-0.5 hover:text-ink border border-line cursor-pointer"
                      >
                        Default Hero Vector
                      </button>
                      <button
                        type="button"
                        onClick={() => setFormDesktopImage("/uploads/banners/festive-combo-17211625490.png")}
                        className="rounded bg-page px-1.5 py-0.5 hover:text-ink border border-line cursor-pointer"
                      >
                        Festive Gold Combo
                      </button>
                      <button
                        type="button"
                        onClick={() => setFormDesktopImage("/brand/gm-logo-transparent.png")}
                        className="rounded bg-page px-1.5 py-0.5 hover:text-ink border border-line cursor-pointer"
                      >
                        Official Crest Badge
                      </button>
                    </div>
                  </div>

                  {/* Mobile Image with Upload */}
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-semibold text-ink">
                        Mobile Image (3:1 Ratio · 1500×500 px or Same as Desktop) <span className="text-danger">*</span>
                      </label>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setFormMobileImage(formDesktopImage)}
                          className="inline-flex items-center gap-1 rounded bg-page border border-line px-2 py-0.5 text-[10px] font-bold text-muted hover:text-ink cursor-pointer"
                          title="Copy Desktop image URL"
                        >
                          <Copy className="size-3" />
                          <span>Same as Desktop</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => mobileFileInputRef.current?.click()}
                          disabled={isUploadingMobile}
                          className="inline-flex items-center gap-1 rounded bg-page border border-line px-2 py-0.5 text-[10px] font-bold text-ink hover:border-gold hover:text-gold-dark transition-colors cursor-pointer"
                        >
                          <Upload className="size-3" />
                          <span>{isUploadingMobile ? "Uploading..." : "Upload File"}</span>
                        </button>
                      </div>
                    </div>

                    <input
                      type="text"
                      placeholder="/uploads/banners/... or image URL"
                      value={formMobileImage}
                      onChange={(e) => setFormMobileImage(e.target.value)}
                      className="min-h-9 w-full rounded border border-line bg-page px-3 text-xs text-ink font-mono focus:border-gold focus:outline-hidden"
                    />
                    {formErrors.mobileImage && (
                      <p className="text-[11px] text-danger mt-1">{formErrors.mobileImage}</p>
                    )}
                  </div>

                  {/* Link Type and Target Picker */}
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-xs font-semibold text-ink mb-1">Link Type</label>
                      <select
                        value={formLinkType}
                        onChange={(e) => {
                          const lt = e.target.value as any;
                          setFormLinkType(lt);
                          if (lt === "category") setFormLinkUrl("/products?category=men");
                          else if (lt === "offer") setFormLinkUrl("/offers");
                          else if (lt === "product") setFormLinkUrl("/products");
                          else setFormLinkUrl("https://");
                        }}
                        className="min-h-9 w-full rounded border border-line bg-page px-3 text-xs text-ink focus:border-gold focus:outline-hidden"
                      >
                        <option value="category">Category</option>
                        <option value="product">Product</option>
                        <option value="offer">Offers Page</option>
                        <option value="external">External URL</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-ink mb-1">
                        Link Target URL <span className="text-danger">*</span>
                      </label>
                      {formLinkType === "category" ? (
                        <select
                          value={formLinkUrl}
                          onChange={(e) => setFormLinkUrl(e.target.value)}
                          className="min-h-9 w-full rounded border border-line bg-page px-3 text-xs text-ink focus:border-gold focus:outline-hidden"
                        >
                          {categories.map((c) => (
                            <option key={c.id} value={`/products?category=${c.slug}`}>
                              {c.name}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <input
                          type="text"
                          value={formLinkUrl}
                          onChange={(e) => setFormLinkUrl(e.target.value)}
                          className="min-h-9 w-full rounded border border-line bg-page px-3 text-xs text-ink focus:border-gold focus:outline-hidden"
                        />
                      )}
                    </div>
                  </div>

                  {/* Schedule */}
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-xs font-semibold text-ink mb-1">
                        Start Date-Time <span className="text-danger">*</span>
                      </label>
                      <input
                        type="datetime-local"
                        value={formStartsAt}
                        onChange={(e) => setFormStartsAt(e.target.value)}
                        className="min-h-9 w-full rounded border border-line bg-page px-2 text-xs text-ink focus:border-gold focus:outline-hidden"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-ink mb-1">
                        End Date-Time <span className="text-danger">*</span>
                      </label>
                      <input
                        type="datetime-local"
                        value={formEndsAt}
                        onChange={(e) => setFormEndsAt(e.target.value)}
                        className="min-h-9 w-full rounded border border-line bg-page px-2 text-xs text-ink focus:border-gold focus:outline-hidden"
                      />
                      {formErrors.endsAt && (
                        <p className="text-[11px] text-danger mt-1">{formErrors.endsAt}</p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-4 pt-1">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={formIsActive}
                        onChange={(e) => setFormIsActive(e.target.checked)}
                        className="size-4 accent-gold"
                      />
                      <span className="text-xs font-semibold text-ink">Active in Storefront</span>
                    </label>

                    <div className="flex items-center gap-1.5 ml-auto">
                      <span className="text-xs text-muted">Priority:</span>
                      <input
                        type="number"
                        value={formPriority}
                        onChange={(e) => setFormPriority(Number(e.target.value))}
                        className="w-16 min-h-8 rounded border border-line bg-page px-2 text-xs font-bold text-ink"
                      />
                    </div>
                  </div>
                </div>

                {/* Live Preview Panel Column */}
                <div className="rounded-xl border border-line bg-page p-4 space-y-3 flex flex-col">
                  <div className="flex items-center justify-between border-b border-line pb-2">
                    <span className="text-xs font-bold text-ink">Live Carousel Preview</span>
                    <div className="flex items-center gap-1 rounded bg-surface p-1 border border-line">
                      <button
                        type="button"
                        onClick={() => setPreviewTab("desktop")}
                        className={`flex items-center gap-1 rounded px-2 py-0.5 text-xs font-semibold transition-colors cursor-pointer ${
                          previewTab === "desktop" ? "bg-primary text-charcoal shadow-xs" : "text-muted hover:text-ink"
                        }`}
                      >
                        <Monitor className="size-3" />
                        <span>Desktop</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setPreviewTab("mobile")}
                        className={`flex items-center gap-1 rounded px-2 py-0.5 text-xs font-semibold transition-colors cursor-pointer ${
                          previewTab === "mobile" ? "bg-primary text-charcoal shadow-xs" : "text-muted hover:text-ink"
                        }`}
                      >
                        <Smartphone className="size-3" />
                        <span>Mobile</span>
                      </button>
                    </div>
                  </div>

                  {previewTab === "desktop" ? (
                    <div className="space-y-2 flex-1 flex flex-col justify-center">
                      <div className="relative aspect-[3/1] w-full overflow-hidden rounded-xl border border-line bg-surface shadow-xs">
                        <Image
                          src={resolveBannerImageUrl(formDesktopImage)}
                          alt={formTitle || "Banner preview"}
                          fill
                          className="object-cover"
                          sizes="600px"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-black/30 p-4 flex flex-col justify-between text-white">
                          <span className="rounded bg-lime/90 px-1.5 py-0.5 text-[9px] font-bold text-charcoal self-end">
                            SPECIAL FEATURE
                          </span>
                          <div className="flex items-end justify-between gap-3">
                            <p className="text-sm sm:text-base font-black line-clamp-1">{formTitle || "Your Banner Headline"}</p>
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-gold shrink-0">
                              <span>Explore Collection &rarr;</span>
                            </span>
                          </div>
                        </div>
                      </div>
                      <p className="text-[10px] text-muted text-center">1500 × 500 px (3:1 ratio) desktop carousel view</p>
                    </div>
                  ) : (
                    <div className="space-y-2 flex-1 flex flex-col items-center justify-center">
                      <div className="relative aspect-[3/1] w-full max-w-[360px] overflow-hidden rounded-xl border border-line bg-surface shadow-xs">
                        <Image
                          src={resolveBannerImageUrl(formMobileImage || formDesktopImage)}
                          alt={formTitle || "Mobile preview"}
                          fill
                          className="object-cover"
                          sizes="360px"
                        />
                        <div className="absolute inset-0 bg-gradient-to-r from-black/70 via-black/20 to-transparent p-2.5 sm:p-3 flex flex-col justify-between text-white">
                          <span className="rounded bg-lime/90 px-1.5 py-0.5 text-[8px] font-bold text-charcoal self-end">
                            SPECIAL FEATURE
                          </span>
                          <div>
                            <p className="text-[11px] font-black line-clamp-1">{formTitle || "Your Banner Headline"}</p>
                            <span className="inline-flex items-center gap-1 text-[9px] font-bold text-gold mt-0.5">
                              <span>Explore Collection &rarr;</span>
                            </span>
                          </div>
                        </div>
                      </div>
                      <p className="text-[10px] text-muted text-center">3 : 1 ratio mobile view (edge-to-edge responsive)</p>
                    </div>
                  )}
                </div>
              </div>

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
                  {submitting ? "Saving..." : editingBanner ? "Save Changes" : "Create Banner"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation */}
      <ConfirmDialog
        isOpen={Boolean(deleteTargetId)}
        title="Delete Banner"
        message="Are you sure you want to permanently delete this banner? It will immediately stop rendering on the storefront hero carousel."
        confirmLabel="Confirm Delete"
        isDestructive={true}
        isLoading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTargetId(null)}
      />
    </div>
  );
}
