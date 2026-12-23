import React, { useRef, useState } from 'react';
import { Image as ImageIcon, Upload, Loader2, X, Sparkles, GripVertical, CheckCircle2 } from 'lucide-react';
import apiClient from '../api/apiClient';

/**
 * Kompresi gambar lokal / paste ke JPEG (maks 900px, quality 0.82) agar ringan di storage Server Lisensi.
 */
async function compressImageToDataUrl(file: File | Blob, maxDim = 900, quality = 0.82): Promise<string> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(objectUrl);
          reject(new Error('Canvas tidak tersedia'));
          return;
        }
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        URL.revokeObjectURL(objectUrl);
        resolve(dataUrl);
      } catch (err) {
        URL.revokeObjectURL(objectUrl);
        reject(err);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Gagal membaca file gambar'));
    };
    img.src = objectUrl;
  });
}

/**
 * Ekstrak URL gambar dari event drag & drop situs marketplace (Tokopedia, Shopee, Blibli, SIPLah, Google).
 */
function extractImageUrlFromDataTransfer(dt: DataTransfer): string | null {
  const html = dt.getData('text/html') || '';
  if (html) {
    const imgMatch = html.match(/<img[^>]+(?:src|data-src)=["']([^"']+)["']/i);
    if (imgMatch?.[1] && /^https?:\/\//i.test(imgMatch[1].trim())) {
      return imgMatch[1].trim().replace(/&amp;/g, '&');
    }
  }

  const uriList = dt.getData('text/uri-list') || '';
  for (const line of uriList.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith('#') && /^https?:\/\//i.test(trimmed)) {
      return trimmed;
    }
  }

  const plain = (dt.getData('text/plain') || '').trim();
  if (/^https?:\/\/\S+$/i.test(plain)) {
    return plain;
  }

  return null;
}

/**
 * Merapikan teks spesifikasi / deskripsi yang di-drag langsung dari halaman marketplace
 * (mengubah tab tabel Key\tValue -> Key: Value, memangkas baris kosong berlebih, merapikan spasi).
 */
export function cleanMarketplaceSpecText(raw: string, compactSingleLine = false): string {
  const lines = (raw || '')
    .replace(/\r/g, '')
    .split('\n')
    .map((line) => {
      // Baris tabel marketplace yang terpisah TAB -> ubah menjadi "Label: Nilai"
      const tabParts = line
        .split('\t')
        .map((p) => p.trim())
        .filter(Boolean);
      if (tabParts.length === 2 && !tabParts[0].endsWith(':')) {
        return `${tabParts[0]}: ${tabParts[1]}`;
      }
      return tabParts.join(' ').replace(/\s{2,}/g, ' ').trim();
    })
    .filter(Boolean);

  if (compactSingleLine) {
    return lines.join(', ');
  }
  return lines.join('\n');
}

interface MarketplaceImageDropzoneProps {
  label: string;
  value: string;
  onChange: (nextUrl: string) => void;
  compact?: boolean;
}

