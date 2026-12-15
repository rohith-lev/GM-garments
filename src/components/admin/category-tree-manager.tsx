"use client";

import * as React from "react";
import Image from "next/image";
import {
  ChevronRight,
  ChevronDown,
  Plus,
  Edit2,
  Trash2,
  ArrowUp,
  ArrowDown,
  Folder,
  FolderOpen,
  Tag,
  Check,
  X,
  RefreshCw,
  AlertCircle,
  Eye,
  EyeOff,
  Upload,
} from "lucide-react";
import { useToast } from "@/components/ui/toast";
import { ConfirmDialog } from "@/components/admin/confirm-dialog";

export type CategoryNode = {
  id: string;
  name: string;
  slug: string;
  path: string;
  parentId: string | null;
  description: string | null;
  iconName: string | null;
  imagePublicId: string | null;
  position: number;
  isActive: boolean;
  showInNav: boolean;
  productCount: number;
  childCount: number;
  children?: CategoryNode[];
};

export function CategoryTreeManager({ initialCategories }: { initialCategories: CategoryNode[] }) {
  const { toast } = useToast();
  const [categories, setCategories] = React.useState<CategoryNode[]>(initialCategories);
  const [expandedIds, setExpandedIds] = React.useState<Set<string>>(new Set(initialCategories.map((c) => c.id)));
  const [loading, setLoading] = React.useState(false);

  // Modal State
  const [modalOpen, setModalOpen] = React.useState(false);
  const [editingCategory, setEditingCategory] = React.useState<CategoryNode | null>(null);
  const [parentForNewChild, setParentForNewChild] = React.useState<string | null>(null);

  // Form Fields
  const [formName, setFormName] = React.useState("");
  const [formSlug, setFormSlug] = React.useState("");
  const [formParentId, setFormParentId] = React.useState<string>("");
  const [formDescription, setFormDescription] = React.useState("");
  const [formIsActive, setFormIsActive] = React.useState(true);
  const [formShowInNav, setFormShowInNav] = React.useState(true);
  const [formIconName, setFormIconName] = React.useState("");
  const [formErrors, setFormErrors] = React.useState<Record<string, string>>({});
  const [submitting, setSubmitting] = React.useState(false);

  // Delete State
  const [deleteTarget, setDeleteTarget] = React.useState<CategoryNode | null>(null);
  const [deleting, setDeleting] = React.useState(false);

  // Refresh data from API
  const refreshCategories = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/categories");
      const json = await res.json();
      if (json.ok) {
        setCategories(json.data.items);
      }
    } catch {
      toast({ title: "Failed to reload categories", variant: "error" });
    } finally {
      setLoading(false);
    }
  };

  // Build tree from flat items
  const tree = React.useMemo(() => {
    const map = new Map<string, CategoryNode>();
    const roots: CategoryNode[] = [];

    // Clone categories with empty children
    categories.forEach((cat) => {
      map.set(cat.id, { ...cat, children: [] });
    });

    // Populate children
    categories.forEach((cat) => {
      const node = map.get(cat.id)!;
      if (cat.parentId && map.has(cat.parentId)) {
        map.get(cat.parentId)!.children!.push(node);
      } else {
        roots.push(node);
      }
    });

    // Sort by position
    const sortNodes = (nodes: CategoryNode[]) => {
      nodes.sort((a, b) => a.position - b.position);
      nodes.forEach((n) => {
        if (n.children && n.children.length > 0) {
          sortNodes(n.children);
        }
      });
    };
    sortNodes(roots);

    return roots;
  }, [categories]);

  // Expand / Collapse toggles
  const toggleExpand = (id: string) => {
    const next = new Set(expandedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setExpandedIds(next);
  };

  const expandAll = () => {
    setExpandedIds(new Set(categories.map((c) => c.id)));
  };

  const collapseAll = () => {
    setExpandedIds(new Set());
  };

  // Open modal for Create Root
  const openCreateRoot = () => {
    setEditingCategory(null);
    setParentForNewChild(null);
    setFormName("");
    setFormSlug("");
    setFormParentId("");
    setFormDescription("");
    setFormIsActive(true);
    setFormShowInNav(true);
    setFormIconName("");
    setFormErrors({});
    setModalOpen(true);
  };

  // Open modal for Create Child
  const openCreateChild = (parentId: string) => {
    setEditingCategory(null);
    setParentForNewChild(parentId);
    setFormName("");
    setFormSlug("");
    setFormParentId(parentId);
    setFormDescription("");
    setFormIsActive(true);
    setFormShowInNav(true);
    setFormIconName("");
    setFormErrors({});
    setModalOpen(true);
  };

  // Open modal for Edit
  const openEdit = (cat: CategoryNode) => {
    setEditingCategory(cat);
    setParentForNewChild(null);
    setFormName(cat.name);
    setFormSlug(cat.slug);
    setFormParentId(cat.parentId || "");
    setFormDescription(cat.description || "");
    setFormIsActive(cat.isActive);
    setFormShowInNav(cat.showInNav);
    setFormIconName(cat.iconName || "");
    setFormErrors({});
    setModalOpen(true);
  };

  const generateSlug = (val: string) => {
    return val
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");
  };

  // Category descendant check for cycle prevention via parentId chain
  const isDescendant = (candidateParentId: string, currentId: string): boolean => {
    if (!candidateParentId || candidateParentId === currentId) return true;
    const byId = new Map(categories.map((c) => [c.id, c]));
    const visited = new Set<string>();
    let cursor = byId.get(candidateParentId);
    while (cursor && !visited.has(cursor.id)) {
      if (cursor.id === currentId || cursor.parentId === currentId) return true;
      visited.add(cursor.id);
      cursor = cursor.parentId ? byId.get(cursor.parentId) : undefined;
    }
    return false;
  };

  // Submit Modal
  const handleModalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errors: Record<string, string> = {};

    if (!formName.trim() || formName.length < 2) {
      errors.name = "Category name must be at least 2 characters.";
    }

    if (editingCategory && formParentId) {
      if (formParentId === editingCategory.id) {
        errors.parentId = "A category cannot be its own parent.";
      } else if (isDescendant(formParentId, editingCategory.id)) {
        errors.parentId = "Cycle detected: cannot select a descendant category as parent.";
      }
    }

    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }

    setSubmitting(true);
    try {
      if (editingCategory) {
        // UPDATE
        const payload: any = {
          name: formName.trim(),
          slug: formSlug.trim() || generateSlug(formName),
          parentId: formParentId || null,
          description: formDescription.trim() || null,
          isActive: formIsActive,
          showInNav: formShowInNav,
          iconName: formIconName.trim() || null,
        };

        const res = await fetch(`/api/admin/categories/${editingCategory.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });

        if (!res.ok) {
          const err = await res.json();
          throw new Error(err.error?.message || err.message || "Failed to update category");
        }

        toast({ title: "Category updated successfully", variant: "success" });
      } else {
        // CREATE
        const payload: any = {
          name: formName.trim(),
          slug: formSlug.trim() || generateSlug(formName),
          parentId: formParentId || null,
          description: formDescription.trim() || null,
          isActive: formIsActive,
          showInNav: formShowInNav,
          iconName: formIconName.trim() || null,
          position: categories.length,
        };

        const res = await fetch("/api/admin/categories", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });

        if (!res.ok) {
          const err = await res.json();
          throw new Error(err.error?.message || err.message || "Failed to create category");
        }

        toast({ title: "Category created successfully", variant: "success" });
      }

      setModalOpen(false);
      await refreshCategories();
    } catch (err: any) {
      toast({ title: err.message || "An error occurred", variant: "error" });
    } finally {
      setSubmitting(false);
    }
  };

  // Toggle Active
  const handleToggleActive = async (cat: CategoryNode) => {
    try {
      const res = await fetch(`/api/admin/categories/${cat.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !cat.isActive }),
      });

      if (!res.ok) throw new Error("Failed to update status");
      toast({
        title: `Category ${!cat.isActive ? "activated" : "deactivated"}`,
        variant: "success",
      });
      await refreshCategories();
    } catch (err: any) {
      toast({ title: err.message || "Failed to update status", variant: "error" });
    }
  };

  // Move Category (Up / Down among siblings)
  const handleMoveSibling = async (cat: CategoryNode, direction: "up" | "down") => {
    // Siblings have same parentId
    const siblings = categories
      .filter((c) => c.parentId === cat.parentId)
      .sort((a, b) => a.position - b.position);

    const index = siblings.findIndex((c) => c.id === cat.id);
    if (index === -1) return;

    const targetIndex = direction === "up" ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= siblings.length) return;

    const swapped = [...siblings];
    const [moved] = swapped.splice(index, 1);
    if (!moved) return;
    swapped.splice(targetIndex, 0, moved);

    const reorderedItems = swapped.map((item, idx) => ({
      id: item.id,
      position: idx,
      parentId: item.parentId,
    }));

    try {
      const res = await fetch("/api/admin/categories/reorder", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: reorderedItems }),
      });

      if (!res.ok) throw new Error("Failed to reorder categories");
      await refreshCategories();
    } catch (err: any) {
      toast({ title: err.message || "Reorder failed", variant: "error" });
    }
  };

  // Delete Category
  const handleDelete = async () => {
    if (!deleteTarget) return;

    setDeleting(true);
    try {
      const res = await fetch(`/api/admin/categories/${deleteTarget.id}`, {
        method: "DELETE",
      });

      if (!res.ok) {
        const json = await res.json();
        throw new Error(
          json.error?.message ||
            json.message ||
            "Cannot delete category: ensure no active products or subcategories remain.",
        );
      }

      toast({ title: "Category deleted successfully", variant: "success" });
      setDeleteTarget(null);
      await refreshCategories();
    } catch (err: any) {
      toast({ title: err.message || "Failed to delete category", variant: "error" });
    } finally {
      setDeleting(false);
    }
  };

  // Recursive tree renderer
  const renderNode = (node: CategoryNode, depth = 0) => {
    const hasChildren = node.children && node.children.length > 0;
    const isExpanded = expandedIds.has(node.id);

    return (
      <div key={node.id} className="space-y-1">
        <div
          className={`flex items-center justify-between rounded border border-line bg-surface p-2.5 transition-colors hover:bg-page/60 ${
            !node.isActive ? "opacity-60 bg-page/30" : ""
          }`}
          style={{ marginLeft: `${depth * 28}px` }}
        >
          {/* Left section: expand arrow, icon, name, slug, count */}
          <div className="flex items-center gap-2">
            {hasChildren ? (
              <button
                type="button"
                onClick={() => toggleExpand(node.id)}
                className="size-6 inline-flex items-center justify-center rounded text-muted hover:text-ink hover:bg-page"
              >
                {isExpanded ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
              </button>
            ) : (
              <span className="size-6 inline-flex items-center justify-center text-muted/40">
                <span className="size-1 rounded-full bg-muted/40" />
              </span>
            )}

            <div className="inline-flex size-7 items-center justify-center rounded bg-cream text-gold-dark">
              {isExpanded && hasChildren ? <FolderOpen className="size-4" /> : <Folder className="size-4" />}
            </div>

            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-ink">{node.name}</span>
                <span className="font-mono text-[11px] text-muted">{node.path}</span>
                {!node.isActive && (
                  <span className="rounded bg-red-100 px-1.5 py-0.5 text-[10px] font-bold text-red-700">
                    INACTIVE
                  </span>
                )}
                {node.showInNav && (
                  <span className="rounded bg-gold/15 px-1.5 py-0.5 text-[10px] font-semibold text-gold-dark">
                    NAV
                  </span>
                )}
              </div>
              <p className="text-[11px] text-muted">
                {node.productCount} products · {node.childCount} subcategories
              </p>
            </div>
          </div>

          {/* Right section: actions */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => handleToggleActive(node)}
              title={node.isActive ? "Deactivate category" : "Activate category"}
              className={`size-7 inline-flex items-center justify-center rounded border border-line transition-colors ${
                node.isActive ? "bg-surface text-green-700 hover:bg-green-50" : "bg-page text-muted hover:text-ink"
              }`}
            >
              {node.isActive ? <Eye className="size-3.5" /> : <EyeOff className="size-3.5" />}
            </button>

            <button
              type="button"
              onClick={() => handleMoveSibling(node, "up")}
              title="Move Up"
              className="size-7 inline-flex items-center justify-center rounded border border-line bg-surface text-muted hover:text-ink hover:bg-page"
            >
              <ArrowUp className="size-3.5" />
            </button>

            <button
              type="button"
              onClick={() => handleMoveSibling(node, "down")}
              title="Move Down"
              className="size-7 inline-flex items-center justify-center rounded border border-line bg-surface text-muted hover:text-ink hover:bg-page"
            >
              <ArrowDown className="size-3.5" />
            </button>

            <button
              type="button"
              onClick={() => openCreateChild(node.id)}
              className="inline-flex min-h-7 items-center gap-1 rounded border border-line bg-surface px-2 text-[11px] font-semibold text-ink hover:bg-cream"
              title="Add sub-category"
            >
              <Plus className="size-3" />
              <span>Child</span>
            </button>

            <button
              type="button"
              onClick={() => openEdit(node)}
              className="size-7 inline-flex items-center justify-center rounded border border-line bg-surface text-muted hover:text-ink hover:bg-page"
              title="Edit category"
            >
              <Edit2 className="size-3.5" />
            </button>

            <button
              type="button"
              onClick={() => setDeleteTarget(node)}
              className="size-7 inline-flex items-center justify-center rounded border border-line bg-surface text-muted hover:text-danger hover:bg-red-50"
              title="Delete category"
            >
              <Trash2 className="size-3.5" />
            </button>
          </div>
        </div>

        {/* Children Render */}
        {hasChildren && isExpanded && (
          <div className="space-y-1">{node.children!.map((child) => renderNode(child, depth + 1))}</div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-4 pb-16">
      {/* Top Header */}
      <div className="flex flex-col gap-3 rounded border border-line bg-surface p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-ink">Categories Hierarchy ({categories.length})</h1>
          <p className="text-xs text-muted">
            Manage storefront category trees, parent-child relations, nav visibility and positions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={expandAll}
            className="inline-flex min-h-9 items-center rounded border border-line bg-surface px-3 text-xs font-semibold text-ink hover:bg-page"
          >
            Expand All
          </button>
          <button
            type="button"
            onClick={collapseAll}
            className="inline-flex min-h-9 items-center rounded border border-line bg-surface px-3 text-xs font-semibold text-ink hover:bg-page"
          >
            Collapse All
          </button>
          <button
            type="button"
            onClick={refreshCategories}
            className="inline-flex min-h-9 items-center justify-center rounded border border-line bg-surface px-2.5 text-muted hover:text-ink"
            title="Refresh categories"
          >
            <RefreshCw className={`size-3.5 ${loading ? "animate-spin" : ""}`} />
          </button>
          <button
            type="button"
            onClick={openCreateRoot}
            className="inline-flex min-h-9 items-center gap-1.5 rounded bg-primary px-3 text-xs font-bold text-charcoal hover:bg-primary-dark transition-colors"
          >
            <Plus className="size-3.5" />
            <span>Add Root Category</span>
          </button>
        </div>
      </div>

      {/* Categories Tree */}
      <div className="space-y-2">
        {tree.length === 0 ? (
          <div className="rounded border border-dashed border-line bg-surface p-12 text-center text-muted">
            <p className="text-xs">No categories found in database. Create your first root category above.</p>
          </div>
        ) : (
          tree.map((rootNode) => renderNode(rootNode, 0))
        )}
      </div>

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-lg rounded-md border border-line bg-surface p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <h2 className="text-sm font-bold text-ink">
                {editingCategory
                  ? `Edit Category: ${editingCategory.name}`
                  : parentForNewChild
                  ? `Add Subcategory under ${categories.find((c) => c.id === parentForNewChild)?.name}`
                  : "Add Root Category"}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-muted hover:text-ink"
              >
                <X className="size-4" />
              </button>
            </div>

            <form onSubmit={handleModalSubmit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-ink mb-1">
                  Name <span className="text-danger">*</span>
                </label>
                <input
                  type="text"
                  placeholder="e.g. Activewear & Fitness"
                  value={formName}
                  onChange={(e) => {
                    setFormName(e.target.value);
                    if (!editingCategory) setFormSlug(generateSlug(e.target.value));
                  }}
                  className={`min-h-9 w-full rounded border bg-page px-3 text-xs text-ink focus:border-gold focus:outline-none ${
                    formErrors.name ? "border-danger" : "border-line"
                  }`}
                />
                {formErrors.name && <p className="text-[11px] text-danger mt-1">{formErrors.name}</p>}
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink mb-1">Slug</label>
                <input
                  type="text"
                  placeholder="auto-generated-slug"
                  value={formSlug}
                  onChange={(e) => setFormSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-"))}
                  onBlur={(e) => setFormSlug(generateSlug(e.target.value))}
                  className="min-h-9 w-full rounded border border-line bg-page px-3 text-xs text-ink focus:border-gold focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink mb-1">Parent Category</label>
                <select
                  value={formParentId}
                  onChange={(e) => setFormParentId(e.target.value)}
                  className={`min-h-9 w-full rounded border bg-page px-3 text-xs text-ink focus:border-gold focus:outline-none ${
                    formErrors.parentId ? "border-danger" : "border-line"
                  }`}
                >
                  <option value="">None (Top-Level Root Category)</option>
                  {categories
                    .filter((c) => !editingCategory || c.id !== editingCategory.id)
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.path})
                      </option>
                    ))}
                </select>
                {formErrors.parentId && (
                  <p className="text-[11px] text-danger mt-1">{formErrors.parentId}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink mb-1">Description</label>
                <textarea
                  rows={2}
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  placeholder="Short description for storefront category browsing..."
                  className="w-full rounded border border-line bg-page p-2.5 text-xs text-ink placeholder:text-muted focus:border-gold focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formIsActive}
                    onChange={(e) => setFormIsActive(e.target.checked)}
                    className="size-4 accent-gold"
                  />
                  <span className="text-xs font-semibold text-ink">Active in Store</span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formShowInNav}
                    onChange={(e) => setFormShowInNav(e.target.checked)}
                    className="size-4 accent-gold"
                  />
                  <span className="text-xs font-semibold text-ink">Show in Navigation</span>
                </label>
              </div>

              <div className="flex justify-end gap-2 border-t border-line pt-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="min-h-9 rounded border border-line bg-page px-3.5 text-xs font-semibold text-muted hover:text-ink"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="min-h-9 rounded bg-primary px-4 text-xs font-bold text-charcoal hover:bg-primary-dark transition-colors disabled:opacity-50"
                >
                  {submitting ? "Saving..." : editingCategory ? "Save Changes" : "Create Category"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation */}
      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        title="Delete Category"
        message={`Are you sure you want to delete category "${deleteTarget?.name}"? Deletion will be rejected if it contains active products or child subcategories.`}
        confirmLabel="Confirm Delete"
        isDestructive={true}
        isLoading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
