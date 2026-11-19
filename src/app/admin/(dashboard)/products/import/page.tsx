"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft, Download, Upload, FileText, CheckCircle2, AlertTriangle, RefreshCw } from "lucide-react";
import { useToast } from "@/components/ui/toast";

type ImportError = {
  row: number;
  error: string;
};

type ImportResult = {
  importedCount: number;
  totalRows: number;
  errors: ImportError[];
};

export default function BulkImportPage() {
  const { toast } = useToast();
  const [file, setFile] = React.useState<File | null>(null);
  const [dragActive, setDragActive] = React.useState(false);
  const [uploading, setUploading] = React.useState(false);
  const [result, setResult] = React.useState<ImportResult | null>(null);

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const droppedFile = e.dataTransfer.files[0];
      if (droppedFile.name.endsWith(".csv")) {
        setFile(droppedFile);
      } else {
        toast({ title: "Please upload a .csv file", variant: "error" });
      }
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
    }
  };

  const handleUpload = async () => {
    if (!file) return;

    setUploading(true);
    setResult(null);

    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("/api/admin/bulk/import", {
        method: "POST",
        body: formData,
      });

      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.error?.message || json.error || "Failed to process CSV file");
      }

      setResult(json.data);
      if (json.data.errors.length === 0) {
        toast({
          title: `All ${json.data.importedCount} products imported successfully!`,
          variant: "success",
        });
      } else {
        toast({
          title: `Import completed with ${json.data.errors.length} errors.`,
          variant: "error",
        });
      }
    } catch (err: any) {
      toast({ title: err.message || "An error occurred during import", variant: "error" });
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6 pb-16">
      {/* Header */}
      <div className="flex flex-col gap-3 rounded border border-line bg-surface p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Link
            href="/admin/products"
            className="inline-flex size-9 items-center justify-center rounded border border-line bg-page text-muted hover:text-ink transition-colors"
          >
            <ArrowLeft className="size-4" />
          </Link>
          <div>
            <h1 className="text-lg font-bold text-ink">Bulk Product Import</h1>
            <p className="text-xs text-muted">Upload multi-row CSV files to quickly ingest inventory and variants.</p>
          </div>
        </div>

        <a
          href="/api/admin/bulk/template"
          className="inline-flex min-h-9 items-center gap-1.5 rounded border border-line bg-page px-3 text-xs font-semibold text-ink hover:bg-cream transition-colors"
        >
          <Download className="size-3.5" />
          <span>Download Template CSV</span>
        </a>
      </div>

      {/* Upload Box */}
      <div className="rounded border border-line bg-surface p-6 shadow-xs space-y-4">
        <div
          onDragEnter={handleDrag}
          onDragLeave={handleDrag}
          onDragOver={handleDrag}
          onDrop={handleDrop}
          className={`relative flex flex-col items-center justify-center rounded border-2 border-dashed p-10 text-center transition-colors ${
            dragActive
              ? "border-gold bg-cream/40"
              : file
              ? "border-gold/50 bg-page"
              : "border-line bg-page/50 hover:bg-page"
          }`}
        >
          <input
            type="file"
            accept=".csv"
            onChange={handleFileChange}
            className="absolute inset-0 cursor-pointer opacity-0"
          />

          <div className="flex flex-col items-center gap-2">
            <div className="inline-flex size-12 items-center justify-center rounded-full bg-cream text-gold-dark">
              {file ? <FileText className="size-6" /> : <Upload className="size-6" />}
            </div>

            {file ? (
              <div>
                <p className="text-sm font-bold text-ink">{file.name}</p>
                <p className="text-xs text-muted">{(file.size / 1024).toFixed(1)} KB</p>
              </div>
            ) : (
              <div>
                <p className="text-sm font-semibold text-ink">
                  Drag and drop your CSV file here, or <span className="text-gold-dark underline">browse</span>
                </p>
                <p className="text-xs text-muted mt-1">Supports standard CSV with UTF-8 encoding</p>
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between">
          <p className="text-xs text-muted">
            Required columns: <code className="font-mono text-ink">Name</code>,{" "}
            <code className="font-mono text-ink">CategorySlug</code>, <code className="font-mono text-ink">SKU</code>,{" "}
            <code className="font-mono text-ink">PriceRupees</code>
          </p>

          <button
            type="button"
            disabled={!file || uploading}
            onClick={handleUpload}
            className="inline-flex min-h-9 items-center gap-1.5 rounded bg-primary px-5 text-xs font-bold text-charcoal hover:bg-primary-dark transition-colors disabled:opacity-50"
          >
            {uploading ? <RefreshCw className="size-3.5 animate-spin" /> : <Upload className="size-3.5" />}
            <span>{uploading ? "Importing Products..." : "Run Import"}</span>
          </button>
        </div>
      </div>

      {/* Results Report */}
      {result && (
        <div className="rounded border border-line bg-surface p-6 shadow-xs space-y-4">
          <h2 className="text-sm font-bold text-ink border-b border-line pb-2 flex items-center justify-between">
            <span>Import Results</span>
            <span className="text-xs font-semibold text-muted">
              {result.importedCount} of {result.totalRows} succeeded
            </span>
          </h2>

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            <div className="rounded border border-line bg-page p-3">
              <span className="text-xs text-muted">Total Rows</span>
              <p className="text-xl font-bold text-ink">{result.totalRows}</p>
            </div>
            <div className="rounded border border-green-200 bg-green-50/50 p-3">
              <span className="text-xs text-green-700 flex items-center gap-1">
                <CheckCircle2 className="size-3.5" />
                <span>Imported</span>
              </span>
              <p className="text-xl font-bold text-green-800">{result.importedCount}</p>
            </div>
            <div className="rounded border border-red-200 bg-red-50/50 p-3">
              <span className="text-xs text-red-700 flex items-center gap-1">
                <AlertTriangle className="size-3.5" />
                <span>Errors</span>
              </span>
              <p className="text-xl font-bold text-red-800">{result.errors.length}</p>
            </div>
          </div>

          {/* Row Level Error Report */}
          {result.errors.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-xs font-bold text-danger">Row-Level Error Report</h3>
              <div className="max-h-60 overflow-y-auto rounded border border-line">
                <table className="w-full text-left text-xs">
                  <thead className="bg-page border-b border-line text-muted">
                    <tr>
                      <th className="py-2 px-3 w-20">Row</th>
                      <th className="py-2 px-3">Error Reason</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line bg-surface">
                    {result.errors.map((err, idx) => (
                      <tr key={idx} className="hover:bg-red-50/30">
                        <td className="py-2 px-3 font-mono font-bold text-ink">#{err.row}</td>
                        <td className="py-2 px-3 text-danger">{err.error}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Link
              href="/admin/products"
              className="inline-flex min-h-9 items-center rounded bg-primary px-4 text-xs font-bold text-charcoal hover:bg-primary-dark"
            >
              Go to Products Table
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}