export const MarketplaceImageDropzone: React.FC<MarketplaceImageDropzoneProps> = ({
  label,
  value,
  onChange,
  compact = false,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [statusHint, setStatusHint] = useState<string | null>(null);

  const uploadLocalImage = async (file: File | Blob) => {
    setProcessing(true);
    setStatusHint('Mengompres & mengunggah foto...');
    try {
      const base64Data = await compressImageToDataUrl(file, 900, 0.82);
      const res = await apiClient.post('/api/admin/catalog/sarpras/upload-image', { base64Data });
      if (res.data?.imageUrl) {
        onChange(res.data.imageUrl);
        setStatusHint('Foto terkompresi & tersimpan di Server Lisensi');
      }
    } catch (err: any) {
      setStatusHint(err?.response?.data?.message || 'Gagal mengunggah gambar');
    } finally {
      setProcessing(false);
    }
  };

  const mirrorExternalImage = async (externalUrl: string) => {
    setProcessing(true);
    setStatusHint('Menarik foto dari marketplace ke Server Lisensi...');
    try {
      const res = await apiClient.post('/api/admin/catalog/sarpras/mirror-image', { url: externalUrl });
      const finalUrl = res.data?.imageUrl || externalUrl;
      onChange(finalUrl);
      setStatusHint(
        res.data?.mirrored
          ? 'Foto berhasil di-mirror permanen ke Server Lisensi'
          : 'Foto terpasang dari URL marketplace'
      );
    } catch {
      onChange(externalUrl);
      setStatusHint('Foto terpasang dari URL marketplace');
    } finally {
      setProcessing(false);
    }
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);

    // 1. Cek jika user drag file gambar dari komputer
    const files = Array.from(e.dataTransfer.files || []).filter((f) => f.type.startsWith('image/'));
    if (files.length > 0) {
      await uploadLocalImage(files[0]);
      return;
    }

    // 2. Cek jika user drag gambar langsung dari situs marketplace (Tokopedia/Shopee/SIPLah/Google)
    const droppedUrl = extractImageUrlFromDataTransfer(e.dataTransfer);
    if (droppedUrl) {
      await mirrorExternalImage(droppedUrl);
      return;
    }

    setStatusHint('Tidak ada gambar terdeteksi — tarik langsung gambar produk dari marketplace atau file komputer.');
  };

  const handlePaste = async (e: React.ClipboardEvent) => {
    const items = Array.from(e.clipboardData?.items || []);
    const imgItem = items.find((i) => i.type.startsWith('image/'));
    if (imgItem) {
      e.preventDefault();
      const file = imgItem.getAsFile();
      if (file) await uploadLocalImage(file);
      return;
    }
    const text = (e.clipboardData?.getData('text/plain') || '').trim();
    if (/^https?:\/\/\S+$/i.test(text) && !value) {
      e.preventDefault();
      await mirrorExternalImage(text);
    }
  };

  return (
    <div className="space-y-1.5" onPaste={(e) => void handlePaste(e)}>
      <div className="flex items-center justify-between gap-2">
        <label className="block text-[11px] font-bold text-slate-300">{label}</label>
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={processing}
          className="inline-flex items-center gap-1 text-[10px] font-bold text-indigo-400 hover:text-indigo-300 cursor-pointer"
        >
          <Upload className="w-3 h-3" />
          Pilih File
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void uploadLocalImage(f);
            e.target.value = '';
          }}
        />
      </div>

      {/* Interactive Dropzone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setIsDragOver(true);
        }}
        onDragLeave={(e) => {
          e.preventDefault();
          setIsDragOver(false);
        }}
        onDrop={(e) => void handleDrop(e)}
        className={`rounded-xl border-2 border-dashed transition-all ${
          isDragOver
            ? 'border-indigo-400 bg-indigo-500/15 scale-[1.01]'
            : 'border-slate-700 bg-slate-950/70 hover:border-slate-600'
        } ${compact ? 'p-2.5' : 'p-3'}`}
      >
        <div className="flex items-center gap-3">
          {value.trim() ? (
            <div className={`relative rounded-lg overflow-hidden border border-slate-700 bg-slate-900 shrink-0 ${compact ? 'w-14 h-14' : 'w-20 h-16'}`}>
              <img src={value} alt="Preview" className="w-full h-full object-cover" />
              <button
                type="button"
                onClick={() => {
                  onChange('');
                  setStatusHint(null);
                }}
                className="absolute top-0.5 right-0.5 p-0.5 rounded-full bg-slate-950/80 text-white hover:bg-rose-600"
                title="Hapus foto"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          ) : (
            <div className={`rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-center text-slate-500 shrink-0 ${compact ? 'w-14 h-14' : 'w-20 h-16'}`}>
              {processing ? <Loader2 className="w-5 h-5 animate-spin text-indigo-400" /> : <ImageIcon className="w-5 h-5" />}
            </div>
          )}

          <div className="min-w-0 flex-1 space-y-1.5">
            <p className="text-[11px] text-slate-300 leading-snug">
              {processing ? (
                <span className="text-indigo-400 font-semibold flex items-center gap-1.5">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  {statusHint || 'Memproses gambar...'}
                </span>
              ) : isDragOver ? (
                <span className="text-indigo-300 font-bold">Lepaskan gambar marketplace di sini!</span>
              ) : (
                <>
                  <strong>Drag foto langsung</strong> dari Tokopedia / Shopee / SIPLah,{' '}
                  <strong>Paste (Ctrl+V)</strong>, atau tarik file ke kotak ini.
                </>
              )}
            </p>
            <input
              type="url"
              value={value}
              onChange={(e) => onChange(e.target.value)}
              placeholder="Atau tempel URL https://..."
              className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-[11px] text-white focus:outline-none focus:border-indigo-500"
            />
            {!processing && statusHint && (
              <p className="text-[10px] text-emerald-400 flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3 shrink-0" />
                <span>{statusHint}</span>
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

interface MarketplaceTextDropAreaProps {
  label: string;
  value: string;
  onChange: (nextText: string) => void;
  placeholder?: string;
  rows?: number;
  compactSingleLine?: boolean;
}

export const MarketplaceTextDropArea: React.FC<MarketplaceTextDropAreaProps> = ({
  label,
  value,
  onChange,
  placeholder,
  rows = 3,
  compactSingleLine = false,
}) => {
  const [isDragOver, setIsDragOver] = useState(false);

  const handleDropText = (e: React.DragEvent) => {
    const rawPlain = e.dataTransfer.getData('text/plain');
    if (!rawPlain || !rawPlain.trim()) return;

    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);

    const cleaned = cleanMarketplaceSpecText(rawPlain, compactSingleLine);
    if (!cleaned) return;

    // Jika kotak sudah berisi teks, gabungkan dengan rapi; jika kosong, langsung isi
    if (value.trim()) {
      const separator = compactSingleLine ? ', ' : '\n';
      onChange(`${value.trim()}${separator}${cleaned}`);
    } else {
      onChange(cleaned);
    }
  };

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2">
        <label className="text-[11px] font-bold text-slate-300 flex items-center gap-1.5">
          <GripVertical className="w-3 h-3 text-indigo-400" />
          <span>{label}</span>
          <span className="text-[10px] font-normal text-slate-400">(bisa drag teks dari marketplace)</span>
        </label>
        {value.trim() && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onChange(cleanMarketplaceSpecText(value, compactSingleLine))}
              className="inline-flex items-center gap-1 text-[10px] font-bold text-indigo-400 hover:text-indigo-300 cursor-pointer"
              title="Rapikan spasi, tab tabel, dan baris kosong"
            >
              <Sparkles className="w-3 h-3" />
              Rapikan
            </button>
            <button
              type="button"
              onClick={() => onChange('')}
              className="text-[10px] font-semibold text-slate-400 hover:text-rose-400 cursor-pointer"
            >
              Kosongkan
            </button>
          </div>
        )}
      </div>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragOver(true);
        }}
        onDragLeave={() => setIsDragOver(false)}
        onDrop={handleDropText}
        className={`relative rounded-xl transition-all ${
          isDragOver ? 'ring-2 ring-indigo-400 bg-indigo-500/10' : ''
        }`}
      >
        <textarea
          rows={rows}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className={`w-full px-3.5 py-2 rounded-xl bg-slate-950 border text-xs text-white focus:outline-none focus:border-indigo-500 transition ${
            isDragOver ? 'border-indigo-400' : 'border-slate-700'
          }`}
        />
        {isDragOver && (
          <div className="pointer-events-none absolute inset-0 rounded-xl bg-indigo-600/20 border-2 border-dashed border-indigo-400 flex items-center justify-center">
            <span className="px-3 py-1 rounded-lg bg-slate-950/90 text-indigo-300 text-xs font-bold shadow-lg">
              Lepaskan teks spesifikasi / deskripsi di sini
            </span>
          </div>
        )}
      </div>
    </div>
  );
};
