"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Save,
  Plus,
  Trash2,
  Upload,
  ArrowUp,
  ArrowDown,
  Star,
  Sparkles,
  AlertCircle,
  CheckCircle2,
  RefreshCw,
  Layers,
  IndianRupee,
  Tag,
  Info,
  Printer,
} from "lucide-react";
import { useToast } from "@/components/ui/toast";
import { ConfirmDialog } from "@/components/admin/confirm-dialog";

type CategoryItem = {
  id: string;
  name: string;
  parentId: string | null;
  path: string;
};

type BrandItem = {
  id: string;
  name: string;
};

type FormVariant = {
  id?: string;
  sku: string;
  barcode: string;
  size: string;
  colorName: string;
  colorHex: string;
  priceRupees: number;
  mrpRupees: number;
  offerPercent: number;
  onHand: number;
  lowStockThreshold: number;
  rackLocation: string;
  sectionId: string;
  isActive: boolean;
};

type SectionOption = {
  id: string;
  name: string;
  code: string;
};

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function calcOfferPercent(mrp: number, price: number): number {
  if (mrp <= 0 || price <= 0 || price > mrp) return 0;
  return Math.round(((mrp - price) / mrp) * 100);
}

function calcSellingFromOffer(mrp: number, offerPct: number): number {
  const safeMrp = Math.max(0, Number.isFinite(mrp) ? mrp : 0);
  const clampedOffer = Math.min(99, Math.max(0, Number.isFinite(offerPct) ? offerPct : 0));
  if (safeMrp <= 0) return 0;
  return Math.max(1, Math.round(safeMrp * (1 - clampedOffer / 100)));
}

type FormImage = {
  id: string;
  url: string;
  altText: string;
  isPrimary: boolean;
  position: number;
  variantId?: string | null;
};

type PendingUpload = {
  file: File;
  previewUrl: string;
  colorName: string;
};

type SpecRow = {
  key: string;
  value: string;
};

export type ProductFormProps = {
  initialData?: any;
  categories: CategoryItem[];
  brands: BrandItem[];
};

function formatApiValidationError(errData: any, fallback: string): string {
  const fields = errData?.error?.fields;
  if (fields && typeof fields === "object") {
    const firstMsg = Object.values(fields).flat().find((m) => typeof m === "string" && m.length > 0);
    if (typeof firstMsg === "string") return firstMsg;
  }
  return errData?.error?.message || errData?.message || fallback;
}

