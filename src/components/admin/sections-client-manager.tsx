"use client";

import * as React from "react";
import {
  Plus,
  Trash2,
  Layers,
  Monitor,
  KeyRound,
  CheckCircle2,
  Edit2,
  Check,
  X,
  Users,
  ExternalLink,
  Shield,
  MessageSquare,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";

export interface SectionRow {
  id: string;
  name: string;
  code: string;
  floor: string | null;
  isActive: boolean;
  _count: { terminals: number; variants: number; orders: number };
}

export interface TerminalRow {
  id: string;
  name: string;
  code: string;
  defaultSectionId: string | null;
  invoicePrefix: string;
  isActive: boolean;
  defaultSection: { id: string; name: string; code: string } | null;
  _count: { orders: number };
}

export interface StaffRow {
  id: string;
  name: string | null;
  email: string | null;
  phone: string | null;
  role: string;
  isActive: boolean;
  hasOverridePin: boolean;
  billedOrdersCount: number;
  createdAt: string;
}

interface Props {
  initialSections: SectionRow[];
  initialTerminals: TerminalRow[];
  hasOverridePin: boolean;
  canManageStaff: boolean;
  initialSmsOtpEnabled?: boolean;
  fast2SmsConfigured?: boolean;
  currentUserId: string;
  posUrl: string;
  initialStaff: StaffRow[];
}

export function SectionsClientManager({
  initialSections,
  initialTerminals,
  hasOverridePin,
  canManageStaff,
  initialSmsOtpEnabled = true,
  fast2SmsConfigured = false,
  currentUserId,
  posUrl,
  initialStaff,
}: Props) {
  const { toast } = useToast();
  const [sections, setSections] = React.useState<SectionRow[]>(initialSections);
  const [terminals, setTerminals] = React.useState<TerminalRow[]>(initialTerminals);
  const [staff, setStaff] = React.useState<StaffRow[]>(initialStaff);
  const [pinConfigured, setPinConfigured] = React.useState(hasOverridePin);
  const [smsOtpEnabled, setSmsOtpEnabled] = React.useState(initialSmsOtpEnabled);
  const [savingOtpToggle, setSavingOtpToggle] = React.useState(false);

  // New Section form
  const [secName, setSecName] = React.useState("");
  const [secCode, setSecCode] = React.useState("");
  const [secFloor, setSecFloor] = React.useState("");
  const [savingSection, setSavingSection] = React.useState(false);

  // Edit Section state
  const [editingSecId, setEditingSecId] = React.useState<string | null>(null);
  const [editSecName, setEditSecName] = React.useState("");
  const [editSecCode, setEditSecCode] = React.useState("");
  const [editSecFloor, setEditSecFloor] = React.useState("");

  // New Terminal form
  const [termName, setTermName] = React.useState("");
  const [termCode, setTermCode] = React.useState("");
  const [termPrefix, setTermPrefix] = React.useState("POS");
  const [termSectionId, setTermSectionId] = React.useState("");
  const [savingTerminal, setSavingTerminal] = React.useState(false);

  // Edit Terminal state
  const [editingTermId, setEditingTermId] = React.useState<string | null>(null);
  const [editTermName, setEditTermName] = React.useState("");
  const [editTermCode, setEditTermCode] = React.useState("");
  const [editTermPrefix, setEditTermPrefix] = React.useState("");
  const [editTermSectionId, setEditTermSectionId] = React.useState("");

  // Manager PIN
  const [pin, setPin] = React.useState("");
  const [savingPin, setSavingPin] = React.useState(false);

  // New Staff form
  const [empName, setEmpName] = React.useState("");
  const [empEmail, setEmpEmail] = React.useState("");
  const [empPhone, setEmpPhone] = React.useState("");
  const [empRole, setEmpRole] = React.useState<"STAFF" | "MANAGER">("STAFF");
  const [empPassword, setEmpPassword] = React.useState("");
  const [savingStaff, setSavingStaff] = React.useState(false);

  // Reset Password inline
  const [resetId, setResetId] = React.useState<string | null>(null);
  const [resetPassword, setResetPassword] = React.useState("");

  async function handleCreateSection(e: React.FormEvent) {
    e.preventDefault();
    setSavingSection(true);
    try {
      const res = await fetch("/api/admin/sections", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: secName, code: secCode, floor: secFloor || null }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error?.message || "Failed to add section");
      setSections((prev) =>
        [...prev, json.data.section].sort((a, b) => a.name.localeCompare(b.name)),
      );
      setSecName("");
      setSecCode("");
      setSecFloor("");
      toast({ title: "Store section added", variant: "success" });
    } catch (err: any) {
      toast({ title: err.message || "Error adding section", variant: "error" });
    } finally {
      setSavingSection(false);
    }
  }

  async function handleSaveSectionEdit(id: string) {
    try {
      const res = await fetch(`/api/admin/sections/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editSecName,
          code: editSecCode,
          floor: editSecFloor || null,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error?.message || "Failed to update section");
      setSections((prev) => prev.map((s) => (s.id === id ? json.data.section : s)));
      setEditingSecId(null);
      toast({ title: "Section updated", variant: "success" });
    } catch (err: any) {
      toast({ title: err.message || "Update failed", variant: "error" });
    }
  }

  async function handleToggleSection(s: SectionRow) {
    try {
      const res = await fetch(`/api/admin/sections/${s.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !s.isActive }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error?.message || "Update failed");
      setSections((prev) => prev.map((row) => (row.id === s.id ? json.data.section : row)));
    } catch (err: any) {
      toast({ title: err.message || "Failed to update section", variant: "error" });
    }
  }

  async function handleDeleteSection(id: string) {
    try {
      const res = await fetch(`/api/admin/sections/${id}`, { method: "DELETE" });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error?.message || "Delete failed");
      if (json.data.archived) {
        setSections((prev) => prev.map((s) => (s.id === id ? { ...s, isActive: false } : s)));
        toast({ title: "Section deactivated (has past orders)", variant: "info" });
      } else {
        setSections((prev) => prev.filter((s) => s.id !== id));
        toast({ title: "Section removed", variant: "success" });
      }
    } catch (err: any) {
      toast({ title: err.message || "Failed to remove section", variant: "error" });
    }
  }

  async function handleCreateTerminal(e: React.FormEvent) {
    e.preventDefault();
    setSavingTerminal(true);
    try {
      const res = await fetch("/api/admin/terminals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: termName,
          code: termCode,
          invoicePrefix: termPrefix || "POS",
          defaultSectionId: termSectionId || null,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error?.message || "Failed to add counter");
      setTerminals((prev) =>
        [...prev, json.data.terminal].sort((a, b) => a.name.localeCompare(b.name)),
      );
      setTermName("");
      setTermCode("");
      setTermPrefix("POS");
      setTermSectionId("");
      toast({ title: "POS counter added", variant: "success" });
    } catch (err: any) {
      toast({ title: err.message || "Error adding counter", variant: "error" });
    } finally {
      setSavingTerminal(false);
    }
  }

  async function handleSaveTerminalEdit(id: string) {
    try {
      const res = await fetch(`/api/admin/terminals/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editTermName,
          code: editTermCode,
          invoicePrefix: editTermPrefix || "POS",
          defaultSectionId: editTermSectionId || null,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error?.message || "Failed to update counter");
      setTerminals((prev) => prev.map((t) => (t.id === id ? json.data.terminal : t)));
      setEditingTermId(null);
      toast({ title: "Counter updated", variant: "success" });
    } catch (err: any) {
      toast({ title: err.message || "Update failed", variant: "error" });
    }
  }

  async function handleToggleTerminal(t: TerminalRow) {
    try {
      const res = await fetch(`/api/admin/terminals/${t.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !t.isActive }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error?.message || "Update failed");
      setTerminals((prev) => prev.map((row) => (row.id === t.id ? json.data.terminal : row)));
    } catch (err: any) {
      toast({ title: err.message || "Failed to update counter", variant: "error" });
    }
  }

  async function handleDeleteTerminal(id: string) {
    try {
      const res = await fetch(`/api/admin/terminals/${id}`, { method: "DELETE" });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error?.message || "Delete failed");
      if (json.data.archived) {
        setTerminals((prev) => prev.map((t) => (t.id === id ? { ...t, isActive: false } : t)));
        toast({ title: "Counter deactivated (has past orders)", variant: "info" });
      } else {
        setTerminals((prev) => prev.filter((t) => t.id !== id));
        toast({ title: "Counter removed", variant: "success" });
      }
    } catch (err: any) {
      toast({ title: err.message || "Failed to remove counter", variant: "error" });
    }
  }

  async function handleSavePin(e: React.FormEvent) {
    e.preventDefault();
    if (!pin.trim()) return;
    setSavingPin(true);
    try {
      const res = await fetch("/api/admin/pos/override-pin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin: pin.trim() }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error?.message || "Failed to update PIN");
      setPinConfigured(Boolean(json.data.configured));
      setPin("");
      toast({ title: "Manager override PIN saved", variant: "success" });
    } catch (err: any) {
      toast({ title: err.message || "Invalid PIN", variant: "error" });
    } finally {
      setSavingPin(false);
    }
  }

  async function handleClearPin() {
    setSavingPin(true);
    try {
      const res = await fetch("/api/admin/pos/override-pin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin: null }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error?.message || "Failed to clear PIN");
      setPinConfigured(false);
      toast({ title: "Override PIN cleared", variant: "info" });
    } catch (err: any) {
      toast({ title: err.message || "Failed to clear PIN", variant: "error" });
    } finally {
      setSavingPin(false);
    }
  }

  async function handleCreateStaff(e: React.FormEvent) {
    e.preventDefault();
    setSavingStaff(true);
    try {
      const res = await fetch("/api/admin/staff", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: empName,
          email: empEmail,
          phone: empPhone || undefined,
          role: empRole,
          password: empPassword,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error?.message || "Failed to create employee");
      setStaff((prev) => [...prev, json.data.employee]);
      setEmpName("");
      setEmpEmail("");
      setEmpPhone("");
      setEmpRole("STAFF");
      setEmpPassword("");
      toast({ title: "Employee POS account created", variant: "success" });
    } catch (err: any) {
      toast({ title: err.message || "Failed to create employee", variant: "error" });
    } finally {
      setSavingStaff(false);
    }
  }

  async function handleToggleStaff(emp: StaffRow) {
    try {
      const res = await fetch(`/api/admin/staff/${emp.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !emp.isActive }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error?.message || "Update failed");
      setStaff((prev) => prev.map((s) => (s.id === emp.id ? json.data.employee : s)));
      toast({
        title: json.data.employee.isActive ? "Employee activated" : "Employee deactivated",
        variant: "success",
      });
    } catch (err: any) {
      toast({ title: err.message || "Update failed", variant: "error" });
    }
  }

  async function handleRoleChange(emp: StaffRow, nextRole: "STAFF" | "MANAGER") {
    try {
      const res = await fetch(`/api/admin/staff/${emp.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: nextRole }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error?.message || "Update failed");
      setStaff((prev) => prev.map((s) => (s.id === emp.id ? json.data.employee : s)));
      toast({ title: `Role updated to ${nextRole}`, variant: "success" });
    } catch (err: any) {
      toast({ title: err.message || "Failed to update role", variant: "error" });
    }
  }

  async function handleResetStaffPassword(id: string) {
    if (resetPassword.length < 8) {
      toast({ title: "Password must be at least 8 characters.", variant: "error" });
      return;
    }
    try {
      const res = await fetch(`/api/admin/staff/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: resetPassword }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error?.message || "Password reset failed");
      setResetId(null);
      setResetPassword("");
      toast({ title: "Employee password updated", variant: "success" });
    } catch (err: any) {
      toast({ title: err.message || "Password reset failed", variant: "error" });
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-ink">
            Sections, Counters &amp; POS Staff
          </h1>
          <p className="mt-1 text-sm text-muted">
            Configure your outlet sections, billing counters, employee POS logins, and manager override PIN.
          </p>
        </div>
        <a
          href={posUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-lg bg-charcoal px-4 py-2 text-xs font-bold text-white hover:bg-black transition-colors shrink-0"
        >
          <ExternalLink className="size-3.5" />
          Open Retail POS
        </a>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Store Sections */}
        <section className="rounded-xl border border-line bg-card p-5 shadow-xs space-y-4">
          <div className="flex items-center gap-2 border-b border-line pb-3">
            <Layers className="size-4 text-gold-dark" />
            <h2 className="text-sm font-bold text-ink">Store Sections</h2>
          </div>

          <form onSubmit={handleCreateSection} className="grid gap-2.5 sm:grid-cols-12 items-end">
            <div className="sm:col-span-5">
              <label className="block text-[11px] font-semibold text-muted mb-1">
                Section Name
              </label>
              <input
                value={secName}
                onChange={(e) => setSecName(e.target.value)}
                placeholder="e.g. Men's Formal"
                required
                className="w-full h-9 rounded-md border border-line px-3 text-xs bg-white"
              />
            </div>
            <div className="sm:col-span-3">
              <label className="block text-[11px] font-semibold text-muted mb-1">Code</label>
              <input
                value={secCode}
                onChange={(e) => setSecCode(e.target.value.toUpperCase())}
                placeholder="MEN"
                required
                className="w-full h-9 rounded-md border border-line px-3 text-xs uppercase bg-white"
              />
            </div>
            <div className="sm:col-span-3">
              <label className="block text-[11px] font-semibold text-muted mb-1">Floor</label>
              <input
                value={secFloor}
                onChange={(e) => setSecFloor(e.target.value)}
                placeholder="Ground / 1st"
                className="w-full h-9 rounded-md border border-line px-2.5 text-xs bg-white"
              />
            </div>
            <div className="sm:col-span-1">
              <Button type="submit" size="sm" disabled={savingSection} className="w-full h-9">
                <Plus className="size-3.5" />
              </Button>
            </div>
          </form>

          <div className="divide-y divide-line">
            {sections.length === 0 ? (
              <p className="py-4 text-xs text-muted">No sections configured yet.</p>
            ) : (
              sections.map((s) => (
                <div key={s.id} className="py-2.5 text-xs">
                  {editingSecId === s.id ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        value={editSecName}
                        onChange={(e) => setEditSecName(e.target.value)}
                        className="h-8 rounded border border-line px-2 text-xs bg-white flex-1 min-w-[120px]"
                      />
                      <input
                        value={editSecCode}
                        onChange={(e) => setEditSecCode(e.target.value.toUpperCase())}
                        className="h-8 w-20 rounded border border-line px-2 text-xs uppercase bg-white"
                      />
                      <input
                        value={editSecFloor}
                        onChange={(e) => setEditSecFloor(e.target.value)}
                        placeholder="Floor"
                        className="h-8 w-24 rounded border border-line px-2 text-xs bg-white"
                      />
                      <button
                        type="button"
                        onClick={() => handleSaveSectionEdit(s.id)}
                        className="p-1.5 text-emerald-600 hover:bg-emerald-50 rounded"
                        title="Save"
                      >
                        <Check className="size-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingSecId(null)}
                        className="p-1.5 text-muted hover:bg-page rounded"
                        title="Cancel"
                      >
                        <X className="size-3.5" />
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="font-semibold text-ink">{s.name}</span>{" "}
                        <span className="rounded bg-surface px-1.5 py-0.5 font-mono text-[10px] text-muted">
                          {s.code}
                        </span>
                        {s.floor && <span className="ml-2 text-muted">• Floor: {s.floor}</span>}
                        <button
                          type="button"
                          onClick={() => handleToggleSection(s)}
                          className={`ml-2 rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                            s.isActive
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-red-100 text-red-700"
                          }`}
                        >
                          {s.isActive ? "Active" : "Inactive"}
                        </button>
                        <p className="text-[11px] text-muted mt-0.5">
                          {s._count.variants} variants • {s._count.orders} orders
                        </p>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingSecId(s.id);
                            setEditSecName(s.name);
                            setEditSecCode(s.code);
                            setEditSecFloor(s.floor || "");
                          }}
                          className="p-1.5 text-muted hover:text-ink"
                          title="Edit section"
                        >
                          <Edit2 className="size-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteSection(s.id)}
                          className="p-1.5 text-muted hover:text-red-600"
                          title="Remove or deactivate section"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </section>

        {/* POS Counters / Terminals */}
        <section className="rounded-xl border border-line bg-card p-5 shadow-xs space-y-4">
          <div className="flex items-center gap-2 border-b border-line pb-3">
            <Monitor className="size-4 text-gold-dark" />
            <h2 className="text-sm font-bold text-ink">POS Billing Counters</h2>
          </div>

          <form onSubmit={handleCreateTerminal} className="grid gap-2.5 sm:grid-cols-2">
            <div>
              <label className="block text-[11px] font-semibold text-muted mb-1">
                Counter Name
              </label>
              <input
                value={termName}
                onChange={(e) => setTermName(e.target.value)}
                placeholder="e.g. Counter 1"
                required
                className="w-full h-9 rounded-md border border-line px-3 text-xs bg-white"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-muted mb-1">
                Counter Code
              </label>
              <input
                value={termCode}
                onChange={(e) => setTermCode(e.target.value.toUpperCase())}
                placeholder="CNT-01"
                required
                className="w-full h-9 rounded-md border border-line px-3 text-xs uppercase bg-white"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-muted mb-1">
                Default Section
              </label>
              <select
                value={termSectionId}
                onChange={(e) => setTermSectionId(e.target.value)}
                className="w-full h-9 rounded-md border border-line px-2.5 text-xs bg-white"
              >
                <option value="">Any Section</option>
                {sections
                  .filter((s) => s.isActive)
                  .map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.code})
                    </option>
                  ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-muted mb-1">
                Invoice Prefix
              </label>
              <div className="flex gap-2">
                <input
                  value={termPrefix}
                  onChange={(e) => setTermPrefix(e.target.value.toUpperCase())}
                  placeholder="POS"
                  maxLength={12}
                  className="w-full h-9 rounded-md border border-line px-2.5 text-xs uppercase bg-white"
                />
                <Button type="submit" size="sm" disabled={savingTerminal} className="h-9 shrink-0">
                  <Plus className="size-3.5" />
                  Add
                </Button>
              </div>
            </div>
          </form>

          <div className="divide-y divide-line">
            {terminals.length === 0 ? (
              <p className="py-4 text-xs text-muted">No POS counters configured yet.</p>
            ) : (
              terminals.map((t) => (
                <div key={t.id} className="py-2.5 text-xs">
                  {editingTermId === t.id ? (
                    <div className="grid gap-2 sm:grid-cols-4 items-center">
                      <input
                        value={editTermName}
                        onChange={(e) => setEditTermName(e.target.value)}
                        className="h-8 rounded border border-line px-2 text-xs bg-white"
                      />
                      <input
                        value={editTermCode}
                        onChange={(e) => setEditTermCode(e.target.value.toUpperCase())}
                        className="h-8 rounded border border-line px-2 text-xs uppercase bg-white"
                      />
                      <select
                        value={editTermSectionId}
                        onChange={(e) => setEditTermSectionId(e.target.value)}
                        className="h-8 rounded border border-line px-2 text-xs bg-white"
                      >
                        <option value="">Any Section</option>
                        {sections.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                      <div className="flex items-center gap-1">
                        <input
                          value={editTermPrefix}
                          onChange={(e) => setEditTermPrefix(e.target.value.toUpperCase())}
                          className="h-8 w-16 rounded border border-line px-2 text-xs uppercase bg-white"
                        />
                        <button
                          type="button"
                          onClick={() => handleSaveTerminalEdit(t.id)}
                          className="p-1.5 text-emerald-600 hover:bg-emerald-50 rounded"
                        >
                          <Check className="size-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingTermId(null)}
                          className="p-1.5 text-muted hover:bg-page rounded"
                        >
                          <X className="size-3.5" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="font-semibold text-ink">{t.name}</span>{" "}
                        <span className="rounded bg-surface px-1.5 py-0.5 font-mono text-[10px] text-muted">
                          {t.code}
                        </span>
                        <span className="ml-2 text-muted">Prefix: {t.invoicePrefix}</span>
                        {t.defaultSection && (
                          <span className="ml-2 text-muted">• {t.defaultSection.name}</span>
                        )}
                        <button
                          type="button"
                          onClick={() => handleToggleTerminal(t)}
                          className={`ml-2 rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                            t.isActive
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-red-100 text-red-700"
                          }`}
                        >
                          {t.isActive ? "Active" : "Inactive"}
                        </button>
                        <p className="text-[11px] text-muted mt-0.5">
                          {t._count.orders} bills issued
                        </p>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingTermId(t.id);
                            setEditTermName(t.name);
                            setEditTermCode(t.code);
                            setEditTermPrefix(t.invoicePrefix);
                            setEditTermSectionId(t.defaultSectionId || "");
                          }}
                          className="p-1.5 text-muted hover:text-ink"
                          title="Edit counter"
                        >
                          <Edit2 className="size-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteTerminal(t.id)}
                          className="p-1.5 text-muted hover:text-red-600"
                          title="Remove or deactivate counter"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      {/* Employees & POS Logins (OWNER only) */}
      {canManageStaff && (
        <section className="rounded-xl border border-line bg-card p-5 shadow-xs space-y-4">
          <div className="flex flex-col gap-1 border-b border-line pb-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <Users className="size-4 text-gold-dark" />
              <h2 className="text-sm font-bold text-ink">POS Employees &amp; Cashier Logins</h2>
            </div>
            <p className="text-[11px] text-muted">
              Cashiers sign in on the Retail POS using their Email, Password, and Counter Code.
            </p>
          </div>

          <form onSubmit={handleCreateStaff} className="grid gap-2.5 sm:grid-cols-12 items-end">
            <div className="sm:col-span-3">
              <label className="block text-[11px] font-semibold text-muted mb-1">Full Name</label>
              <input
                value={empName}
                onChange={(e) => setEmpName(e.target.value)}
                placeholder="e.g. Karthik R"
                required
                className="w-full h-9 rounded-md border border-line px-3 text-xs bg-white"
              />
            </div>
            <div className="sm:col-span-3">
              <label className="block text-[11px] font-semibold text-muted mb-1">Login Email</label>
              <input
                type="email"
                value={empEmail}
                onChange={(e) => setEmpEmail(e.target.value)}
                placeholder="karthik@gmgarments.com"
                required
                className="w-full h-9 rounded-md border border-line px-3 text-xs bg-white"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-semibold text-muted mb-1">Mobile (opt)</label>
              <input
                value={empPhone}
                onChange={(e) => setEmpPhone(e.target.value)}
                placeholder="9876543210"
                className="w-full h-9 rounded-md border border-line px-3 text-xs bg-white"
              />
            </div>
            <div className="sm:col-span-1">
              <label className="block text-[11px] font-semibold text-muted mb-1">Role</label>
              <select
                value={empRole}
                onChange={(e) => setEmpRole(e.target.value as "STAFF" | "MANAGER")}
                className="w-full h-9 rounded-md border border-line px-2 text-xs bg-white"
              >
                <option value="STAFF">STAFF</option>
                <option value="MANAGER">MANAGER</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-semibold text-muted mb-1">Password</label>
              <input
                type="password"
                minLength={8}
                value={empPassword}
                onChange={(e) => setEmpPassword(e.target.value)}
                placeholder="Min 8 chars"
                required
                className="w-full h-9 rounded-md border border-line px-3 text-xs bg-white"
              />
            </div>
            <div className="sm:col-span-1">
              <Button type="submit" size="sm" disabled={savingStaff} className="w-full h-9">
                <Plus className="size-3.5" />
              </Button>
            </div>
          </form>

          <div className="divide-y divide-line">
            {staff.map((emp) => (
              <div
                key={emp.id}
                className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-ink">{emp.name || "Unnamed Staff"}</span>
                    <span className="inline-flex items-center gap-1 rounded bg-surface px-1.5 py-0.5 text-[10px] font-bold text-ink">
                      <Shield className="size-2.5 text-gold-dark" /> {emp.role}
                    </span>
                    <span
                      className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                        emp.isActive ? "bg-emerald-50 text-emerald-700" : "bg-red-100 text-red-700"
                      }`}
                    >
                      {emp.isActive ? "Active" : "Inactive"}
                    </span>
                  </div>
                  <p className="text-[11px] text-muted mt-0.5">
                    {emp.email}
                    {emp.phone ? ` • ${emp.phone}` : ""} • {emp.billedOrdersCount} POS bills
                  </p>
                </div>

                {emp.id !== currentUserId && emp.role !== "OWNER" && (
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={emp.role}
                      onChange={(e) =>
                        handleRoleChange(emp, e.target.value as "STAFF" | "MANAGER")
                      }
                      className="h-7 rounded border border-line px-2 text-[11px] bg-white"
                    >
                      <option value="STAFF">STAFF</option>
                      <option value="MANAGER">MANAGER</option>
                    </select>

                    {resetId === emp.id ? (
                      <div className="flex items-center gap-1">
                        <input
                          type="password"
                          value={resetPassword}
                          onChange={(e) => setResetPassword(e.target.value)}
                          placeholder="New 8+ char password"
                          className="h-7 w-36 rounded border border-line px-2 text-[11px] bg-white"
                        />
                        <button
                          type="button"
                          onClick={() => handleResetStaffPassword(emp.id)}
                          className="rounded bg-charcoal px-2 py-1 text-[10px] font-bold text-white"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setResetId(null);
                            setResetPassword("");
                          }}
                          className="text-[11px] text-muted px-1"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setResetId(emp.id);
                          setResetPassword("");
                        }}
                        className="rounded border border-line px-2 py-1 text-[11px] hover:bg-page"
                      >
                        Reset Password
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => handleToggleStaff(emp)}
                      className="rounded border border-line px-2 py-1 text-[11px] hover:bg-page"
                    >
                      {emp.isActive ? "Deactivate" : "Activate"}
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Manager Override PIN */}
      <section className="rounded-xl border border-line bg-card p-5 shadow-xs">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <KeyRound className="size-4 text-gold-dark" />
              <h2 className="text-sm font-bold text-ink">Manager POS Override PIN</h2>
              {pinConfigured && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                  <CheckCircle2 className="size-3" /> Configured
                </span>
              )}
            </div>
            <p className="mt-1 text-xs text-muted">
              Staff cashiers enter this 4–8 digit PIN to authorize ad-hoc discounts on POS bills.
            </p>
          </div>
          <form onSubmit={handleSavePin} className="flex items-center gap-2">
            <input
              type="password"
              inputMode="numeric"
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              placeholder="New 4-8 digit PIN"
              maxLength={8}
              className="h-9 w-40 rounded-md border border-line px-3 text-xs bg-white"
            />
            <Button type="submit" size="sm" disabled={savingPin || !pin.trim()}>
              {savingPin ? "Saving..." : "Save PIN"}
            </Button>
            {pinConfigured && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={savingPin}
                onClick={handleClearPin}
              >
                Clear PIN
              </Button>
            )}
          </form>
        </div>
      </section>

      {canManageStaff && (
        <section className="rounded-xl border border-line bg-card p-5 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <MessageSquare className="size-4 text-gold-dark" />
                <h2 className="text-sm font-bold text-ink">Customer SMS OTP Login (Storefront)</h2>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                    smsOtpEnabled
                      ? "bg-emerald-50 text-emerald-700"
                      : "bg-amber-100 text-amber-800"
                  }`}
                >
                  {smsOtpEnabled ? "Active" : "Paused"}
                </span>
              </div>
              <p className="mt-1 text-xs text-muted">
                Toggle Fast2SMS OTP dispatch for customer logins without restarting the server.{" "}
                {fast2SmsConfigured
                  ? "Fast2SMS API key is configured."
                  : "Warning: FAST2SMS_API_KEY is not set in server .env."}
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              variant={smsOtpEnabled ? "outline" : "primary"}
              disabled={savingOtpToggle}
              onClick={async () => {
                setSavingOtpToggle(true);
                try {
                  const res = await fetch("/api/admin/settings/otp", {
                    method: "PATCH",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ smsOtpEnabled: !smsOtpEnabled }),
                  });
                  const json = await res.json();
                  if (!res.ok || !json.ok) {
                    throw new Error(json.error?.message || "Failed to update SMS OTP setting.");
                  }
                  setSmsOtpEnabled(json.data.smsOtpEnabled);
                  toast({
                    title: json.data.smsOtpEnabled
                      ? "Customer SMS OTP enabled"
                      : "Customer SMS OTP paused",
                    variant: "success",
                  });
                } catch (err: any) {
                  toast({
                    title: "Failed to update setting",
                    description: err.message || "Could not update SMS OTP setting.",
                    variant: "error",
                  });
                } finally {
                  setSavingOtpToggle(false);
                }
              }}
            >
              {savingOtpToggle
                ? "Updating..."
                : smsOtpEnabled
                  ? "Pause SMS OTP"
                  : "Enable SMS OTP"}
            </Button>
          </div>
        </section>
      )}
    </div>
  );
}
