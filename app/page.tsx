'use client';

import React, { useState, useEffect, useRef } from 'react';
import { supabase } from '@/lib/supabase';
import {
  Folder,
  FileText,
  Upload,
  FolderPlus,
  Search,
  Trash2,
  Plus,
  Database,
  ChevronRight,
  Download,
  HardDrive,
  X,
} from 'lucide-react';

interface Bucket {
  id: string;
  name: string;
  description: string;
}

interface StorageItem {
  id: string;
  bucket_name: string;
  parent_path: string;
  name: string;
  item_type: 'folder' | 'file';
  file_ext: string | null;
  size_bytes: number;
  file_url: string | null;
  storage_path: string | null;
  created_at: string;
}

const ALLOWED_EXTENSIONS = ['pdf', 'docx', 'xlsx', 'jpg', 'jpeg'];

export default function BucketStoragePage() {
  const [buckets, setBuckets] = useState<Bucket[]>([]);
  const [activeBucket, setActiveBucket] = useState<string>('bucket-akademik');
  const [currentPath, setCurrentPath] = useState<string>('');
  const [items, setItems] = useState<StorageItem[]>([]);
  const [allFilesStats, setAllFilesStats] = useState<{ count: number; totalBytes: number }>({
    count: 0,
    totalBytes: 0,
  });
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);
  const [uploading, setUploading] = useState<boolean>(false);
  const [isDragging, setIsDragging] = useState<boolean>(false);

  // Modal states
  const [showBucketModal, setShowBucketModal] = useState<boolean>(false);
  const [newBucketName, setNewBucketName] = useState<string>('');
  const [newBucketDesc, setNewBucketDesc] = useState<string>('');

  const [showFolderModal, setShowFolderModal] = useState<boolean>(false);
  const [newFolderName, setNewFolderName] = useState<string>('');

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetchBuckets();
    fetchStats();
  }, []);

  useEffect(() => {
    if (activeBucket) {
      fetchItems();
    }
  }, [activeBucket, currentPath, searchQuery]);

  async function fetchBuckets() {
    const { data, error } = await supabase
      .from('storage_buckets')
      .select('*')
      .order('created_at', { ascending: true });
    if (!error && data) {
      setBuckets(data);
      if (data.length > 0 && !data.some((b) => b.name === activeBucket)) {
        setActiveBucket(data[0].name);
      }
    }
  }

  async function fetchStats() {
    const { data } = await supabase
      .from('storage_items')
      .select('size_bytes')
      .eq('item_type', 'file');
    if (data) {
      const totalBytes = data.reduce((acc, item) => acc + (item.size_bytes || 0), 0);
      setAllFilesStats({ count: data.length, totalBytes });
    }
  }

  async function fetchItems() {
    setLoading(true);
    let query = supabase
      .from('storage_items')
      .select('*')
      .eq('bucket_name', activeBucket);

    if (searchQuery.trim() !== '') {
      query = query.ilike('name', `%${searchQuery.trim()}%`);
    } else {
      query = query.eq('parent_path', currentPath);
    }

    const { data, error } = await query
      .order('item_type', { ascending: false }) // folder di atas
      .order('name', { ascending: true });

    if (!error && data) {
      setItems(data as StorageItem[]);
    }
    setLoading(false);
  }

  async function handleCreateBucket(e: React.FormEvent) {
    e.preventDefault();
    const formattedName = newBucketName
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, '-');
    if (!formattedName) return;

    const { error } = await supabase.from('storage_buckets').insert({
      name: formattedName,
      description: newBucketDesc.trim() || 'Bucket penyimpanan akademik',
    });

    if (error) {
      alert('Gagal membuat bucket: ' + error.message);
      return;
    }

    setNewBucketName('');
    setNewBucketDesc('');
    setShowBucketModal(false);
    await fetchBuckets();
    setActiveBucket(formattedName);
    setCurrentPath('');
  }

  async function handleDeleteBucket(bucketName: string) {
    if (!confirm(`Hapus bucket "${bucketName}" beserta seluruh isinya?`)) return;
    await supabase.from('storage_buckets').delete().eq('name', bucketName);
    await fetchBuckets();
    await fetchStats();
  }

  async function handleCreateFolder(e: React.FormEvent) {
    e.preventDefault();
    const cleanFolder = newFolderName.trim().replace(/\//g, '_');
    if (!cleanFolder) return;

    const { error } = await supabase.from('storage_items').insert({
      bucket_name: activeBucket,
      parent_path: currentPath,
      name: cleanFolder,
      item_type: 'folder',
      size_bytes: 0,
    });

    if (error) {
      alert('Gagal membuat folder: ' + error.message);
      return;
    }

    setNewFolderName('');
    setShowFolderModal(false);
    fetchItems();
  }

  async function handleFileUpload(fileList: FileList | null) {
    if (!fileList || fileList.length === 0) return;
    setUploading(true);

    for (let i = 0; i < fileList.length; i++) {
      const file = fileList[i];
      const ext = file.name.split('.').pop()?.toLowerCase() || '';

      if (!ALLOWED_EXTENSIONS.includes(ext)) {
        alert(`Format "${file.name}" tidak didukung. Gunakan PDF, DOCX, XLSX, atau JPG.`);
        continue;
      }

      const folderPrefix = currentPath ? `${activeBucket}/${currentPath}` : activeBucket;
      const storagePath = `${folderPrefix}/${Date.now()}_${file.name}`;

      const { error: uploadError } = await supabase.storage
        .from('academic-storage')
        .upload(storagePath, file, { upsert: true });

      if (uploadError) {
        alert(`Gagal mengunggah ${file.name}: ${uploadError.message}`);
        continue;
      }

      const { data: publicUrlData } = supabase.storage
        .from('academic-storage')
        .getPublicUrl(storagePath);

      await supabase.from('storage_items').insert({
        bucket_name: activeBucket,
        parent_path: currentPath,
        name: file.name,
        item_type: 'file',
        file_ext: ext.toUpperCase(),
        size_bytes: file.size,
        file_url: publicUrlData.publicUrl,
        storage_path: storagePath,
      });
    }

    setUploading(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
    fetchItems();
    fetchStats();
  }

  async function handleDeleteItem(item: StorageItem) {
    if (!confirm(`Hapus ${item.item_type === 'folder' ? 'folder' : 'file'} "${item.name}"?`)) return;

    if (item.item_type === 'file' && item.storage_path) {
      await supabase.storage.from('academic-storage').remove([item.storage_path]);
    }

    await supabase.from('storage_items').delete().eq('id', item.id);
    fetchItems();
    fetchStats();
  }

  function formatBytes(bytes: number) {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }

  const breadcrumbs = currentPath ? currentPath.split('/') : [];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 flex flex-col md:flex-row font-sans">
      {/* Sidebar Kiri: Daftar Bucket */}
      <aside className="w-full md:w-72 bg-white border-r border-slate-200 flex flex-col justify-between p-4">
        <div>
          <div className="flex items-center justify-between mb-6 pb-4 border-b border-slate-100">
            <div className="flex items-center gap-2.5">
              <div className="bg-emerald-600 text-white p-2 rounded-lg">
                <Database className="w-5 h-5" />
              </div>
              <div>
                <h1 className="font-bold text-slate-900 text-base leading-tight">Cloud Storage</h1>
                <p className="text-xs text-slate-500">Sistem Bucket Akademik</p>
              </div>
            </div>
            <button
              onClick={() => setShowBucketModal(true)}
              className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium px-2.5 py-1.5 rounded-md flex items-center gap-1 transition"
            >
              <Plus className="w-3.5 h-3.5" /> Buat bucket
            </button>
          </div>

          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2 px-2">
            Daftar Bucket ({buckets.length})
          </p>

          <nav className="space-y-1">
            {buckets.map((bucket) => {
              const isActive = bucket.name === activeBucket;
              return (
                <div
                  key={bucket.id}
                  onClick={() => {
                    setActiveBucket(bucket.name);
                    setCurrentPath('');
                    setSearchQuery('');
                  }}
                  className={`group flex items-center justify-between px-3 py-2.5 rounded-lg cursor-pointer transition ${
                    isActive
                      ? 'bg-emerald-50 text-emerald-800 font-semibold border border-emerald-200'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <HardDrive
                      className={`w-4 h-4 shrink-0 ${
                        isActive ? 'text-emerald-600' : 'text-slate-400'
                      }`}
                    />
                    <div className="truncate">
                      <div className="text-sm truncate">{bucket.name}</div>
                      <div className="text-[11px] font-normal text-slate-400 truncate">
                        {bucket.description}
                      </div>
                    </div>
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteBucket(bucket.name);
                    }}
                    title="Hapus Bucket"
                    className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-red-600 p-1 rounded transition"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </nav>
        </div>

        {/* Info Kapasitas Terpakai */}
        <div className="mt-6 pt-4 border-t border-slate-100 bg-slate-50 rounded-lg p-3">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
            <span>Total File Tersimpan</span>
            <span className="font-semibold text-slate-700">{allFilesStats.count} file</span>
          </div>
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Kapasitas Terpakai</span>
            <span className="font-semibold text-emerald-700">
              {formatBytes(allFilesStats.totalBytes)}
            </span>
          </div>
        </div>
      </aside>

      {/* Area Utama Kanan */}
      <main className="flex-1 p-6 max-w-6xl mx-auto w-full">
        {/* Header & Breadcrumb */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-6">
          <div>
            <div className="flex items-center gap-1.5 text-sm text-slate-500 flex-wrap">
              <button
                onClick={() => {
                  setCurrentPath('');
                  setSearchQuery('');
                }}
                className="font-semibold text-emerald-700 hover:underline"
              >
                {activeBucket}
              </button>
              {breadcrumbs.map((crumb, idx) => {
                const targetPath = breadcrumbs.slice(0, idx + 1).join('/');
                return (
                  <React.Fragment key={targetPath}>
                    <ChevronRight className="w-4 h-4 text-slate-400" />
                    <button
                      onClick={() => setCurrentPath(targetPath)}
                      className="hover:underline text-slate-700 font-medium"
                    >
                      {crumb}
                    </button>
                  </React.Fragment>
                );
              })}
            </div>
            <p className="text-xs text-slate-400 mt-1">
              {buckets.find((b) => b.name === activeBucket)?.description}
            </p>
          </div>

          {/* Toolbar Pencarian, Folder Baru & Unggah File */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nama..."
                className="pl-9 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 w-52"
              />
            </div>

            <button
              onClick={() => setShowFolderModal(true)}
              className="px-3.5 py-2 text-sm font-medium bg-white border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 flex items-center gap-1.5 transition"
            >
              <FolderPlus className="w-4 h-4 text-slate-500" /> Folder baru
            </button>

            <button
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
              className="px-4 py-2 text-sm font-medium bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg flex items-center gap-1.5 transition disabled:opacity-50"
            >
              <Upload className="w-4 h-4" />
              {uploading ? 'Mengunggah...' : 'Unggah file'}
            </button>

            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept=".pdf,.docx,.xlsx,.jpg,.jpeg"
              onChange={(e) => handleFileUpload(e.target.files)}
              className="hidden"
            />
          </div>
        </div>

        {/* Zona Drag and Drop */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            handleFileUpload(e.dataTransfer.files);
          }}
          className={`mb-6 border-2 border-dashed rounded-xl p-5 text-center transition ${
            isDragging
              ? 'border-emerald-500 bg-emerald-50/70'
              : 'border-slate-300 bg-white hover:border-emerald-400'
          }`}
        >
          <p className="text-sm text-slate-600">
            Seret file ke sini untuk mengunggah ke{' '}
            <span className="font-semibold text-emerald-700">
              {activeBucket}/{currentPath ? `${currentPath}/` : ''}
            </span>
          </p>
          <p className="text-xs text-slate-400 mt-1">
            Mendukung format dokumen: PDF, DOCX, XLSX, dan JPG
          </p>
        </div>

        {/* Tabel Daftar Folder & File */}
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                <th className="py-3 px-4 font-semibold">Nama</th>
                <th className="py-3 px-4 font-semibold">Tipe / Lokasi</th>
                <th className="py-3 px-4 font-semibold">Ukuran</th>
                <th className="py-3 px-4 font-semibold">Waktu Diunggah</th>
                <th className="py-3 px-4 font-semibold text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-slate-400">
                    Memuat data bucket...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-slate-400">
                    {searchQuery
                      ? `Tidak ada file atau folder yang cocok dengan "${searchQuery}"`
                      : 'Folder ini masih kosong. Buat folder baru atau unggah file di atas.'}
                  </td>
                </tr>
              ) : (
                items.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50 transition">
                    <td className="py-3 px-4">
                      {item.item_type === 'folder' ? (
                        <button
                          onClick={() => {
                            const nextPath = currentPath
                              ? `${currentPath}/${item.name}`
                              : item.name;
                            setCurrentPath(nextPath);
                            setSearchQuery('');
                          }}
                          className="flex items-center gap-2.5 font-medium text-slate-800 hover:text-emerald-700"
                        >
                          <Folder className="w-5 h-5 text-amber-500 fill-amber-100 shrink-0" />
                          <span>{item.name}</span>
                        </button>
                      ) : (
                        <div className="flex items-center gap-2.5">
                          <FileText className="w-5 h-5 text-emerald-600 shrink-0" />
                          <span className="font-medium text-slate-700">{item.name}</span>
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-500">
                      {item.item_type === 'folder' ? (
                        <span className="px-2 py-0.5 bg-amber-50 text-amber-700 rounded font-medium">
                          Folder
                        </span>
                      ) : (
                        <div>
                          <span className="px-2 py-0.5 bg-slate-100 text-slate-700 rounded font-semibold">
                            {item.file_ext}
                          </span>
                          {searchQuery && item.parent_path && (
                            <span className="ml-2 text-slate-400">/{item.parent_path}</span>
                          )}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-slate-500 text-xs">
                      {item.item_type === 'folder' ? '—' : formatBytes(item.size_bytes)}
                    </td>
                    <td className="py-3 px-4 text-slate-500 text-xs">
                      {new Date(item.created_at).toLocaleDateString('id-ID', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        {item.item_type === 'file' && item.file_url && (
                          <a
                            href={item.file_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Buka / Unduh File"
                            className="p-1.5 text-slate-500 hover:text-emerald-600 rounded hover:bg-emerald-50 transition"
                          >
                            <Download className="w-4 h-4" />
                          </a>
                        )}
                        <button
                          onClick={() => handleDeleteItem(item)}
                          title="Hapus"
                          className="p-1.5 text-slate-400 hover:text-red-600 rounded hover:bg-red-50 transition"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </main>

      {/* Modal Buat Bucket Baru */}
      {showBucketModal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl max-w-md w-full p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-lg text-slate-900">Buat Bucket Baru</h3>
              <button
                onClick={() => setShowBucketModal(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateBucket} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Nama Bucket
                </label>
                <input
                  type="text"
                  required
                  placeholder="contoh: bucket-penelitian"
                  value={newBucketName}
                  onChange={(e) => setNewBucketName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Deskripsi Bucket
                </label>
                <input
                  type="text"
                  placeholder="contoh: Penyimpanan dokumen penelitian"
                  value={newBucketDesc}
                  onChange={(e) => setNewBucketDesc(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowBucketModal(false)}
                  className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm bg-emerald-600 hover:bg-emerald-700 text-white font-medium rounded-lg"
                >
                  Simpan Bucket
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Buat Folder Baru */}
      {showFolderModal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl max-w-md w-full p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-lg text-slate-900">Buat Folder Baru</h3>
              <button
                onClick={() => setShowFolderModal(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateFolder} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Nama Folder di {activeBucket}/{currentPath}
                </label>
                <input
                  type="text"
                  required
                  placeholder="contoh: Data_Mahasiswa"
                  value={newFolderName}
                  onChange={(e) => setNewFolderName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowFolderModal(false)}
                  className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm bg-emerald-600 hover:bg-emerald-700 text-white font-medium rounded-lg"
                >
                  Buat Folder
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}