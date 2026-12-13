"use client";

import React, { useEffect, useState, useRef } from "react";
import { createClient } from "@supabase/supabase-js";
import {
  Database,
  Folder,
  FileText,
  Upload,
  Search,
  Plus,
  Trash2,
  Download,
  Eye,
  FolderPlus,
  ChevronRight,
  HardDrive,
  X,
  CheckCircle2,
  FileSpreadsheet,
  Image as ImageIcon,
  ArrowLeft,
  Info,
  ShieldCheck,
  Server,
  Layers,
  GitBranch,
} from "lucide-react";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

interface Bucket {
  id?: string;
  name: string;
  description?: string;
}

interface StorageItem {
  id: string;
  bucket_name: string;
  parent_path: string;
  name: string;
  item_type: "folder" | "file";
  file_ext?: string;
  size_bytes?: number;
  size?: number;
  file_size?: number;
  created_at?: string;
}

function getItemBytes(item: StorageItem): number {
  return Number(item.size_bytes || item.size || item.file_size || 0);
}

function formatBytes(bytes = 0): string {
  if (!bytes || bytes <= 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + " " + sizes[i];
}

function generateValidBlob(item: StorageItem): Blob {
  const ext = (item.file_ext || item.name.split(".").pop() || "PDF").toUpperCase();

  if (ext === "PDF") {
    const title = item.name.replace(/\.pdf$/i, "").replace(/_/g, " ");
    const pdfContent = `%PDF-1.4
1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj
2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj
3 0 obj << /Type /Page /Parent 2 0 R /Resources << /Font << /F1 4 0 R >> >> /MediaBox [0 0 595 842] /Contents 5 0 R >> endobj
4 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >> endobj
5 0 obj << /Length 165 >> stream
BT
/F1 16 Tf
50 750 Td
(${title}) Tj
0 -30 Td
/F1 11 Tf
(Bucket: ${item.bucket_name} | Folder: ${item.parent_path || "/"}) Tj
0 -20 Td
(Fathir Ahmad Farizi - NIM 241011701424 | Cloud Computing) Tj
ET
endstream endobj
xref
0 6
0000000000 65535 f 
0000000009 00000 n 
0000000058 00000 n 
0000000115 00000 n 
0000000229 00000 n 
0000000303 00000 n 
trailer << /Size 6 /Root 1 0 R >>
startxref
520
%%EOF`;
    return new Blob([pdfContent], { type: "application/pdf" });
  }

  if (ext === "XLSX" || ext === "CSV") {
    const csv = `Bucket,Folder,Nama Dokumen,Ukuran,Mahasiswa,NIM,Mata Kuliah\n${item.bucket_name},${item.parent_path || "/"},${item.name},${formatBytes(getItemBytes(item))},Fathir Ahmad Farizi,241011701424,Cloud Computing`;
    return new Blob([csv], { type: "text/csv;charset=utf-8;" });
  }

  if (ext === "JPG" || ext === "JPEG" || ext === "PNG") {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="450">
      <rect width="100%" height="100%" fill="#0f172a"/>
      <rect x="24" y="24" width="752" height="402" rx="16" fill="#1e293b" stroke="#10b981" stroke-width="3"/>
      <text x="60" y="180" fill="#34d399" font-family="sans-serif" font-size="24" font-weight="bold">${item.name}</text>
      <text x="60" y="225" fill="#cbd5e1" font-family="sans-serif" font-size="16">Bucket: ${item.bucket_name} / ${item.parent_path || ""} (${formatBytes(getItemBytes(item))})</text>
      <text x="60" y="265" fill="#94a3b8" font-family="sans-serif" font-size="14">Fathir Ahmad Farizi (241011701424) - Universitas Pamulang</text>
    </svg>`;
    return new Blob([svg], { type: "image/svg+xml" });
  }

  const docText = `DOKUMEN AKADEMIK CLOUD BUCKET STORAGE\n=====================================\nNama File  : ${item.name}\nUkuran     : ${formatBytes(getItemBytes(item))}\nBucket     : ${item.bucket_name}\nFolder     : ${item.parent_path || "/"}\nMahasiswa  : Fathir Ahmad Farizi (NIM. 241011701424)\nMata Kuliah: Cloud Computing - Universitas Pamulang\n`;
  return new Blob([docText], { type: "application/msword" });
}

const BUCKET_SPECS = [
  {
    no: 1,
    name: "bucket-akademik",
    fungsi: "Penyimpanan data mahasiswa, KRS, nilai, dan transkrip akademik",
    folders: "Data_Mahasiswa, Data_Nilai, Kartu_Rencana_Studi, Transkrip_Nilai",
  },
  {
    no: 2,
    name: "bucket-dosen",
    fungsi: "Penyimpanan data dosen pengampu, RPS, dan materi pengajaran",
    folders: "Data_Dosen, RPS, Materi_Pengajaran",
  },
  {
    no: 3,
    name: "bucket-materi",
    fungsi: "Penyimpanan bahan ajar perkuliahan dan modul praktikum",
    folders: "Pertemuan_01_07, Pertemuan_08_14, Modul_Praktikum",
  },
  {
    no: 4,
    name: "bucket-administrasi",
    fungsi: "Penyimpanan surat menyurat, jadwal ujian, dan administrasi prodi",
    folders: "Surat_Menyurat, Jadwal_Kuliah_Ujian, Laporan_Keuangan",
  },
  {
    no: 5,
    name: "bucket-arsip",
    fungsi: "Penyimpanan arsip akademik semester terdahulu dan berita acara",
    folders: "Arsip_2025, Arsip_2026, Berita_Acara",
  },
];

export default function BucketStoragePage() {
  const [activeTab, setActiveTab] = useState<"console" | "arsitektur">("console");
  const [buckets, setBuckets] = useState<Bucket[]>([]);
  const [selectedBucket, setSelectedBucket] = useState<string>("bucket-akademik");
  const [currentFolder, setCurrentFolder] = useState<string>("");
  const [items, setItems] = useState<StorageItem[]>([]);
  const [allItems, setAllItems] = useState<StorageItem[]>([]);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(true);

  const [showNewBucketModal, setShowNewBucketModal] = useState(false);
  const [newBucketName, setNewBucketName] = useState("");
  const [newBucketDesc, setNewBucketDesc] = useState("");

  const [showNewFolderModal, setShowNewFolderModal] = useState(false);
  const [newFolderName, setNewFolderName] = useState("");

  const [previewItem, setPreviewItem] = useState<StorageItem | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>("");
  const [toast, setToast] = useState<string>("");

  const fileInputRef = useRef<HTMLInputElement>(null);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(""), 3000);
  };

  const fetchAllData = async () => {
    setLoading(true);
    const { data: bData } = await supabase
      .from("storage_buckets")
      .select("*")
      .order("name", { ascending: true });

    const { data: iData } = await supabase
      .from("storage_items")
      .select("*")
      .order("name", { ascending: true });

    const itemsList: StorageItem[] = (iData || []).map((raw: Record<string, unknown>) => {
      const rawType = String(raw.item_type || raw.type || raw.kind || "").toLowerCase();
      const itemName = String(raw.name || "");
      const hasExt = Boolean(raw.file_ext || (itemName && itemName.includes(".")));
      const detectedType: "folder" | "file" =
        rawType === "folder" || (!rawType && !hasExt) ? "folder" : "file";

      return {
        id: String(raw.id || ""),
        bucket_name: String(raw.bucket_name || ""),
        parent_path: String(raw.parent_path ?? raw.folder_path ?? raw.path ?? ""),
        name: itemName,
        item_type: detectedType,
        file_ext:
          (raw.file_ext as string | undefined) ||
          (detectedType === "file" ? itemName.split(".").pop()?.toUpperCase() : undefined),
        size_bytes: Number(raw.size_bytes || raw.size || raw.file_size || 0),
        created_at: raw.created_at as string | undefined,
      };
    });

    itemsList.sort((a, b) => {
      if (a.item_type !== b.item_type) {
        return a.item_type === "folder" ? -1 : 1;
      }
      return a.name.localeCompare(b.name);
    });

    setAllItems(itemsList);

    if (bData && bData.length > 0) {
      setBuckets(bData);
      if (!bData.some((b: Bucket) => b.name === selectedBucket)) {
        setSelectedBucket(bData[0].name);
      }
    } else if (itemsList.length > 0) {
      const uniqueNames = Array.from(
        new Set(itemsList.map((i) => i.bucket_name).filter(Boolean))
      );
      const fallbackBuckets = uniqueNames.map((name) => ({
        name,
        description: "Penyimpanan cloud storage",
      }));
      setBuckets(fallbackBuckets);
      if (fallbackBuckets.length > 0 && !uniqueNames.includes(selectedBucket)) {
        setSelectedBucket(fallbackBuckets[0].name);
      }
    }

    setLoading(false);
  };

  useEffect(() => {
    fetchAllData();
  }, []);

  useEffect(() => {
    if (searchQuery.trim() !== "") {
      const q = searchQuery.toLowerCase();
      setItems(
        allItems.filter(
          (item) =>
            item.name.toLowerCase().includes(q) ||
            item.bucket_name.toLowerCase().includes(q)
        )
      );
    } else {
      setItems(
        allItems.filter(
          (item) =>
            item.bucket_name === selectedBucket &&
            (item.parent_path || "") === currentFolder
        )
      );
    }
  }, [allItems, selectedBucket, currentFolder, searchQuery]);

  const handleSelectBucket = (name: string) => {
    setActiveTab("console");
    setSelectedBucket(name);
    setCurrentFolder("");
    setSearchQuery("");
  };

  const handleCreateBucket = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = newBucketName.trim().toLowerCase().replace(/\s+/g, "-");
    if (!cleanName) return;
    await supabase.from("storage_buckets").insert([
      {
        name: cleanName,
        description: newBucketDesc.trim() || "Penyimpanan cloud bucket",
      },
    ]);
    setNewBucketName("");
    setNewBucketDesc("");
    setShowNewBucketModal(false);
    notify(`Bucket "${cleanName}" berhasil dibuat`);
    fetchAllData();
  };

  const handleDeleteBucket = async (bucketName: string) => {
    if (!confirm(`Hapus bucket "${bucketName}" beserta seluruh isinya?`)) return;
    await supabase.from("storage_items").delete().eq("bucket_name", bucketName);
    await supabase.from("storage_buckets").delete().eq("name", bucketName);
    notify(`Bucket "${bucketName}" dihapus`);
    fetchAllData();
  };

  const handleCreateFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanFolder = newFolderName.trim().replace(/\s+/g, "_");
    if (!cleanFolder) return;
    await supabase.from("storage_items").insert([
      {
        bucket_name: selectedBucket,
        parent_path: currentFolder,
        name: cleanFolder,
        item_type: "folder",
        size_bytes: 0,
      },
    ]);
    setNewFolderName("");
    setShowNewFolderModal(false);
    notify(`Folder "${cleanFolder}" berhasil dibuat`);
    fetchAllData();
  };

  const handleUploadFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    for (let i = 0; i < fileList.length; i++) {
      const file = fileList[i];
      const ext = file.name.split(".").pop()?.toUpperCase() || "FILE";
      await supabase.from("storage_items").insert([
        {
          bucket_name: selectedBucket,
          parent_path: currentFolder,
          name: file.name,
          item_type: "file",
          file_ext: ext,
          size_bytes: file.size || 25600,
        },
      ]);
    }
    notify(`${fileList.length} file berhasil diunggah ke ${selectedBucket}/${currentFolder}`);
    fetchAllData();
  };

  const handleDeleteItem = async (item: StorageItem) => {
    await supabase.from("storage_items").delete().eq("id", item.id);
    if (item.item_type === "folder") {
      await supabase
        .from("storage_items")
        .delete()
        .eq("bucket_name", item.bucket_name)
        .eq("parent_path", item.name);
    }
    notify(`"${item.name}" dihapus`);
    fetchAllData();
  };

  const handlePreview = (item: StorageItem) => {
    const blob = generateValidBlob(item);
    const url = URL.createObjectURL(blob);
    setPreviewUrl(url);
    setPreviewItem(item);
  };

  const closePreview = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl("");
    setPreviewItem(null);
  };

  const handleDownload = (item: StorageItem) => {
    const blob = generateValidBlob(item);
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = item.name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    notify(`Mengunduh ${item.name}...`);
  };

  const allFilesOnly = allItems.filter((i) => i.item_type === "file");
  const allFoldersOnly = allItems.filter((i) => i.item_type === "folder");
  const totalFilesCount = allFilesOnly.length;
  const totalFoldersCount = allFoldersOnly.length;
  const totalBytesUsed = allFilesOnly.reduce((acc, i) => acc + getItemBytes(i), 0);
  const currentBucketObj = buckets.find((b) => b.name === selectedBucket);

  const renderFileIcon = (item: StorageItem) => {
    if (item.item_type === "folder") {
      return <Folder className="w-5 h-5 text-amber-400 fill-amber-400/20 shrink-0" />;
    }
    const ext = (item.file_ext || "").toUpperCase();
    if (ext === "XLSX") return <FileSpreadsheet className="w-5 h-5 text-emerald-400 shrink-0" />;
    if (ext === "JPG" || ext === "PNG") return <ImageIcon className="w-5 h-5 text-sky-400 shrink-0" />;
    return <FileText className="w-5 h-5 text-rose-400 shrink-0" />;
  };

  return (
    <div className="min-h-screen bg-[#0B1120] text-slate-100 flex flex-col font-sans">
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2 bg-emerald-600 text-white px-4 py-3 rounded-xl shadow-2xl border border-emerald-400/30 text-sm font-medium">
          <CheckCircle2 className="w-4 h-4" />
          {toast}
        </div>
      )}

      {/* TOP NAVBAR */}
      <header className="w-full bg-[#111827] border-b border-slate-800 px-6 py-3.5 flex flex-wrap items-center justify-between gap-4 sticky top-0 z-30">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center shadow-lg shadow-emerald-500/20">
            <Database className="w-5 h-5 text-white" />
          </div>
          <div>
            <span className="font-bold text-base tracking-tight text-white">
              CloudBucket Akademik
            </span>
            <span className="hidden sm:inline-block ml-2.5 text-xs px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              Public Cloud Storage
            </span>
          </div>
        </div>

        {/* Navigation Tabs */}
        <nav className="flex items-center gap-2 bg-slate-900 p-1 rounded-xl border border-slate-800">
          <button
            onClick={() => setActiveTab("console")}
            className={`px-4 py-1.5 rounded-lg text-sm font-semibold transition cursor-pointer ${
              activeTab === "console"
                ? "bg-emerald-600 text-white shadow"
                : "text-slate-400 hover:text-white"
            }`}
          >
            Storage Console
          </button>
          <button
            onClick={() => setActiveTab("arsitektur")}
            className={`px-4 py-1.5 rounded-lg text-sm font-semibold flex items-center gap-1.5 transition cursor-pointer ${
              activeTab === "arsitektur"
                ? "bg-emerald-600 text-white shadow"
                : "text-slate-400 hover:text-white"
            }`}
          >
            <Info className="w-4 h-4" /> Info Arsitektur
          </button>
        </nav>

        {/* Student Badge */}
        <div className="hidden lg:flex items-center gap-2 text-xs text-slate-300 bg-slate-900/90 px-3.5 py-2 rounded-xl border border-slate-800">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          <span className="font-semibold text-white">Fathir Ahmad Farizi</span>
          <span className="text-slate-600">•</span>
          <span className="text-emerald-400 font-mono">241011701424</span>
        </div>
      </header>

      {/* BODY: TAB INFO ARSITEKTUR VS STORAGE CONSOLE */}
      {activeTab === "arsitektur" ? (
        <main className="flex-1 max-w-6xl w-full mx-auto p-6 md:p-10 space-y-8">
          {/* Header Info */}
          <div className="bg-[#111827] border border-slate-800 rounded-2xl p-6 md:p-8 shadow-xl">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 mb-3">
              Dokumentasi Infrastruktur & Arsitektur Sistem
            </span>
            <h1 className="text-2xl md:text-3xl font-bold text-white tracking-tight">
              Arsitektur Sistem CloudBucket Akademik
            </h1>
            <p className="text-sm text-slate-300 mt-2 leading-relaxed max-w-3xl">
              Aplikasi simulasi Bucket Storage berbasis web dengan akses publik untuk pengelolaan
              dokumen akademik Program Studi Sistem Informasi S-1, Fakultas Ilmu Komputer,
              Universitas Pamulang.
            </p>

            {/* Student Identity Strip */}
            <div className="mt-5 pt-4 border-t border-slate-800 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs md:text-sm text-slate-300">
              <div>
                Mahasiswa: <strong className="text-white">Fathir Ahmad Farizi</strong>
              </div>
              <span className="text-slate-600">•</span>
              <div>
                NIM: <strong className="text-emerald-400 font-mono">241011701424</strong>
              </div>
              <span className="text-slate-600">•</span>
              <div>
                Mata Kuliah: <strong className="text-sky-400">Cloud Computing</strong>
              </div>
            </div>
          </div>

          {/* 3-Layer Cloud Architecture Flow */}
          <section className="space-y-4">
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <Layers className="w-5 h-5 text-emerald-400" /> Alur Arsitektur Cloud Storage
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {/* Card 1 */}
              <div className="bg-[#111827] border border-slate-800 rounded-2xl p-6 shadow-lg flex flex-col justify-between">
                <div>
                  <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 mb-4">
                    <Upload className="w-4 h-4" /> 1. Antarmuka Web (Next.js)
                  </span>
                  <p className="text-sm text-slate-300 leading-relaxed">
                    Mengelola interaksi bucket, navigasi hierarki folder, unggah file
                    drag-and-drop (<span className="text-white font-medium">PDF, DOCX, XLSX, JPG</span>),
                    pratinjau dokumen langsung, serta pencarian dokumen instan secara real-time.
                  </p>
                </div>
                <div className="mt-4 pt-3 border-t border-slate-800/80 text-xs text-slate-400">
                  Frontend: Next.js App Router + Tailwind CSS
                </div>
              </div>

              {/* Card 2 */}
              <div className="bg-[#111827] border border-slate-800 rounded-2xl p-6 shadow-lg flex flex-col justify-between">
                <div>
                  <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30 mb-4">
                    <Server className="w-4 h-4" /> 2. Supabase Cloud & PostgreSQL
                  </span>
                  <p className="text-sm text-slate-300 leading-relaxed">
                    Menyimpan metadata bucket, struktur folder hierarkis, ukuran berkas, dan indeks
                    file secara persisten pada tabel{" "}
                    <code className="text-amber-300 bg-slate-900 px-1.5 py-0.5 rounded">
                      storage_buckets
                    </code>{" "}
                    dan{" "}
                    <code className="text-amber-300 bg-slate-900 px-1.5 py-0.5 rounded">
                      storage_items
                    </code>
                    .
                  </p>
                </div>
                <div className="mt-4 pt-3 border-t border-slate-800/80 text-xs text-slate-400">
                  Backend-as-a-Service: Supabase Cloud Database
                </div>
              </div>

              {/* Card 3 */}
              <div className="bg-[#111827] border border-slate-800 rounded-2xl p-6 shadow-lg flex flex-col justify-between">
                <div>
                  <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-bold bg-sky-500/15 text-sky-400 border border-sky-500/30 mb-4">
                    <ShieldCheck className="w-4 h-4" /> 3. Akses Publik & Vercel Hosting
                  </span>
                  <p className="text-sm text-slate-300 leading-relaxed">
                    Aplikasi di-deploy melalui GitHub ke cloud server{" "}
                    <span className="text-white font-medium">Vercel</span> dengan enkripsi HTTPS
                    sehingga seluruh bucket publik dapat ditelusuri, dicari, dan diunduh dari mana
                    saja.
                  </p>
                </div>
                <div className="mt-4 pt-3 border-t border-slate-800/80 text-xs text-slate-400">
                  Cloud Deployment: GitHub CI/CD → Vercel Edge
                </div>
              </div>
            </div>
          </section>

          {/* Spesifikasi 5 Bucket Standar Akademik */}
          <section className="space-y-4">
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <GitBranch className="w-5 h-5 text-emerald-400" /> Spesifikasi 5 Bucket Standar
              Akademik
            </h2>

            <div className="bg-[#111827] border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-800 bg-slate-900/80 text-xs font-semibold uppercase tracking-wider text-slate-400">
                      <th className="py-3.5 px-5 w-14">No</th>
                      <th className="py-3.5 px-5">Nama Bucket</th>
                      <th className="py-3.5 px-5">Fungsi Penyimpanan</th>
                      <th className="py-3.5 px-5">Struktur Folder</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70 text-sm">
                    {BUCKET_SPECS.map((spec) => (
                      <tr key={spec.no} className="hover:bg-slate-800/40 transition">
                        <td className="py-4 px-5 text-slate-400 font-medium">{spec.no}</td>
                        <td className="py-4 px-5">
                          <button
                            onClick={() => handleSelectBucket(spec.name)}
                            className="inline-flex items-center gap-2 font-mono font-semibold text-emerald-400 hover:underline cursor-pointer"
                          >
                            <HardDrive className="w-4 h-4" />
                            {spec.name}
                          </button>
                        </td>
                        <td className="py-4 px-5 text-slate-300">{spec.fungsi}</td>
                        <td className="py-4 px-5 font-mono text-xs text-amber-300">
                          {spec.folders}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        </main>
      ) : (
        /* STORAGE CONSOLE VIEW */
        <div className="flex-1 flex flex-col md:flex-row">
          {/* SIDEBAR */}
          <aside className="w-full md:w-80 bg-[#111827] border-b md:border-b-0 md:border-r border-slate-800 flex flex-col justify-between p-5">
            <div>
              <button
                onClick={() => setShowNewBucketModal(true)}
                className="w-full mb-6 py-2.5 px-4 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-lg shadow-emerald-950/50 transition cursor-pointer"
              >
                <Plus className="w-4 h-4" /> Buat Bucket Baru
              </button>

              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-3 px-2 flex justify-between items-center">
                <span>Daftar Bucket ({buckets.length})</span>
                <span className="text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full">
                  {totalFilesCount} File
                </span>
              </div>

              <nav className="space-y-2">
                {buckets.map((bucket) => {
                  const active = bucket.name === selectedBucket && !searchQuery;
                  const bucketFiles = allFilesOnly.filter(
                    (i) => i.bucket_name === bucket.name
                  );
                  const bucketBytes = bucketFiles.reduce(
                    (acc, f) => acc + getItemBytes(f),
                    0
                  );
                  return (
                    <div
                      key={bucket.name}
                      onClick={() => handleSelectBucket(bucket.name)}
                      className={`group flex items-center justify-between px-3 py-2.5 rounded-xl cursor-pointer transition ${
                        active
                          ? "bg-emerald-500/15 border border-emerald-500/40 text-emerald-300"
                          : "hover:bg-slate-800/70 text-slate-300 border border-transparent"
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0 pr-2">
                        <HardDrive
                          className={`w-4 h-4 shrink-0 ${
                            active ? "text-emerald-400" : "text-slate-400"
                          }`}
                        />
                        <div className="truncate">
                          <p className="text-sm font-medium truncate">{bucket.name}</p>
                          <p className="text-[11px] text-slate-400 truncate">
                            {bucket.description}
                          </p>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="block text-xs px-2 py-0.5 rounded-md bg-slate-800 text-emerald-300 font-semibold">
                          {bucketFiles.length} file
                        </span>
                        <span className="block text-[10px] text-slate-400 mt-0.5">
                          {formatBytes(bucketBytes)}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </nav>
            </div>

            {/* Storage Summary */}
            <div className="mt-8 p-4 rounded-xl bg-slate-900/95 border border-slate-800 space-y-2.5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 pb-1 border-b border-slate-800">
                Ringkasan Penyimpanan Cloud
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-slate-400">Total Bucket</span>
                <span className="font-semibold text-white">
                  {buckets.length} bucket aktif
                </span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-slate-400">Total Folder</span>
                <span className="font-semibold text-amber-400">
                  {totalFoldersCount} folder
                </span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-slate-400">Total File Tersimpan</span>
                <span className="font-semibold text-emerald-400">
                  {totalFilesCount} berkas
                </span>
              </div>
              <div className="flex justify-between text-xs pt-1 border-t border-slate-800/80">
                <span className="text-slate-400">Total Ukuran Terpakai</span>
                <span className="font-bold text-sky-400">
                  {formatBytes(totalBytesUsed)}
                </span>
              </div>
            </div>
          </aside>

          {/* MAIN WORKSPACE */}
          <main className="flex-1 p-6 md:p-8 overflow-y-auto">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-6 border-b border-slate-800">
              <div>
                <div className="flex items-center gap-2 text-sm text-slate-400 mb-1">
                  <span
                    onClick={() => {
                      setCurrentFolder("");
                      setSearchQuery("");
                    }}
                    className="text-emerald-400 font-semibold hover:underline cursor-pointer"
                  >
                    {searchQuery ? "Hasil Pencarian Global" : selectedBucket}
                  </span>
                  {currentFolder && !searchQuery && (
                    <>
                      <ChevronRight className="w-4 h-4 text-slate-600" />
                      <span className="text-white font-medium">{currentFolder}</span>
                    </>
                  )}
                </div>
                <h2 className="text-2xl font-bold text-white tracking-tight">
                  {searchQuery
                    ? `Pencarian: "${searchQuery}"`
                    : currentFolder || selectedBucket}
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  {currentBucketObj?.description || "Manajemen penyimpanan objek cloud"}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari nama file..."
                    className="pl-10 pr-4 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white placeholder-slate-400 focus:outline-none focus:border-emerald-500 w-56"
                  />
                </div>

                {!currentFolder && !searchQuery && (
                  <button
                    onClick={() => setShowNewFolderModal(true)}
                    className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-sm font-medium flex items-center gap-2 transition cursor-pointer"
                  >
                    <FolderPlus className="w-4 h-4 text-amber-400" /> Folder Baru
                  </button>
                )}

                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold flex items-center gap-2 shadow-md transition cursor-pointer"
                >
                  <Upload className="w-4 h-4" /> Unggah File
                </button>

                <button
                  onClick={() => handleDeleteBucket(selectedBucket)}
                  className="px-3 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-rose-400 text-sm font-medium flex items-center gap-1.5 transition cursor-pointer"
                  title="Hapus Bucket Ini"
                >
                  <Trash2 className="w-4 h-4" /> Hapus Bucket
                </button>

                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  className="hidden"
                  onChange={(e) => handleUploadFiles(e.target.files)}
                />
              </div>
            </div>

            {currentFolder && !searchQuery && (
              <button
                onClick={() => setCurrentFolder("")}
                className="mt-5 inline-flex items-center gap-2 text-xs font-medium text-emerald-400 hover:text-emerald-300 bg-emerald-500/10 px-3 py-1.5 rounded-lg border border-emerald-500/20 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Kembali ke daftar folder {selectedBucket}
              </button>
            )}

            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                handleUploadFiles(e.dataTransfer.files);
              }}
              onClick={() => fileInputRef.current?.click()}
              className="mt-5 border-2 border-dashed border-slate-700 hover:border-emerald-500/60 bg-slate-900/40 hover:bg-slate-900/80 rounded-2xl p-6 text-center cursor-pointer transition"
            >
              <p className="text-sm text-slate-300">
                Seret file ke sini untuk mengunggah ke{" "}
                <span className="text-emerald-400 font-semibold">
                  {selectedBucket}/{currentFolder}
                </span>
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Mendukung format dokumen: PDF, DOCX, XLSX, dan JPG
              </p>
            </div>

            {/* Table of Folders & Files */}
            <div className="mt-6 bg-[#111827] border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 bg-slate-900/70 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    <th className="py-3.5 px-5">Nama Folder / Dokumen</th>
                    <th className="py-3.5 px-4">Tipe / Lokasi</th>
                    <th className="py-3.5 px-4">Ukuran / Isi</th>
                    <th className="py-3.5 px-5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70 text-sm">
                  {loading ? (
                    <tr>
                      <td colSpan={4} className="py-10 text-center text-slate-400">
                        Memuat data cloud storage...
                      </td>
                    </tr>
                  ) : items.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-10 text-center text-slate-400">
                        Direktori ini kosong. Klik tombol <b>Unggah File</b> untuk menambahkan
                        dokumen.
                      </td>
                    </tr>
                  ) : (
                    items.map((item) => {
                      const filesInsideFolder =
                        item.item_type === "folder"
                          ? allFilesOnly.filter(
                              (f) =>
                                f.bucket_name === item.bucket_name &&
                                f.parent_path === item.name
                            )
                          : [];
                      const folderTotalBytes = filesInsideFolder.reduce(
                        (acc, f) => acc + getItemBytes(f),
                        0
                      );

                      return (
                        <tr
                          key={item.id}
                          className="hover:bg-slate-800/40 transition group"
                        >
                          <td className="py-3.5 px-5">
                            {item.item_type === "folder" ? (
                              <button
                                onClick={() => {
                                  setSelectedBucket(item.bucket_name);
                                  setCurrentFolder(item.name);
                                  setSearchQuery("");
                                }}
                                className="flex items-center gap-3 font-semibold text-amber-300 hover:text-amber-200 cursor-pointer text-left"
                              >
                                {renderFileIcon(item)}
                                <span>{item.name}</span>
                              </button>
                            ) : (
                              <div className="flex items-center gap-3 font-medium text-slate-200">
                                {renderFileIcon(item)}
                                <span>{item.name}</span>
                              </div>
                            )}
                          </td>
                          <td className="py-3.5 px-4">
                            {item.item_type === "folder" ? (
                              <span className="px-2.5 py-1 rounded-md text-xs font-medium bg-amber-500/10 text-amber-300 border border-amber-500/20">
                                FOLDER
                              </span>
                            ) : (
                              <div className="flex items-center gap-2">
                                <span className="px-2 py-0.5 rounded-md text-xs font-semibold bg-slate-800 text-emerald-400 border border-slate-700">
                                  {item.file_ext || "FILE"}
                                </span>
                                <span className="text-xs text-slate-400">
                                  {item.bucket_name}/{item.parent_path}
                                </span>
                              </div>
                            )}
                          </td>
                          <td className="py-3.5 px-4">
                            {item.item_type === "folder" ? (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-slate-800/90 text-slate-300 border border-slate-700">
                                {filesInsideFolder.length} file • {formatBytes(folderTotalBytes)}
                              </span>
                            ) : (
                              <span className="inline-flex items-center px-2.5 py-1 rounded-md text-xs font-semibold bg-sky-500/10 text-sky-300 border border-sky-500/20">
                                {formatBytes(getItemBytes(item))}
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 px-5 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              {item.item_type === "file" && (
                                <>
                                  <button
                                    onClick={() => handlePreview(item)}
                                    title="Lihat Pratinjau File"
                                    className="p-2 rounded-lg bg-sky-500/10 hover:bg-sky-500/20 text-sky-400 border border-sky-500/20 transition cursor-pointer"
                                  >
                                    <Eye className="w-4 h-4" />
                                  </button>
                                  <button
                                    onClick={() => handleDownload(item)}
                                    title="Unduh File"
                                    className="p-2 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/20 transition cursor-pointer"
                                  >
                                    <Download className="w-4 h-4" />
                                  </button>
                                </>
                              )}
                              <button
                                onClick={() => handleDeleteItem(item)}
                                title="Hapus"
                                className="p-2 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/20 transition cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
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
          </main>
        </div>
      )}

      {/* MODAL PREVIEW FILE */}
      {previewItem && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#111827] border border-slate-700 rounded-2xl max-w-3xl w-full overflow-hidden shadow-2xl">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800">
              <div className="flex items-center gap-3">
                {renderFileIcon(previewItem)}
                <div>
                  <h3 className="font-bold text-white text-base">{previewItem.name}</h3>
                  <p className="text-xs text-slate-400">
                    Lokasi: {previewItem.bucket_name}/{previewItem.parent_path || "/"} • Ukuran:{" "}
                    {formatBytes(getItemBytes(previewItem))}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleDownload(previewItem)}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" /> Unduh
                </button>
                <button
                  onClick={closePreview}
                  className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="p-6 bg-slate-950 flex items-center justify-center min-h-[380px]">
              {(previewItem.file_ext || "").toUpperCase() === "PDF" ? (
                <iframe
                  src={previewUrl}
                  className="w-full h-[420px] rounded-xl border border-slate-800 bg-white"
                  title={previewItem.name}
                />
              ) : (previewItem.file_ext || "").toUpperCase() === "JPG" ||
                (previewItem.file_ext || "").toUpperCase() === "PNG" ? (
                <img
                  src={previewUrl}
                  alt={previewItem.name}
                  className="max-h-[400px] rounded-xl border border-slate-800"
                />
              ) : (
                <div className="w-full bg-slate-900 border border-slate-800 rounded-xl p-6 text-left space-y-3">
                  <span className="px-2.5 py-1 rounded-md text-xs font-semibold bg-emerald-500/15 text-emerald-400">
                    PRATINJAU DOKUMEN {previewItem.file_ext} ({formatBytes(getItemBytes(previewItem))})
                  </span>
                  <h4 className="text-lg font-bold text-white">{previewItem.name}</h4>
                  <p className="text-sm text-slate-300 leading-relaxed">
                    Dokumen ini tersimpan pada cloud storage{" "}
                    <b>{previewItem.bucket_name}</b> di dalam direktori{" "}
                    <b>/{previewItem.parent_path || "root"}</b> untuk kebutuhan pengelolaan data
                    akademik Universitas Pamulang (Tahun Akademik 2026/2027).
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL BUAT BUCKET */}
      {showNewBucketModal && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateBucket}
            className="bg-[#111827] border border-slate-700 rounded-2xl p-6 w-full max-w-md space-y-4"
          >
            <h3 className="text-lg font-bold text-white">Buat Bucket Storage Baru</h3>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Nama Bucket</label>
              <input
                type="text"
                required
                placeholder="contoh: bucket-penelitian"
                value={newBucketName}
                onChange={(e) => setNewBucketName(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Deskripsi Fungsi</label>
              <input
                type="text"
                placeholder="Penyimpanan dokumen..."
                value={newBucketDesc}
                onChange={(e) => setNewBucketDesc(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowNewBucketModal(false)}
                className="px-4 py-2 rounded-xl bg-slate-800 text-sm text-slate-300 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-sm font-semibold text-white cursor-pointer"
              >
                Simpan Bucket
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL BUAT FOLDER */}
      {showNewFolderModal && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateFolder}
            className="bg-[#111827] border border-slate-700 rounded-2xl p-6 w-full max-w-md space-y-4"
          >
            <h3 className="text-lg font-bold text-white">
              Buat Folder Baru di {selectedBucket}
            </h3>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Nama Folder</label>
              <input
                type="text"
                required
                placeholder="contoh: Data_Mahasiswa"
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowNewFolderModal(false)}
                className="px-4 py-2 rounded-xl bg-slate-800 text-sm text-slate-300 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-sm font-semibold text-white cursor-pointer"
              >
                Buat Folder
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}