export function ProductForm({ initialData, categories, brands }: ProductFormProps) {
  const router = useRouter();
  const { toast } = useToast();
  const isEdit = Boolean(initialData?.id);

  // Form State
  const [name, setName] = React.useState(initialData?.name || "");
  const [slug, setSlug] = React.useState(initialData?.slug || "");
  const [isSlugManual, setIsSlugManual] = React.useState(Boolean(initialData?.slug));
  const [categoryId, setCategoryId] = React.useState(initialData?.category?.id || initialData?.categoryId || "");
  const [brandList, setBrandList] = React.useState<BrandItem[]>(brands);
  const [brandId, setBrandId] = React.useState(initialData?.brand?.id || initialData?.brandId || "");
  const [brandMode, setBrandMode] = React.useState<"idle" | "create" | "rename">("idle");
  const [brandNameInput, setBrandNameInput] = React.useState("");
  const [savingBrand, setSavingBrand] = React.useState(false);
  const [description, setDescription] = React.useState(initialData?.description || "");
  const [status, setStatus] = React.useState<"DRAFT" | "PUBLISHED">(initialData?.status || "DRAFT");
  const [isFeatured, setIsFeatured] = React.useState(Boolean(initialData?.isFeatured));
  const [isTrending, setIsTrending] = React.useState(Boolean(initialData?.isTrending));
  const [hsnCode, setHsnCode] = React.useState(initialData?.hsnCode || "61091000");
  const [gstRate, setGstRate] = React.useState(initialData?.gstRate ?? 5);
  const [countryOfOrigin, setCountryOfOrigin] = React.useState(initialData?.countryOfOrigin || "India");

  // Tags
  const [tags, setTags] = React.useState<string[]>(initialData?.tags || []);
  const [tagInput, setTagInput] = React.useState("");

  // Highlights
  const [highlights, setHighlights] = React.useState<string[]>(
    initialData?.highlights || ["Premium combed cotton", "Reinforced stitching", "Comfortable all-day wear"],
  );

  // Specifications
  const initialSpecs: SpecRow[] = initialData?.specifications
    ? Object.entries(initialData.specifications).map(([key, value]) => ({ key, value: String(value) }))
    : [
        { key: "Fabric", value: "100% Combed Cotton" },
        { key: "Fit", value: "Regular Fit" },
        { key: "Pattern", value: "Solid" },
        { key: "Care", value: "Machine Wash" },
      ];
  const [specs, setSpecs] = React.useState<SpecRow[]>(initialSpecs);

  // Variants
  const defaultVariants: FormVariant[] = initialData?.variants?.length
    ? initialData.variants.map((v: any) => {
        const priceRupees = (v.pricePaise || 0) / 100;
        const mrpRupees = (v.mrpPaise || 0) / 100;
        return {
          id: v.id,
          sku: v.sku,
          barcode: v.barcode || "",
          size: v.size || "M",
          colorName: v.colorName || "Pure White",
          colorHex: v.colorHex || "#FFFFFF",
          priceRupees,
          mrpRupees,
          offerPercent: calcOfferPercent(mrpRupees, priceRupees),
          onHand: v.onHand ?? 10,
          lowStockThreshold: v.lowStockThreshold ?? 5,
          rackLocation: v.rackLocation || "",
          sectionId: v.sectionId || "",
          isActive: v.isActive !== false,
        };
      })
    : [
        {
          sku: "",
          barcode: "",
          size: "M",
          colorName: "Pure White",
          colorHex: "#FFFFFF",
          priceRupees: 899,
          mrpRupees: 1499,
          offerPercent: 40,
          onHand: 25,
          lowStockThreshold: 5,
          rackLocation: "",
          sectionId: "",
          isActive: true,
        },
      ];
  const [variants, setVariants] = React.useState<FormVariant[]>(defaultVariants);
  const [deletedVariantIds, setDeletedVariantIds] = React.useState<string[]>([]);
  const [sections, setSections] = React.useState<SectionOption[]>([]);

  React.useEffect(() => {
    fetch("/api/admin/sections")
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (json?.ok && Array.isArray(json.data?.sections)) {
          setSections(json.data.sections.filter((s: any) => s.isActive));
        }
      })
      .catch(() => {});
  }, []);

  // Images
  const [images, setImages] = React.useState<FormImage[]>(
    (initialData?.images || []).map((img: any, idx: number) => ({
      id: img.id,
      url: img.url || `/api/images/${img.id}`,
      altText: img.altText || "Product image",
      isPrimary: Boolean(img.isPrimary || idx === 0),
      position: img.position ?? idx,
      variantId: img.variantId ?? null,
    })),
  );
  const [pendingFiles, setPendingFiles] = React.useState<PendingUpload[]>([]);
  const [uploadingImages, setUploadingImages] = React.useState(false);

  const uniqueVariantColors = React.useMemo(
    () =>
      Array.from(
        new Set(
          variants
            .map((v) => v.colorName.trim())
            .filter(Boolean),
        ),
      ),
    [variants],
  );

  const variantColorById = React.useMemo(() => {
    const map = new Map<string, string>();
    for (const v of variants) {
      if (v.id && v.colorName.trim()) {
        map.set(v.id, v.colorName.trim());
      }
    }
    return map;
  }, [variants]);

  // Quick pricing (MRP + Offer % -> Selling Price)
  const [quickMrp, setQuickMrp] = React.useState<number>(variants[0]?.mrpRupees || 1499);
  const [quickOffer, setQuickOffer] = React.useState<number>(variants[0]?.offerPercent ?? 40);
  const quickPrice = calcSellingFromOffer(quickMrp, quickOffer);

  // Status & Validation
  const [saving, setSaving] = React.useState(false);
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [isDirty, setIsDirty] = React.useState(false);
  const [confirmDeleteImgId, setConfirmDeleteImgId] = React.useState<string | null>(null);

  // Slug generator
  const generateSlug = (val: string) => {
    return val
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");
  };

  const handleNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const nextName = e.target.value;
    setName(nextName);
    setIsDirty(true);
    if (!isSlugManual) {
      setSlug(generateSlug(nextName));
    }
  };

  const [quickSaving, setQuickSaving] = React.useState(false);

  // Prevent accidental unload
  React.useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (isDirty) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isDirty]);

  // Tag helpers
  const addTag = () => {
    const trimmed = tagInput.trim().toLowerCase();
    if (trimmed && !tags.includes(trimmed)) {
      setTags([...tags, trimmed]);
      setTagInput("");
      setIsDirty(true);
    }
  };

  const removeTag = (t: string) => {
    setTags(tags.filter((item) => item !== t));
    setIsDirty(true);
  };

  // Spec helpers
  const updateSpec = (index: number, field: "key" | "value", val: string) => {
    const next = [...specs];
    next[index]![field] = val;
    setSpecs(next);
    setIsDirty(true);
  };

  const addSpec = () => {
    setSpecs([...specs, { key: "", value: "" }]);
    setIsDirty(true);
  };

  const removeSpec = (index: number) => {
    setSpecs(specs.filter((_, i) => i !== index));
    setIsDirty(true);
  };

  // Variant helpers
  const updateVariant = (index: number, field: keyof FormVariant, val: any) => {
    const next = [...variants];
    const current = { ...next[index]! };
    (current as any)[field] = val;

    if (field === "mrpRupees") {
      current.priceRupees = calcSellingFromOffer(Number(val), current.offerPercent);
    } else if (field === "offerPercent") {
      const clamped = Math.min(99, Math.max(0, Number(val) || 0));
      current.offerPercent = clamped;
      current.priceRupees = calcSellingFromOffer(current.mrpRupees, clamped);
    } else if (field === "priceRupees") {
      const safePrice = Math.max(1, Number(val) || 0);
      current.priceRupees = safePrice;
      if (current.mrpRupees > 0) {
        current.offerPercent = Math.min(
          99,
          Math.max(0, Math.round((1 - safePrice / current.mrpRupees) * 100)),
        );
      }
    }

    next[index] = current;
    setVariants(next);
    setIsDirty(true);
  };

  const handleBulkPricingChange = (nextMrp: number, nextOffer: number) => {
    const clampedOffer = Math.min(99, Math.max(0, Number.isFinite(nextOffer) ? nextOffer : 0));
    const safeMrp = Math.max(0, Number.isFinite(nextMrp) ? nextMrp : 0);
    const computedSelling = calcSellingFromOffer(safeMrp, clampedOffer);

    setQuickMrp(safeMrp);
    setQuickOffer(clampedOffer);
    setVariants((prev) =>
      prev.map((v) => ({
        ...v,
        mrpRupees: safeMrp,
        offerPercent: clampedOffer,
        priceRupees: computedSelling,
      })),
    );
    setIsDirty(true);
  };

  const addVariant = () => {
    const last = variants[variants.length - 1];
    const mrp = last?.mrpRupees || quickMrp;
    const offer = last?.offerPercent ?? quickOffer;
    const newVariant: FormVariant = {
      sku: slug ? `${slug}-${variants.length + 1}`.toUpperCase() : "",
      barcode: "",
      size: "L",
      colorName: last?.colorName || "Pure White",
      colorHex: last?.colorHex || "#FFFFFF",
      mrpRupees: mrp,
      offerPercent: offer,
      priceRupees: calcSellingFromOffer(mrp, offer),
      onHand: 15,
      lowStockThreshold: 5,
      rackLocation: last?.rackLocation || "",
      sectionId: last?.sectionId || "",
      isActive: true,
    };
    setVariants([...variants, newVariant]);
    setIsDirty(true);
  };

  const removeVariant = (index: number) => {
    const target = variants[index];
    if (target?.id) {
      setDeletedVariantIds([...deletedVariantIds, target.id]);
    }
    setVariants(variants.filter((_, i) => i !== index));
    setIsDirty(true);
  };

  const applyAndSaveQuickPrice = async () => {
    if (!isEdit) return;

    if (quickMrp <= 0 || quickPrice <= 0 || quickMrp < quickPrice) {
      toast({
        title: "Invalid Pricing",
        description: "MRP must be greater than ₹0 and Offer % must be between 0% and 99%.",
        variant: "error",
      });
      return;
    }

    setQuickSaving(true);
    try {
      const pricePaise = Math.round(quickPrice * 100);
      const mrpPaise = Math.round(quickMrp * 100);

      const failed: string[] = [];
      for (const v of variants) {
        if (v.id) {
          const res = await fetch(`/api/admin/variants/${v.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ pricePaise, mrpPaise }),
          });
          if (!res.ok) {
            const err = await res.json().catch(() => ({}));
            failed.push(err.error?.message || `Failed to update variant ${v.sku}`);
          }
        }
      }

      if (failed.length > 0) {
        throw new Error(failed.join("; "));
      }

      toast({
        title: "All variant prices saved to database!",
        description: `Updated MRP to ₹${quickMrp} (${quickOffer}% off → ₹${quickPrice}).`,
        variant: "success",
      });
      router.refresh();
    } catch (err: any) {
      toast({
        title: "Failed to save prices",
        description: err.message || "Could not update variant prices.",
        variant: "error",
      });
    } finally {
      setQuickSaving(false);
    }
  };

  // Images helpers
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    if (isEdit) {
      setUploadingImages(true);
      try {
        for (let i = 0; i < files.length; i++) {
          const file = files[i]!;
          const formData = new FormData();
          formData.append("file", file);
          formData.append("productId", initialData.id);
          formData.append("altText", `${name} image`);

          const res = await fetch("/api/admin/uploads", {
            method: "POST",
            body: formData,
          });

          if (!res.ok) throw new Error("Upload failed");
          const json = await res.json();
          if (json.ok && json.data?.id) {
            setImages((prev) => [
              ...prev,
              {
                id: json.data.id,
                url: json.data.url,
                altText: `${name} image`,
                isPrimary: prev.length === 0,
                position: prev.length,
              },
            ]);
          }
        }
        toast({ title: "Images uploaded successfully", variant: "success" });
        setIsDirty(true);
      } catch (err: any) {
        toast({ title: err.message || "Failed to upload image", variant: "error" });
      } finally {
        setUploadingImages(false);
      }
    } else {
      // Create mode: hold in pending with preview + optional color tag
      const queued = Array.from(files).map((file) => ({
        file,
        previewUrl: URL.createObjectURL(file),
        colorName: "",
      }));
      setPendingFiles((prev) => [...prev, ...queued]);
      setIsDirty(true);
      toast({ title: `${files.length} images queued for upload upon creation`, variant: "info" });
    }
  };

  const assignImageColor = async (imgId: string, colorName: string) => {
    const matchedVariant = colorName
      ? variants.find((v) => v.colorName.trim() === colorName && v.id)
      : undefined;
    const nextVariantId = matchedVariant?.id ?? null;

    setImages((prev) =>
      prev.map((img) =>
        img.id === imgId ? { ...img, variantId: nextVariantId } : img,
      ),
    );

    try {
      const res = await fetch(`/api/admin/images/${imgId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ variantId: nextVariantId }),
      });
      if (!res.ok) throw new Error("Failed to assign color");
      toast({
        title: colorName ? `Image assigned to ${colorName}` : "Image set to All Colors",
        variant: "success",
      });
    } catch (err: any) {
      toast({ title: err.message || "Failed to update image color", variant: "error" });
    }
  };

  const moveImage = async (index: number, direction: "up" | "down") => {
    const nextIdx = direction === "up" ? index - 1 : index + 1;
    if (nextIdx < 0 || nextIdx >= images.length) return;

    const next = [...images];
    const [moved] = next.splice(index, 1);
    if (!moved) return;
    next.splice(nextIdx, 0, moved);

    // Update positions and primary
    const reordered = next.map((img, idx) => ({
      ...img,
      position: idx,
      isPrimary: idx === 0,
    }));
    setImages(reordered);
    setIsDirty(true);

    if (isEdit) {
      try {
        await fetch(`/api/admin/products/${initialData.id}/images/reorder`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ imageIds: reordered.map((img) => img.id) }),
        });
      } catch {
        // silent fail or retry
      }
    }
  };

  const setPrimaryImage = async (index: number) => {
    if (index === 0) return;
    await moveImage(index, "up");
  };

  const deleteImage = async (imgId: string) => {
    try {
      const res = await fetch(`/api/admin/images/${imgId}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete image");
      setImages((prev) => {
        const next = prev.filter((img) => img.id !== imgId);
        const first = next[0];
        if (first && !next.some((img) => img.isPrimary)) {
          next[0] = { ...first, isPrimary: true };
        }
        return next;
      });
      setConfirmDeleteImgId(null);
      toast({ title: "Image deleted", variant: "success" });
      setIsDirty(true);
    } catch (err: any) {
      toast({ title: err.message || "Failed to delete image", variant: "error" });
    }
  };

  // Submit Handler
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const newErrors: Record<string, string> = {};

    if (!name.trim() || name.length < 3) {
      newErrors.name = "Product name must be at least 3 characters.";
    }
    if (!slug.trim()) {
      newErrors.slug = "Product slug is required.";
    }
    if (!categoryId) {
      newErrors.categoryId = "Please select a category.";
    }
    if (variants.length === 0) {
      newErrors.variants = "At least one product variant is required.";
    }

    variants.forEach((v, idx) => {
      if (v.priceRupees <= 0) {
        newErrors[`var_price_${idx}`] = "Selling price must be greater than ₹0.";
      }
      if (v.mrpRupees < v.priceRupees) {
        newErrors[`var_mrp_${idx}`] = "MRP cannot be lower than selling price.";
      }
    });

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      toast({ title: "Please fix the validation errors before saving.", variant: "error" });
      return;
    }

    setErrors({});
    setSaving(true);

    try {
      // Specifications dictionary
      const specRecord: Record<string, string> = {};
      specs.forEach((s) => {
        if (s.key.trim() && s.value.trim()) {
          specRecord[s.key.trim()] = s.value.trim();
        }
      });

      if (!isEdit) {
        // CREATE PRODUCT
        const payload = {
          name: name.trim(),
          slug: slug.trim(),
          categoryId,
          brandId: brandId || null,
          description: description.trim() || null,
          highlights: highlights.filter((h) => h.trim().length > 0),
          specifications: specRecord,
          hsnCode: hsnCode.trim() || null,
          gstRate,
          countryOfOrigin,
          status,
          isFeatured,
          isTrending,
          tags,
          variants: variants.map((v, i) => ({
            sku:
              v.sku.trim() ||
              `${slug}-${v.size || "STD"}-${i + 1}`
                .toUpperCase()
                .replace(/[^A-Z0-9-]+/g, "-")
                .replace(/-+/g, "-")
                .replace(/^-|-$/g, "")
                .slice(0, 64),
            barcode: v.barcode.trim() || null,
            size: v.size.trim() || null,
            sizeOrder: i,
            colorName: v.colorName.trim() || null,
            colorHex: v.colorHex || null,
            pricePaise: Math.round(v.priceRupees * 100),
            mrpPaise: Math.round(v.mrpRupees * 100),
            onHand: Math.max(0, Number(v.onHand) || 0),
            lowStockThreshold: Math.max(0, Number(v.lowStockThreshold) || 5),
            rackLocation: v.rackLocation.trim() || null,
            sectionId: v.sectionId || null,
            isActive: v.isActive,
            position: i,
          })),
        };

        const res = await fetch("/api/admin/products", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });

        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(formatApiValidationError(errData, "Failed to create product"));
        }

        const data = await res.json();
        const createdId = data.data.id;

        // Upload any queued images
        if (pendingFiles.length > 0) {
          for (const item of pendingFiles) {
            const formData = new FormData();
            formData.append("file", item.file);
            formData.append("productId", createdId);
            formData.append("altText", `${name} image`);
            if (item.colorName) {
              formData.append("colorName", item.colorName);
            }
            await fetch("/api/admin/uploads", { method: "POST", body: formData });
          }
        }

        setIsDirty(false);
        toast({ title: "Product created successfully!", variant: "success" });
        router.refresh();
        router.push("/admin/products");
      } else {
        // UPDATE PRODUCT
        const payload = {
          name: name.trim(),
          slug: slug.trim(),
          categoryId,
          brandId: brandId || null,
          description: description.trim() || null,
          highlights: highlights.filter((h) => h.trim().length > 0),
          specifications: specRecord,
          hsnCode: hsnCode.trim() || null,
          gstRate,
          countryOfOrigin,
          isFeatured,
          isTrending,
          tags,
        };

        const res = await fetch(`/api/admin/products/${initialData.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });

        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(formatApiValidationError(errData, "Failed to update product"));
        }

        // Update status if changed
        if (status !== initialData.status) {
          const statusRes = await fetch(`/api/admin/products/${initialData.id}/status`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ status }),
          });
          if (!statusRes.ok) {
            const errData = await statusRes.json().catch(() => ({}));
            throw new Error(errData.error?.message || "Failed to update product status");
          }
        }

        // Save variants FIRST (update existing or create new) so replacing a sole variant
        // doesn't trigger LAST_VARIANT when deleting old variants below
        for (let i = 0; i < variants.length; i++) {
          const v = variants[i]!;
          const varPayload = {
            sku:
              v.sku.trim() ||
              `${slug}-${v.size || "STD"}-${i + 1}`
                .toUpperCase()
                .replace(/[^A-Z0-9-]+/g, "-")
                .replace(/-+/g, "-")
                .replace(/^-|-$/g, "")
                .slice(0, 64),
            barcode: v.barcode.trim() || null,
            size: v.size.trim() || null,
            sizeOrder: i,
            colorName: v.colorName.trim() || null,
            colorHex: v.colorHex || null,
            pricePaise: Math.round(v.priceRupees * 100),
            mrpPaise: Math.round(v.mrpRupees * 100),
            onHand: Math.max(0, Number(v.onHand) || 0),
            lowStockThreshold: Math.max(0, Number(v.lowStockThreshold) || 5),
            rackLocation: v.rackLocation.trim() || null,
            sectionId: v.sectionId || null,
            isActive: v.isActive,
            position: i,
          };

          if (v.id) {
            const res = await fetch(`/api/admin/variants/${v.id}`, {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(varPayload),
            });
            if (!res.ok) {
              const err = await res.json().catch(() => ({}));
              throw new Error(formatApiValidationError(err, `Failed to update variant ${v.sku}`));
            }
          } else {
            const res = await fetch(`/api/admin/products/${initialData.id}/variants`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(varPayload),
            });
            if (!res.ok) {
              const err = await res.json().catch(() => ({}));
              throw new Error(formatApiValidationError(err, `Failed to create variant ${v.sku}`));
            }
          }
        }

        // Delete removed variants after replacements are created
        for (const varId of deletedVariantIds) {
          const delRes = await fetch(`/api/admin/variants/${varId}`, { method: "DELETE" });
          if (!delRes.ok) {
            const errData = await delRes.json().catch(() => ({}));
            throw new Error(errData.error?.message || "Failed to delete removed variant");
          }
        }

        setIsDirty(false);
        toast({ title: "Product updated successfully!", variant: "success" });
        router.refresh();
        router.push("/admin/products");
      }
    } catch (err: any) {
      toast({ title: err.message || "An error occurred while saving", variant: "error" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6 pb-16">
      {/* Top sticky bar */}
      <div className="flex flex-col gap-3 rounded border border-line bg-surface p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between sticky top-14 z-20">
        <div className="flex items-center gap-3">
          <Link
            href="/admin/products"
            className="inline-flex size-9 items-center justify-center rounded border border-line bg-page text-muted hover:text-ink transition-colors"
          >
            <ArrowLeft className="size-4" />
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-bold text-ink">
                {isEdit ? `Edit Product: ${initialData.name}` : "Create New Product"}
              </h1>
              {isDirty && (
                <span className="rounded bg-gold/15 px-2 py-0.5 text-[10px] font-bold text-gold-dark uppercase tracking-wider">
                  Unsaved Changes
                </span>
              )}
            </div>
            <p className="text-xs text-muted">
              {isEdit ? `SKU: ${initialData.variants?.[0]?.sku || "N/A"}` : "Fill details below to add inventory."}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Status selector */}
          <div className="flex items-center rounded border border-line bg-page p-1">
            <button
              type="button"
              onClick={() => {
                setStatus("DRAFT");
                setIsDirty(true);
              }}
              className={`rounded px-2.5 py-1 text-xs font-semibold transition-colors ${
                status === "DRAFT" ? "bg-surface text-ink shadow-xs" : "text-muted hover:text-ink"
              }`}
            >
              Draft
            </button>
            <button
              type="button"
              onClick={() => {
                setStatus("PUBLISHED");
                setIsDirty(true);
              }}
              className={`rounded px-2.5 py-1 text-xs font-semibold transition-colors ${
                status === "PUBLISHED" ? "bg-success text-white shadow-xs" : "text-muted hover:text-ink"
              }`}
            >
              Published
            </button>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex min-h-9 items-center gap-1.5 rounded bg-primary px-4 text-xs font-bold text-charcoal hover:bg-primary-dark transition-colors disabled:opacity-50"
          >
            {saving ? <RefreshCw className="size-3.5 animate-spin" /> : <Save className="size-3.5" />}
            <span>{saving ? "Saving..." : isEdit ? "Save Changes" : "Create Product"}</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Left Column (2 Cols): Basic Info, Variants, Images, Specs */}
        <div className="space-y-6 lg:col-span-2">
          {/* 1. Basic Information */}
          <div className="rounded border border-line bg-surface p-5 shadow-xs space-y-4">
            <h2 className="text-sm font-bold text-ink border-b border-line pb-2 flex items-center gap-2">
              <Info className="size-4 text-gold" />
              <span>Basic Information</span>
            </h2>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-ink mb-1">
                  Product Name <span className="text-danger">*</span>
                </label>
                <input
                  type="text"
                  placeholder="e.g. ZenFlex Dual-Layer Eco Yoga Mat"
                  value={name}
                  onChange={handleNameChange}
                  className={`min-h-9 w-full rounded border bg-page px-3 text-xs text-ink placeholder:text-muted focus:border-gold focus:outline-none ${
                    errors.name ? "border-danger" : "border-line"
                  }`}
                />
                {errors.name && <p className="text-[11px] text-danger mt-1">{errors.name}</p>}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-ink mb-1">
                    Slug <span className="text-danger">*</span>
                  </label>
                  <div className="flex items-center gap-1">
                    <input
                      type="text"
                      value={slug}
                      onChange={(e) => {
                        setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-"));
                        setIsSlugManual(true);
                        setIsDirty(true);
                      }}
                      onBlur={(e) => setSlug(generateSlug(e.target.value))}
                      className="min-h-9 w-full rounded border border-line bg-page px-3 text-xs text-ink focus:border-gold focus:outline-none"
                    />
                    <button
                      type="button"
                      title="Regenerate slug from name"
                      onClick={() => {
                        setSlug(generateSlug(name));
                        setIsSlugManual(false);
                        setIsDirty(true);
                      }}
                      className="inline-flex size-9 shrink-0 items-center justify-center rounded border border-line bg-page text-muted hover:text-ink"
                    >
                      <RefreshCw className="size-3.5" />
                    </button>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-semibold text-ink">Brand</label>
                    <div className="flex items-center gap-2">
                      {brandId && brandMode === "idle" && (
                        <button
                          type="button"
                          onClick={() => {
                            const current = brandList.find((b) => b.id === brandId);
                            setBrandNameInput(current?.name || "");
                            setBrandMode("rename");
                          }}
                          className="text-[11px] font-semibold text-muted hover:text-ink cursor-pointer"
                        >
                          Rename
                        </button>
                      )}
                      {brandMode === "idle" && (
                        <button
                          type="button"
                          onClick={() => {
                            setBrandNameInput("");
                            setBrandMode("create");
                          }}
                          className="text-[11px] font-bold text-gold-dark hover:underline cursor-pointer"
                        >
                          + New Brand
                        </button>
                      )}
                    </div>
                  </div>

                  {brandMode === "idle" ? (
                    <select
                      value={brandId}
                      onChange={(e) => {
                        setBrandId(e.target.value);
                        setIsDirty(true);
                      }}
                      className="min-h-9 w-full rounded border border-line bg-page px-3 text-xs text-ink focus:border-gold focus:outline-none"
                    >
                      <option value="">No brand selected</option>
                      {brandList.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={brandNameInput}
                        onChange={(e) => setBrandNameInput(e.target.value)}
                        placeholder={brandMode === "create" ? "Enter new brand name..." : "Rename brand..."}
                        onKeyDown={(e) => {
                          if (e.key === "Escape") {
                            setBrandMode("idle");
                          }
                        }}
                        className="min-h-9 flex-1 rounded border border-gold bg-page px-3 text-xs text-ink focus:outline-none"
                        autoFocus
                      />
                      <button
                        type="button"
                        disabled={savingBrand || !brandNameInput.trim()}
                        onClick={async () => {
                          const trimmed = brandNameInput.trim();
                          if (!trimmed) return;
                          setSavingBrand(true);
                          try {
                            if (brandMode === "create") {
                              const res = await fetch("/api/admin/brands", {
                                method: "POST",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({ name: trimmed }),
                              });
                              const json = await res.json();
                              if (!res.ok || !json.ok) {
                                throw new Error(json.error?.message || "Failed to create brand");
                              }
                              const created: BrandItem = { id: json.data.id, name: trimmed };
                              setBrandList((prev) => [...prev, created].sort((a, b) => a.name.localeCompare(b.name)));
                              setBrandId(created.id);
                              setIsDirty(true);
                              toast({ title: `Brand "${trimmed}" created`, variant: "success" });
                            } else if (brandMode === "rename" && brandId) {
                              const res = await fetch(`/api/admin/brands/${brandId}`, {
                                method: "PATCH",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({ name: trimmed }),
                              });
                              const json = await res.json();
                              if (!res.ok || !json.ok) {
                                throw new Error(json.error?.message || "Failed to rename brand");
                              }
                              setBrandList((prev) =>
                                prev.map((b) => (b.id === brandId ? { ...b, name: trimmed } : b)),
                              );
                              setIsDirty(true);
                              toast({ title: `Brand renamed to "${trimmed}"`, variant: "success" });
                            }
                            setBrandMode("idle");
                          } catch (err: any) {
                            toast({ title: err.message || "Brand update failed", variant: "error" });
                          } finally {
                            setSavingBrand(false);
                          }
                        }}
                        className="min-h-9 rounded bg-ink px-3 text-xs font-bold text-white hover:bg-black disabled:opacity-50"
                      >
                        {savingBrand ? "..." : "Save"}
                      </button>
                      <button
                        type="button"
                        disabled={savingBrand}
                        onClick={() => setBrandMode("idle")}
                        className="min-h-9 rounded border border-line bg-surface px-2.5 text-xs font-semibold text-muted hover:text-ink"
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink mb-1">Description</label>
                <textarea
                  rows={4}
                  placeholder="Detailed product story, material information, and surplus procurement details..."
                  value={description}
                  onChange={(e) => {
                    setDescription(e.target.value);
                    setIsDirty(true);
                  }}
                  className="w-full rounded border border-line bg-page p-3 text-xs text-ink placeholder:text-muted focus:border-gold focus:outline-none"
                />
              </div>

              {/* Tags */}
              <div>
                <label className="block text-xs font-semibold text-ink mb-1">Tags</label>
                <div className="flex flex-wrap items-center gap-1.5 mb-2">
                  {tags.map((t) => (
                    <span
                      key={t}
                      className="inline-flex items-center gap-1 rounded bg-cream border border-gold/30 px-2 py-0.5 text-xs font-medium text-ink"
                    >
                      <span>#{t}</span>
                      <button
                        type="button"
                        onClick={() => removeTag(t)}
                        className="text-muted hover:text-danger"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Add tag and press Enter (e.g. surplus, cotton, summer)"
                    value={tagInput}
                    onChange={(e) => setTagInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addTag();
                      }
                    }}
                    className="min-h-8 flex-1 rounded border border-line bg-page px-3 text-xs text-ink placeholder:text-muted focus:border-gold focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={addTag}
                    className="min-h-8 rounded border border-line bg-surface px-3 text-xs font-semibold text-ink hover:bg-page"
                  >
                    Add
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* 2. Variants & Pricing Matrix */}
          <div className="rounded border border-line bg-surface p-5 shadow-xs space-y-4">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b border-line pb-2">
              <h2 className="text-sm font-bold text-ink flex items-center gap-2">
                <Layers className="size-4 text-gold" />
                <span>Product Variants & Inventory</span>
              </h2>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={addVariant}
                  className="inline-flex min-h-8 items-center gap-1 rounded bg-primary/20 border border-primary px-2.5 text-xs font-bold text-charcoal hover:bg-primary/30"
                >
                  <Plus className="size-3" />
                  <span>Add Variant</span>
                </button>
              </div>
            </div>

            {/* Quick Pricing Bar (MRP + Offer % -> Fixed Selling Price) */}
            <div className="flex flex-wrap items-center gap-3 rounded bg-page p-3 border border-line">
              <div className="text-xs font-semibold text-ink flex items-center gap-1">
                <IndianRupee className="size-3.5 text-gold" />
                <span>Pricing (MRP + Offer %):</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] text-muted">MRP (₹):</span>
                <input
                  type="number"
                  min={1}
                  value={quickMrp}
                  onChange={(e) => handleBulkPricingChange(Number(e.target.value), quickOffer)}
                  className="w-24 min-h-7 rounded border border-line bg-surface px-2 text-xs font-bold text-ink"
                />
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] text-muted">Offer (%):</span>
                <input
                  type="number"
                  min={0}
                  max={99}
                  value={quickOffer}
                  onChange={(e) => handleBulkPricingChange(quickMrp, Number(e.target.value))}
                  className="w-16 min-h-7 rounded border border-line bg-surface px-2 text-xs font-bold text-ink"
                />
              </div>
              <span className="rounded bg-green-100 px-2.5 py-1 text-[11px] font-bold text-green-800">
                Selling: ₹{quickPrice} ({quickOffer}% OFF)
              </span>
              {isEdit && (
                <button
                  type="button"
                  disabled={quickSaving}
                  onClick={applyAndSaveQuickPrice}
                  className="ml-auto inline-flex items-center gap-1.5 rounded bg-charcoal px-3 py-1 text-xs font-bold text-white hover:bg-black transition-colors disabled:opacity-50"
                >
                  {quickSaving ? <RefreshCw className="size-3 animate-spin" /> : <Save className="size-3" />}
                  <span>{quickSaving ? "Saving..." : "Save Prices Now"}</span>
                </button>
              )}
            </div>

            {errors.variants && <p className="text-xs text-danger">{errors.variants}</p>}

            {/* Variants Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-line text-muted">
                    <th className="py-2 px-1">Size</th>
                    <th className="py-2 px-1">Color</th>
                    <th className="py-2 px-1">SKU</th>
                    <th className="py-2 px-1">Barcode</th>
                    <th className="py-2 px-1">Section / Rack</th>
                    <th className="py-2 px-1">MRP (₹)</th>
                    <th className="py-2 px-1">Offer (%)</th>
                    <th className="py-2 px-1">Selling (₹)</th>
                    <th className="py-2 px-1">Stock</th>
                    <th className="py-2 px-1 text-center">Active</th>
                    <th className="py-2 px-1 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {variants.map((v, idx) => {
                    return (
                      <tr key={v.id || `var-${idx}`} className="hover:bg-page/50">
                        <td className="py-2 px-1">
                          <input
                            type="text"
                            value={v.size}
                            placeholder="M, L, XL"
                            onChange={(e) => updateVariant(idx, "size", e.target.value)}
                            className="w-16 min-h-7 rounded border border-line bg-page px-1.5 text-xs text-ink"
                          />
                        </td>
                        <td className="py-2 px-1">
                          <div className="flex items-center gap-1">
                            <input
                              type="color"
                              value={v.colorHex || "#000000"}
                              onChange={(e) => updateVariant(idx, "colorHex", e.target.value)}
                              className="size-6 cursor-pointer rounded border border-line p-0 bg-transparent"
                            />
                            <input
                              type="text"
                              value={v.colorName}
                              placeholder="White"
                              onChange={(e) => updateVariant(idx, "colorName", e.target.value)}
                              className="w-20 min-h-7 rounded border border-line bg-page px-1.5 text-xs text-ink"
                            />
                          </div>
                        </td>
                        <td className="py-2 px-1">
                          <input
                            type="text"
                            value={v.sku}
                            placeholder="AUTO-SKU"
                            onChange={(e) => updateVariant(idx, "sku", e.target.value.toUpperCase())}
                            className="w-28 min-h-7 rounded border border-line bg-page px-1.5 font-mono text-[11px] text-ink uppercase"
                          />
                        </td>
                        <td className="py-2 px-1">
                          <input
                            type="text"
                            value={v.barcode}
                            placeholder="EAN/Barcode"
                            onChange={(e) => updateVariant(idx, "barcode", e.target.value)}
                            className="w-28 min-h-7 rounded border border-line bg-page px-1.5 font-mono text-[11px] text-ink"
                          />
                        </td>
                        <td className="py-2 px-1">
                          <div className="flex flex-col gap-1">
                            <select
                              value={v.sectionId}
                              onChange={(e) => updateVariant(idx, "sectionId", e.target.value)}
                              className="w-28 min-h-6 rounded border border-line bg-page px-1 text-[10px] text-ink"
                            >
                              <option value="">No section</option>
                              {sections.map((s) => (
                                <option key={s.id} value={s.id}>
                                  {s.name}
                                </option>
                              ))}
                            </select>
                            <input
                              type="text"
                              value={v.rackLocation}
                              placeholder="Rack (F1-R4)"
                              onChange={(e) => updateVariant(idx, "rackLocation", e.target.value)}
                              className="w-28 min-h-6 rounded border border-line bg-page px-1.5 text-[10px] text-ink"
                            />
                          </div>
                        </td>
                        <td className="py-2 px-1">
                          <input
                            type="number"
                            min={1}
                            value={v.mrpRupees}
                            onChange={(e) => updateVariant(idx, "mrpRupees", Number(e.target.value))}
                            className="w-20 min-h-7 rounded border border-line bg-page px-1.5 text-xs font-semibold text-ink"
                          />
                        </td>
                        <td className="py-2 px-1">
                          <div className="flex items-center gap-1">
                            <input
                              type="number"
                              min={0}
                              max={99}
                              value={v.offerPercent}
                              onChange={(e) => updateVariant(idx, "offerPercent", Number(e.target.value))}
                              className="w-16 min-h-7 rounded border border-line bg-page px-1.5 text-xs font-semibold text-ink"
                            />
                            <span className="text-[11px] text-muted">%</span>
                          </div>
                        </td>
                        <td className="py-2 px-1">
                          <input
                            type="number"
                            min={1}
                            value={v.priceRupees}
                            onChange={(e) => updateVariant(idx, "priceRupees", Number(e.target.value))}
                            className="w-20 min-h-7 rounded border border-green-300 bg-green-50 px-1.5 text-xs font-bold text-green-800"
                          />
                        </td>
                        <td className="py-2 px-1">
                          <input
                            type="number"
                            value={v.onHand}
                            onChange={(e) => updateVariant(idx, "onHand", Number(e.target.value))}
                            className="w-16 min-h-7 rounded border border-line bg-page px-1.5 text-xs text-ink font-semibold"
                          />
                        </td>
                        <td className="py-2 px-1 text-center">
                          <input
                            type="checkbox"
                            checked={v.isActive}
                            onChange={(e) => updateVariant(idx, "isActive", e.target.checked)}
                            className="size-4 accent-gold"
                          />
                        </td>
                        <td className="py-2 px-1 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              title="Print Barcode Hangtag"
                              onClick={() => {
                                const w = window.open("", "_blank", "width=340,height=260");
                                if (!w) return;
                                const codeText = escapeHtml(v.barcode || v.sku || "GM-TAG");
                                w.document.write(
                                  `<!doctype html><html><head><title>Hangtag</title><style>@page{size:50mm 25mm;margin:2mm;}body{font-family:monospace;margin:0;padding:4px;font-size:10px;line-height:1.2;}.brand{font-weight:bold;font-size:11px;}.name{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin:2px 0;}.code{font-weight:bold;letter-spacing:1px;border-top:1px dashed #000;border-bottom:1px dashed #000;padding:2px 0;margin:3px 0;text-align:center;}.price{display:flex;justify-content:space-between;font-weight:bold;}</style></head><body><div class="brand">GM GARMENTS</div><div class="name">${escapeHtml(name || "Garment")} (${escapeHtml(v.size)} / ${escapeHtml(v.colorName)})</div><div class="code">*${codeText}*</div><div class="price"><span>MRP ₹${v.mrpRupees}</span><span>SELL ₹${v.priceRupees}</span></div><script>window.onload=()=>window.print();</script></body></html>`,
                                );
                                w.document.close();
                              }}
                              className="inline-flex size-7 items-center justify-center rounded text-muted hover:text-ink"
                            >
                              <Printer className="size-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={variants.length <= 1}
                              onClick={() => removeVariant(idx)}
                              className="inline-flex size-7 items-center justify-center rounded text-muted hover:text-danger disabled:opacity-30"
                            >
                              <Trash2 className="size-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* 3. Product Images Gallery */}
          <div className="rounded border border-line bg-surface p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-line pb-2">
              <h2 className="text-sm font-bold text-ink flex items-center gap-2">
                <Sparkles className="size-4 text-gold" />
                <span>Product Images ({images.length})</span>
              </h2>

              <label className="inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded border border-line bg-page px-3 text-xs font-semibold text-ink hover:bg-cream transition-colors">
                <Upload className="size-3.5" />
                <span>Upload Photos</span>
                <input
                  type="file"
                  multiple
                  accept="image/*"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>
            </div>

            {uploadingImages && (
              <div className="flex items-center gap-2 text-xs text-gold-dark font-medium py-2">
                <RefreshCw className="size-3.5 animate-spin" />
                <span>Uploading image buffers to database...</span>
              </div>
            )}

            {images.length === 0 && pendingFiles.length === 0 ? (
              <div className="rounded border border-dashed border-line p-8 text-center text-muted">
                <p className="text-xs">No images uploaded yet. Primary image will appear in storefront listings.</p>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {images.map((img, idx) => (
                  <div
                    key={img.id}
                    className="group relative rounded border border-line bg-page p-1 overflow-hidden"
                  >
                    <div className="relative aspect-square w-full rounded overflow-hidden bg-surface">
                      <Image
                        src={img.url}
                        alt={img.altText}
                        fill
                        className="object-cover"
                        sizes="(max-width: 768px) 50vw, 25vw"
                      />
                      {img.isPrimary && (
                        <span className="absolute top-1 left-1 rounded bg-gold px-1.5 py-0.5 text-[9px] font-bold text-white shadow-xs">
                          PRIMARY
                        </span>
                      )}
                    </div>

                      <div className="mt-2 px-1">
                        <label className="block text-[10px] font-semibold text-muted mb-0.5">
                          Color Tag
                        </label>
                        <select
                          value={(img.variantId && variantColorById.get(img.variantId)) || ""}
                          onChange={(e) => assignImageColor(img.id, e.target.value)}
                          className="w-full rounded border border-line bg-surface px-1.5 py-1 text-[11px] text-ink focus:border-gold focus:outline-none"
                        >
                          <option value="">All Colors (Default)</option>
                          {uniqueVariantColors.map((col) => (
                            <option key={col} value={col}>
                              {col}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="mt-2 flex items-center justify-between px-1">
                      <span className="text-[10px] text-muted font-mono">#{idx + 1}</span>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveImage(idx, "up")}
                          className="size-6 inline-flex items-center justify-center rounded border border-line bg-surface text-muted hover:text-ink disabled:opacity-20"
                          title="Move Left/Up"
                        >
                          <ArrowUp className="size-3" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === images.length - 1}
                          onClick={() => moveImage(idx, "down")}
                          className="size-6 inline-flex items-center justify-center rounded border border-line bg-surface text-muted hover:text-ink disabled:opacity-20"
                          title="Move Right/Down"
                        >
                          <ArrowDown className="size-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteImgId(img.id)}
                          className="size-6 inline-flex items-center justify-center rounded border border-line bg-surface text-muted hover:text-danger"
                          title="Delete image"
                        >
                          <Trash2 className="size-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}

                {pendingFiles.map((item, idx) => (
                  <div
                    key={`pending-${idx}`}
                    className="group relative rounded border border-dashed border-gold/50 bg-cream/30 p-1.5 flex flex-col gap-1.5"
                  >
                    <div className="relative aspect-square w-full rounded overflow-hidden bg-surface">
                      <img
                        src={item.previewUrl}
                        alt={item.file.name}
                        className="h-full w-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          URL.revokeObjectURL(item.previewUrl);
                          setPendingFiles((prev) => prev.filter((_, i) => i !== idx));
                        }}
                        className="absolute top-1 right-1 size-6 inline-flex items-center justify-center rounded bg-surface/90 text-muted hover:text-danger shadow-xs"
                        title="Remove queued image"
                      >
                        <Trash2 className="size-3" />
                      </button>
                    </div>
                    <select
                      value={item.colorName}
                      onChange={(e) => {
                        const col = e.target.value;
                        setPendingFiles((prev) =>
                          prev.map((p, i) => (i === idx ? { ...p, colorName: col } : p)),
                        );
                      }}
                      className="w-full rounded border border-line bg-surface px-1.5 py-1 text-[11px] text-ink focus:border-gold focus:outline-none"
                    >
                      <option value="">All Colors (Default)</option>
                      {uniqueVariantColors.map((col) => (
                        <option key={col} value={col}>
                          {col}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 4. Specifications & Highlights */}
          <div className="rounded border border-line bg-surface p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-line pb-2">
              <h2 className="text-sm font-bold text-ink">Technical Specifications & Highlights</h2>
              <button
                type="button"
                onClick={addSpec}
                className="inline-flex min-h-7 items-center gap-1 rounded border border-line bg-page px-2 text-xs font-semibold text-ink hover:bg-cream"
              >
                <Plus className="size-3" />
                <span>Add Row</span>
              </button>
            </div>

            <div className="space-y-2">
              {specs.map((row, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <input
                    type="text"
                    placeholder="Key (e.g. Fabric, Fit, Pattern)"
                    value={row.key}
                    onChange={(e) => updateSpec(idx, "key", e.target.value)}
                    className="w-1/3 min-h-8 rounded border border-line bg-page px-2.5 text-xs text-ink placeholder:text-muted"
                  />
                  <input
                    type="text"
                    placeholder="Value (e.g. 100% Combed Cotton)"
                    value={row.value}
                    onChange={(e) => updateSpec(idx, "value", e.target.value)}
                    className="flex-1 min-h-8 rounded border border-line bg-page px-2.5 text-xs text-ink placeholder:text-muted"
                  />
                  <button
                    type="button"
                    onClick={() => removeSpec(idx)}
                    className="inline-flex size-8 shrink-0 items-center justify-center rounded text-muted hover:text-danger"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Column (1 Col): Category, Compliance, Badges */}
        <div className="space-y-6">
          {/* Category Picker Card */}
          <div className="rounded border border-line bg-surface p-5 shadow-xs space-y-3">
            <h2 className="text-sm font-bold text-ink border-b border-line pb-2">
              Category <span className="text-danger">*</span>
            </h2>

            <div>
              <label className="block text-xs font-semibold text-muted mb-1">
                Assign Storefront Category
              </label>
              <select
                value={categoryId}
                onChange={(e) => {
                  setCategoryId(e.target.value);
                  setIsDirty(true);
                }}
                className={`min-h-9 w-full rounded border bg-page px-3 text-xs text-ink focus:border-gold focus:outline-none ${
                  errors.categoryId ? "border-danger" : "border-line"
                }`}
              >
                <option value="">Select a category...</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.parentId ? `↳ ${c.name} (${c.path})` : c.name}
                  </option>
                ))}
              </select>
              {errors.categoryId && (
                <p className="text-[11px] text-danger mt-1">{errors.categoryId}</p>
              )}
            </div>

            <p className="text-[11px] text-muted">
              Choose the leaf sub-category for accurate filtering on the storefront.
            </p>
          </div>

          {/* Visibility & Badges */}
          <div className="rounded border border-line bg-surface p-5 shadow-xs space-y-4">
            <h2 className="text-sm font-bold text-ink border-b border-line pb-2">Visibility & Badges</h2>

            <div className="space-y-3">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isFeatured}
                  onChange={(e) => {
                    setIsFeatured(e.target.checked);
                    setIsDirty(true);
                  }}
                  className="size-4 accent-gold"
                />
                <div className="text-xs">
                  <span className="font-semibold text-ink">Featured Product</span>
                  <p className="text-muted text-[11px]">Showcase in homepage carousel and special spots</p>
                </div>
              </label>

              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isTrending}
                  onChange={(e) => {
                    setIsTrending(e.target.checked);
                    setIsDirty(true);
                  }}
                  className="size-4 accent-gold"
                />
                <div className="text-xs">
                  <span className="font-semibold text-ink">Trending Surplus</span>
                  <p className="text-muted text-[11px]">Mark with "Hot Surplus" badge</p>
                </div>
              </label>
            </div>
          </div>

          {/* Tax & Compliance Card */}
          <div className="rounded border border-line bg-surface p-5 shadow-xs space-y-3">
            <h2 className="text-sm font-bold text-ink border-b border-line pb-2">Compliance & GST</h2>

            <div>
              <label className="block text-xs font-semibold text-muted mb-1">HSN Code</label>
              <input
                type="text"
                value={hsnCode}
                onChange={(e) => {
                  setHsnCode(e.target.value);
                  setIsDirty(true);
                }}
                className="min-h-9 w-full rounded border border-line bg-page px-3 text-xs text-ink"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-semibold text-muted mb-1">GST Rate (%)</label>
                <select
                  value={gstRate}
                  onChange={(e) => {
                    setGstRate(Number(e.target.value));
                    setIsDirty(true);
                  }}
                  className="min-h-9 w-full rounded border border-line bg-page px-3 text-xs text-ink"
                >
                  <option value={0}>0%</option>
                  <option value={5}>5% (Garments &lt; ₹1k)</option>
                  <option value={12}>12% (Garments &gt; ₹1k)</option>
                  <option value={18}>18% (Accessories)</option>
                  <option value={28}>28% (Special)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-muted mb-1">Origin</label>
                <input
                  type="text"
                  value={countryOfOrigin}
                  onChange={(e) => {
                    setCountryOfOrigin(e.target.value);
                    setIsDirty(true);
                  }}
                  className="min-h-9 w-full rounded border border-line bg-page px-3 text-xs text-ink"
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Floating Action Bar when unsaved changes exist */}
      {isDirty && (
        <div className="fixed bottom-6 right-6 z-40 flex items-center gap-3 rounded-xl border border-line bg-surface p-3 shadow-xl backdrop-blur-md">
          <span className="text-xs font-medium text-ink hidden sm:inline">You have unsaved changes</span>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex min-h-9 items-center gap-2 rounded-lg bg-primary px-4 text-xs font-bold text-charcoal hover:bg-primary-dark transition-all shadow-sm disabled:opacity-50"
          >
            {saving ? <RefreshCw className="size-3.5 animate-spin" /> : <Save className="size-3.5" />}
            <span>{saving ? "Saving..." : isEdit ? "Save Changes" : "Create Product"}</span>
          </button>
        </div>
      )}

      {/* Confirm Image Delete Dialog */}
      <ConfirmDialog
        isOpen={Boolean(confirmDeleteImgId)}
        title="Delete Image"
        message="Are you sure you want to remove this photo? This will permanently delete the asset."
        confirmLabel="Delete Image"
        isDestructive={true}
        onConfirm={() => {
          if (confirmDeleteImgId) deleteImage(confirmDeleteImgId);
        }}
        onCancel={() => setConfirmDeleteImgId(null)}
      />
    </form>
  );
}
