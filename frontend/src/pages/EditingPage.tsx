import { useState, useRef, useEffect, useCallback } from 'react';
import axios from 'axios';
import { UploadDropzone } from '../components/UploadDropzone';
import {
  Download, CheckCircle, Lock, Unlock, RotateCcw, Crop, Maximize2, FileText,
  Trash2, ArrowLeftRight, RotateCw, Scissors, Droplets, GitMerge, ChevronLeft, ChevronRight, Plus, Eraser
} from 'lucide-react';

type EditMode = 'resize' | 'crop' | 'pdf';
type PdfSubMode = 'delete' | 'reorder' | 'rotate' | 'split' | 'watermark' | 'remove-watermark' | 'merge';
interface CropBox { x: number; y: number; w: number; h: number }

const PDF_SUB_TABS: { id: PdfSubMode; label: string; icon: React.ReactNode }[] = [
  { id: 'delete',    label: 'Delete Pages',  icon: <Trash2 size={14} /> },
  { id: 'reorder',   label: 'Reorder Pages', icon: <ArrowLeftRight size={14} /> },
  { id: 'rotate',    label: 'Rotate Pages',  icon: <RotateCw size={14} /> },
  { id: 'split',     label: 'Split / Extract', icon: <Scissors size={14} /> },
  { id: 'watermark', label: 'Watermark',     icon: <Droplets size={14} /> },
  { id: 'remove-watermark', label: 'Remove Watermark', icon: <Eraser size={14} /> },
  { id: 'merge',     label: 'Merge PDFs',    icon: <GitMerge size={14} /> },
];

export function EditingPage() {
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [fileType, setFileType] = useState<'image' | 'pdf' | null>(null);
  const [mode, setMode] = useState<EditMode>('resize');
  const [isUploading, setIsUploading] = useState(false);
  const [result, setResult] = useState<{ status: string; message: string; taskId?: string } | null>(null);

  // ── Resize state ──────────────────────────────────────────────────────────
  const [width, setWidth] = useState('800');
  const [height, setHeight] = useState('600');
  const [isResizing, setIsResizing] = useState(false);
  const [lockAspectRatio, setLockAspectRatio] = useState(true);
  const [aspectRatio, setAspectRatio] = useState(1);
  const containerResizeRef = useRef<HTMLDivElement>(null);

  // ── Crop state ────────────────────────────────────────────────────────────
  const [cropBox, setCropBox] = useState<CropBox>({ x: 0, y: 0, w: 0, h: 0 });
  const [isCropping, setIsCropping] = useState(false);
  const [cropStart, setCropStart] = useState<{ x: number; y: number } | null>(null);
  const cropImgRef = useRef<HTMLImageElement>(null);
  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });

  // ── PDF shared state ──────────────────────────────────────────────────────
  const [pdfPageCount, setPdfPageCount] = useState(0);
  const [, setPdfFilePath] = useState<string | null>(null);
  const [pdfSubMode, setPdfSubMode] = useState<PdfSubMode>('delete');
  const [thumbnails, setThumbnails] = useState<string[]>([]);
  const [thumbnailsLoading, setThumbnailsLoading] = useState(false);

  // ── PDF: Delete ───────────────────────────────────────────────────────────
  const [selectedPages, setSelectedPages] = useState<Set<number>>(new Set());

  // ── PDF: Reorder ──────────────────────────────────────────────────────────
  const [pageOrder, setPageOrder] = useState<number[]>([]);
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null);

  // ── PDF: Rotate ───────────────────────────────────────────────────────────
  const [pageRotations, setPageRotations] = useState<Record<number, number>>({});

  // ── PDF: Split ────────────────────────────────────────────────────────────
  const [splitFrom, setSplitFrom] = useState(1);
  const [splitTo, setSplitTo] = useState(1);

  // ── PDF: Watermark ────────────────────────────────────────────────────────
  const [watermarkText, setWatermarkText] = useState('CONFIDENTIAL');
  const [watermarkOpacity, setWatermarkOpacity] = useState(0.3);
  const [watermarkPosition, setWatermarkPosition] = useState('diagonal');
  const [removeWatermarkText, setRemoveWatermarkText] = useState('CONFIDENTIAL');

  // ── PDF: Merge ────────────────────────────────────────────────────────────
  const [mergeFiles, setMergeFiles] = useState<File[]>([]);

  // ─────────────────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!file) return;
    const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    setFileType(isPdf ? 'pdf' : 'image');
    setMode(isPdf ? 'pdf' : 'resize');
    setResult(null);
    setSelectedPages(new Set());
    setPdfPageCount(0);
    setPdfFilePath(null);
    setThumbnails([]);
    setPageOrder([]);
    setPageRotations({});

    if (!isPdf) {
      const url = URL.createObjectURL(file);
      setPreviewUrl(url);
      const img = new Image();
      img.onload = () => {
        setWidth(img.width.toString());
        setHeight(img.height.toString());
        setAspectRatio(img.width / img.height);
        setNaturalSize({ w: img.width, h: img.height });
        setCropBox({ x: 0, y: 0, w: img.width, h: img.height });
      };
      img.src = url;
      return () => URL.revokeObjectURL(url);
    }
  }, [file]);

  const pollStatus = useCallback(async (taskId: string) => {
    const interval = setInterval(async () => {
      try {
        const res = await axios.get(`http://localhost:8080/api/upload/${taskId}/status`);
        const { status } = res.data;
        if (status === 'COMPLETED') {
          setResult({ status: 'success', message: 'File processed successfully!', taskId });
          setIsUploading(false);
          clearInterval(interval);
        } else if (status === 'FAILED') {
          setResult({ status: 'error', message: 'Processing failed. Please try again.' });
          setIsUploading(false);
          clearInterval(interval);
        }
      } catch {
        setResult({ status: 'error', message: 'Failed to check status.' });
        setIsUploading(false);
        clearInterval(interval);
      }
    }, 2000);
  }, []);

  const handlePdfUpload = async (f: File) => {
    setIsUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', f);
      fd.append('taskType', 'PDF_INFO');
      const res = await axios.post<{ taskId: string; filePath: string }>(
        'http://localhost:8080/api/upload', fd
      );
      if (res.data.filePath) {
        const fp = res.data.filePath;
        setPdfFilePath(fp);

        // Page count
        const infoRes = await axios.get<{ pageCount: number }>(
          `http://localhost:8080/api/upload/pdf-page-count?filePath=${encodeURIComponent(fp)}`
        );
        const count = infoRes.data.pageCount;
        setPdfPageCount(count);
        setPageOrder(Array.from({ length: count }, (_, i) => i + 1));
        setSplitFrom(1);
        setSplitTo(count);

        // Thumbnails
        setThumbnailsLoading(true);
        try {
          const thumbRes = await axios.get<{ thumbnails: string[] }>(
            `http://localhost:8080/api/upload/pdf-thumbnails?filePath=${encodeURIComponent(fp)}`
          );
          setThumbnails(thumbRes.data.thumbnails);
        } catch { /* thumbnails optional */ }
        setThumbnailsLoading(false);
      }
    } catch {
      setPdfPageCount(0);
    }
    setIsUploading(false);
  };

  // ── Resize mouse handlers ─────────────────────────────────────────────────
  const handleResizeMouseDown = (e: React.MouseEvent) => { e.preventDefault(); setIsResizing(true); };

  useEffect(() => {
    if (!isResizing) return;
    const onMove = (e: MouseEvent) => {
      if (!containerResizeRef.current) return;
      const rect = containerResizeRef.current.getBoundingClientRect();
      const newW = Math.max(50, Math.round(e.clientX - rect.left));
      if (lockAspectRatio) {
        setWidth(newW.toString());
        setHeight(Math.round(newW / aspectRatio).toString());
      } else {
        const newH = Math.max(50, Math.round(e.clientY - rect.top));
        setWidth(newW.toString());
        setHeight(newH.toString());
      }
    };
    const onUp = () => setIsResizing(false);
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => { window.removeEventListener('mousemove', onMove); window.removeEventListener('mouseup', onUp); };
  }, [isResizing, lockAspectRatio, aspectRatio]);

  // ── Crop mouse handlers ───────────────────────────────────────────────────
  const getCropCoords = (e: React.MouseEvent) => {
    if (!cropImgRef.current) return { px: 0, py: 0 };
    const rect = cropImgRef.current.getBoundingClientRect();
    const scaleX = naturalSize.w / rect.width;
    const scaleY = naturalSize.h / rect.height;
    return {
      px: Math.round((e.clientX - rect.left) * scaleX),
      py: Math.round((e.clientY - rect.top) * scaleY),
    };
  };

  const onCropMouseDown = (e: React.MouseEvent) => {
    e.preventDefault();
    const { px, py } = getCropCoords(e);
    setCropStart({ x: px, y: py });
    setIsCropping(true);
    setCropBox({ x: px, y: py, w: 0, h: 0 });
  };

  const onCropMouseMove = (e: React.MouseEvent) => {
    if (!isCropping || !cropStart) return;
    const { px, py } = getCropCoords(e);
    const x = Math.min(cropStart.x, px);
    const y = Math.min(cropStart.y, py);
    const w = Math.abs(px - cropStart.x);
    const h = Math.abs(py - cropStart.y);
    setCropBox({ x, y, w, h });
  };

  const onCropMouseUp = () => setIsCropping(false);

  const getCropDisplayBox = () => {
    if (!cropImgRef.current || naturalSize.w === 0) return null;
    const rect = cropImgRef.current.getBoundingClientRect();
    const scaleX = rect.width / naturalSize.w;
    const scaleY = rect.height / naturalSize.h;
    return {
      left: cropBox.x * scaleX,
      top: cropBox.y * scaleY,
      width: cropBox.w * scaleX,
      height: cropBox.h * scaleY,
    };
  };

  // ── Reorder drag ──────────────────────────────────────────────────────────
  const onDragStart = (idx: number) => setDragIdx(idx);
  const onDragOver = (e: React.DragEvent, idx: number) => { e.preventDefault(); setDragOverIdx(idx); };
  const onDrop = (idx: number) => {
    if (dragIdx === null || dragIdx === idx) { setDragIdx(null); setDragOverIdx(null); return; }
    const updated = [...pageOrder];
    const [moved] = updated.splice(dragIdx, 1);
    updated.splice(idx, 0, moved);
    setPageOrder(updated);
    setDragIdx(null);
    setDragOverIdx(null);
  };

  // ── Submit handlers ───────────────────────────────────────────────────────
  const handleResize = async () => {
    if (!file) return;
    setIsUploading(true); setResult(null);
    const fd = new FormData();
    fd.append('file', file); fd.append('taskType', 'EDITING');
    fd.append('width', width); fd.append('height', height);
    try {
      const res = await axios.post('http://localhost:8080/api/upload', fd);
      setResult({ status: 'processing', message: 'Resizing image...' });
      pollStatus(res.data.taskId);
    } catch { setResult({ status: 'error', message: 'Upload failed.' }); setIsUploading(false); }
  };

  const handleCrop = async () => {
    if (!file || cropBox.w < 2 || cropBox.h < 2) return;
    setIsUploading(true); setResult(null);
    const fd = new FormData();
    fd.append('file', file); fd.append('taskType', 'CROP');
    fd.append('cropX', String(cropBox.x)); fd.append('cropY', String(cropBox.y));
    fd.append('cropWidth', String(cropBox.w)); fd.append('cropHeight', String(cropBox.h));
    try {
      const res = await axios.post('http://localhost:8080/api/upload', fd);
      setResult({ status: 'processing', message: 'Cropping image...' });
      pollStatus(res.data.taskId);
    } catch { setResult({ status: 'error', message: 'Upload failed.' }); setIsUploading(false); }
  };

  const handlePdfDelete = async () => {
    if (!file || selectedPages.size === 0) return;
    setIsUploading(true); setResult(null);
    const fd = new FormData();
    fd.append('file', file); fd.append('taskType', 'PDF_EDIT');
    fd.append('pagesToDelete', Array.from(selectedPages).join(','));
    try {
      const res = await axios.post('http://localhost:8080/api/upload', fd);
      setResult({ status: 'processing', message: 'Deleting pages...' });
      pollStatus(res.data.taskId);
    } catch { setResult({ status: 'error', message: 'Upload failed.' }); setIsUploading(false); }
  };

  const handlePdfReorder = async () => {
    if (!file) return;
    setIsUploading(true); setResult(null);
    const fd = new FormData();
    fd.append('file', file); fd.append('taskType', 'PDF_REORDER');
    fd.append('pageOrder', pageOrder.join(','));
    try {
      const res = await axios.post('http://localhost:8080/api/upload', fd);
      setResult({ status: 'processing', message: 'Reordering pages...' });
      pollStatus(res.data.taskId);
    } catch { setResult({ status: 'error', message: 'Upload failed.' }); setIsUploading(false); }
  };

  const handlePdfRotate = async () => {
    if (!file || Object.keys(pageRotations).length === 0) return;
    setIsUploading(true); setResult(null);
    const fd = new FormData();
    fd.append('file', file); fd.append('taskType', 'PDF_ROTATE');
    fd.append('pageRotations', JSON.stringify(pageRotations));
    try {
      const res = await axios.post('http://localhost:8080/api/upload', fd);
      setResult({ status: 'processing', message: 'Rotating pages...' });
      pollStatus(res.data.taskId);
    } catch { setResult({ status: 'error', message: 'Upload failed.' }); setIsUploading(false); }
  };

  const handlePdfSplit = async () => {
    if (!file) return;
    setIsUploading(true); setResult(null);
    const fd = new FormData();
    fd.append('file', file); fd.append('taskType', 'PDF_SPLIT');
    fd.append('splitFromPage', String(splitFrom));
    fd.append('splitToPage', String(splitTo));
    try {
      const res = await axios.post('http://localhost:8080/api/upload', fd);
      setResult({ status: 'processing', message: 'Extracting pages...' });
      pollStatus(res.data.taskId);
    } catch { setResult({ status: 'error', message: 'Upload failed.' }); setIsUploading(false); }
  };

  const handlePdfWatermark = async () => {
    if (!file || !watermarkText.trim()) return;
    setIsUploading(true); setResult(null);
    const fd = new FormData();
    fd.append('file', file); fd.append('taskType', 'PDF_WATERMARK');
    fd.append('watermarkText', watermarkText);
    fd.append('watermarkOpacity', String(watermarkOpacity));
    fd.append('watermarkPosition', watermarkPosition);
    try {
      const res = await axios.post('http://localhost:8080/api/upload', fd);
      setResult({ status: 'processing', message: 'Adding watermark...' });
      pollStatus(res.data.taskId);
    } catch { setResult({ status: 'error', message: 'Upload failed.' }); setIsUploading(false); }
  };

  const handlePdfRemoveWatermark = async () => {
    if (!file || !removeWatermarkText.trim()) return;
    setIsUploading(true); setResult(null);
    const fd = new FormData();
    fd.append('file', file); fd.append('taskType', 'PDF_REMOVE_WATERMARK');
    fd.append('watermarkText', removeWatermarkText);
    try {
      const res = await axios.post('http://localhost:8080/api/upload', fd);
      setResult({ status: 'processing', message: 'Removing watermark...' });
      pollStatus(res.data.taskId);
    } catch { setResult({ status: 'error', message: 'Upload failed.' }); setIsUploading(false); }
  };

  const handlePdfMerge = async () => {
    if (mergeFiles.length < 2) return;
    setIsUploading(true); setResult(null);
    const fd = new FormData();
    mergeFiles.forEach(f => fd.append('files', f));
    try {
      const res = await axios.post('http://localhost:8080/api/upload/merge', fd);
      setResult({ status: 'processing', message: 'Merging PDFs...' });
      pollStatus(res.data.taskId);
    } catch { setResult({ status: 'error', message: 'Merge failed.' }); setIsUploading(false); }
  };

  const togglePage = (n: number) => {
    setSelectedPages(prev => {
      const s = new Set(prev);
      s.has(n) ? s.delete(n) : s.add(n);
      return s;
    });
  };

  const cycleRotation = (pageNum: number) => {
    setPageRotations(prev => {
      const current = prev[pageNum] ?? 0;
      const next = (current + 90) % 360;
      if (next === 0) {
        const { [pageNum]: _, ...rest } = prev;
        return rest;
      }
      return { ...prev, [pageNum]: next };
    });
  };

  const displayCropBox = getCropDisplayBox();

  // ── Thumbnail grid helper ─────────────────────────────────────────────────
  const ThumbnailCard = ({
    pageNum, thumb, children, badge, highlight, dimmed
  }: {
    pageNum: number;
    thumb?: string;
    children?: React.ReactNode;
    badge?: React.ReactNode;
    highlight?: boolean;
    dimmed?: boolean;
  }) => (
    <div
      className={`relative rounded-xl border-2 transition-all overflow-hidden flex flex-col items-center shadow-sm
        ${highlight ? 'border-primary-500 shadow-primary-100 shadow-md' : 'border-slate-200'}
        ${dimmed ? 'opacity-40' : 'opacity-100'}
      `}
      style={{ width: 90, minHeight: 110 }}
    >
      {children ? children : (
        thumb
          ? <img src={thumb} alt={`Page ${pageNum}`} className="w-full object-contain bg-white" style={{ maxHeight: 100 }} />
          : (
            <div className="w-full flex-1 flex items-center justify-center bg-slate-100" style={{ height: 76 }}>
              <FileText size={28} className="text-slate-300" />
            </div>
          )
      )}
      <div className="w-full bg-slate-50 text-center text-[11px] font-bold text-slate-500 py-1 border-t border-slate-200">
        {pageNum}
      </div>
      {badge && (
        <div className="absolute top-1 right-1">{badge}</div>
      )}
    </div>
  );

  // ─────────────────────────────────────────────────────────────────────────
  return (
    <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-8">
      <h2 className="text-2xl font-bold text-slate-800 mb-2">File Editing</h2>
      <p className="text-slate-500 mb-8">Resize or crop images, or use the advanced PDF editor.</p>

      {!file && (
        <UploadDropzone
          onFileSelect={(f) => {
            setFile(f);
            if (f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf')) handlePdfUpload(f);
          }}
          isUploading={false}
          accept={{ 'image/*': ['.jpeg', '.jpg', '.png'], 'application/pdf': ['.pdf'] }}
        />
      )}

      {file && (
        <div className="flex flex-col gap-8 mt-4">

          {/* Mode Tabs — only for images */}
          {fileType === 'image' && !result && (
            <div className="flex gap-2 bg-slate-100 p-1 rounded-xl w-fit">
              {[
                { id: 'resize' as EditMode, label: 'Resize', icon: <Maximize2 size={15} /> },
                { id: 'crop' as EditMode, label: 'Crop', icon: <Crop size={15} /> },
              ].map(tab => (
                <button
                  key={tab.id}
                  onClick={() => setMode(tab.id)}
                  className={`flex items-center gap-2 px-5 py-2 rounded-lg font-bold text-sm transition-all ${
                    mode === tab.id ? 'bg-white text-primary-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'
                  }`}
                >
                  {tab.icon} {tab.label}
                </button>
              ))}
            </div>
          )}

          {/* ── RESIZE MODE ─────────────────────────────────────────────── */}
          {mode === 'resize' && fileType === 'image' && !result && (
            <div className="flex flex-col items-center gap-6">
              <div className="flex items-center gap-4 bg-slate-50 p-2 rounded-xl border border-slate-200">
                <button
                  onClick={() => setLockAspectRatio(!lockAspectRatio)}
                  className={`p-2 rounded-md flex items-center gap-2 transition-all ${
                    lockAspectRatio ? 'bg-primary-100 text-primary-700 shadow-inner' : 'bg-white text-slate-500 hover:bg-slate-100 shadow-sm'
                  }`}
                  title={lockAspectRatio ? 'Unlock Aspect Ratio' : 'Lock Aspect Ratio'}
                >
                  {lockAspectRatio ? <Lock size={16} /> : <Unlock size={16} />}
                  <span className="text-xs font-semibold uppercase tracking-wider">Aspect Lock</span>
                </button>
                <div className="w-px h-6 bg-slate-200" />
                <div className="text-xs font-medium text-slate-500 tabular-nums">{width} × {height}</div>
              </div>

              <div
                ref={containerResizeRef}
                className="relative bg-slate-100 rounded-xl border-2 border-dashed border-slate-300 shadow-inner flex items-center justify-center p-8 hover:border-primary-300 transition-colors"
                style={{ width: 'fit-content', maxWidth: '100%', minHeight: '200px' }}
              >
                <div
                  className="relative group ring-1 ring-white/20 shadow-2xl rounded-sm"
                  style={{
                    width: `${Math.min(parseInt(width) || 100, 700)}px`,
                    height: `${(parseInt(height) || 100) * (Math.min(parseInt(width) || 100, 700) / (parseInt(width) || 100))}px`,
                    transition: isResizing ? 'none' : 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                  }}
                >
                  {previewUrl && <img src={previewUrl} alt="Preview" className="w-full h-full object-cover rounded-sm pointer-events-none select-none" />}
                  <div className="absolute inset-0 bg-black/0 group-hover:bg-black/5 transition-colors pointer-events-none" />
                  <div
                    onMouseDown={handleResizeMouseDown}
                    className={`absolute -bottom-3 -right-3 w-8 h-8 bg-primary-600 rounded-full flex items-center justify-center cursor-nwse-resize shadow-lg z-10 transition-transform ring-4 ring-white ${isResizing ? 'scale-110' : 'hover:scale-110'}`}
                  >
                    <Maximize2 size={16} className="text-white rotate-90" />
                  </div>
                  {isResizing && (
                    <div className="absolute -top-10 left-1/2 -translate-x-1/2 bg-slate-800 text-white text-[10px] px-2 py-1 rounded shadow-lg whitespace-nowrap z-20">
                      {width} × {height}
                    </div>
                  )}
                </div>
              </div>
              <p className="text-xs text-slate-400 italic">Drag the blue corner to resize visually</p>
            </div>
          )}

          {/* ── CROP MODE ───────────────────────────────────────────────── */}
          {mode === 'crop' && fileType === 'image' && !result && (
            <div className="flex flex-col items-center gap-4">
              <div className="text-xs text-slate-400 italic">Click and drag on the image to define a crop region</div>
              <div
                className="relative inline-block cursor-crosshair select-none rounded-xl overflow-hidden shadow-lg border-2 border-dashed border-slate-300"
                onMouseDown={onCropMouseDown}
                onMouseMove={onCropMouseMove}
                onMouseUp={onCropMouseUp}
              >
                {previewUrl && (
                  <img
                    ref={cropImgRef}
                    src={previewUrl}
                    alt="Crop Preview"
                    draggable={false}
                    style={{ display: 'block', maxWidth: '700px', maxHeight: '500px', userSelect: 'none' }}
                  />
                )}
                {displayCropBox && displayCropBox.width > 2 && displayCropBox.height > 2 && (
                  <>
                    <div className="absolute inset-0 bg-black/40 pointer-events-none" />
                    <div
                      className="absolute border-2 border-white shadow-lg pointer-events-none"
                      style={{
                        left: `${displayCropBox.left}px`,
                        top: `${displayCropBox.top}px`,
                        width: `${displayCropBox.width}px`,
                        height: `${displayCropBox.height}px`,
                        boxShadow: '0 0 0 9999px rgba(0,0,0,0.4)',
                        background: 'transparent',
                      }}
                    />
                    <div
                      className="absolute bg-primary-600 text-white text-[10px] font-bold px-2 py-0.5 rounded pointer-events-none"
                      style={{ left: `${displayCropBox.left}px`, top: `${Math.max(0, displayCropBox.top - 24)}px` }}
                    >
                      {cropBox.w} × {cropBox.h}
                    </div>
                  </>
                )}
              </div>
              {cropBox.w < 2 && (
                <p className="text-amber-500 text-xs font-medium">Draw a region first before applying</p>
              )}
            </div>
          )}

          {/* ── PDF EDITOR ───────────────────────────────────────────────── */}
          {mode === 'pdf' && fileType === 'pdf' && !result && (
            <div className="flex flex-col gap-6">

              {/* PDF info header */}
              <div className="flex items-center gap-3 bg-red-50 border border-red-100 rounded-xl px-4 py-3">
                <div className="p-2 bg-red-500 text-white rounded-lg"><FileText size={18} /></div>
                <div>
                  <p className="font-bold text-slate-800 text-sm">{file.name}</p>
                  <p className="text-xs text-slate-500">{(file.size / 1024 / 1024).toFixed(2)} MB · {pdfPageCount} pages</p>
                </div>
              </div>

              {/* Sub-mode tabs */}
              <div className="flex gap-1 flex-wrap bg-slate-100 p-1 rounded-xl w-fit">
                {PDF_SUB_TABS.map(tab => (
                  <button
                    key={tab.id}
                    onClick={() => setPdfSubMode(tab.id)}
                    className={`flex items-center gap-1.5 px-3 py-2 rounded-lg font-semibold text-xs transition-all ${
                      pdfSubMode === tab.id
                        ? 'bg-white text-primary-700 shadow-sm'
                        : 'text-slate-500 hover:text-slate-700'
                    }`}
                  >
                    {tab.icon} {tab.label}
                  </button>
                ))}
              </div>

              {/* Loading thumbnails */}
              {thumbnailsLoading && (
                <div className="flex items-center gap-2 text-slate-400 text-sm py-4">
                  <div className="w-4 h-4 border-2 border-primary-400 border-t-transparent rounded-full animate-spin" />
                  Rendering page thumbnails…
                </div>
              )}

              {/* ── DELETE ── */}
              {pdfSubMode === 'delete' && pdfPageCount > 0 && (
                <div className="flex flex-col gap-3">
                  <p className="text-xs font-bold text-slate-500 uppercase tracking-widest">
                    Select pages to <span className="text-red-500">delete</span>
                  </p>
                  <div className="flex flex-wrap gap-3">
                    {Array.from({ length: pdfPageCount }, (_, i) => i + 1).map(n => (
                      <button
                        key={n}
                        onClick={() => togglePage(n)}
                        className="relative group focus:outline-none"
                        title={selectedPages.has(n) ? `Unmark page ${n}` : `Mark page ${n} for deletion`}
                      >
                        <ThumbnailCard
                          pageNum={n}
                          thumb={thumbnails[n - 1]}
                          highlight={selectedPages.has(n)}
                          badge={
                            selectedPages.has(n)
                              ? <span className="bg-red-500 text-white rounded-full p-0.5"><Trash2 size={10} /></span>
                              : null
                          }
                        />
                      </button>
                    ))}
                  </div>
                  {selectedPages.size > 0 && (
                    <p className="text-xs text-red-500 font-medium">
                      {selectedPages.size} page{selectedPages.size > 1 ? 's' : ''} marked for deletion
                      {selectedPages.size === pdfPageCount && ' — cannot delete all pages!'}
                    </p>
                  )}
                </div>
              )}

              {/* ── REORDER ── */}
              {pdfSubMode === 'reorder' && pageOrder.length > 0 && (
                <div className="flex flex-col gap-3">
                  <p className="text-xs font-bold text-slate-500 uppercase tracking-widest">Drag pages to reorder</p>
                  <div className="flex flex-wrap gap-3">
                    {pageOrder.map((pageNum, idx) => (
                      <div
                        key={`${pageNum}-${idx}`}
                        draggable
                        onDragStart={() => onDragStart(idx)}
                        onDragOver={(e) => onDragOver(e, idx)}
                        onDrop={() => onDrop(idx)}
                        onDragEnd={() => { setDragIdx(null); setDragOverIdx(null); }}
                        className={`cursor-grab active:cursor-grabbing transition-all ${
                          dragOverIdx === idx ? 'scale-105 ring-2 ring-primary-400 rounded-xl' : ''
                        } ${dragIdx === idx ? 'opacity-50' : ''}`}
                      >
                        <ThumbnailCard
                          pageNum={pageNum}
                          thumb={thumbnails[pageNum - 1]}
                          badge={
                            <span className="bg-slate-700 text-white text-[9px] font-bold px-1.5 py-0.5 rounded-full">
                              #{idx + 1}
                            </span>
                          }
                        />
                      </div>
                    ))}
                  </div>
                  <p className="text-xs text-slate-400 italic">Badge shows new position · Drag to rearrange</p>
                </div>
              )}

              {/* ── ROTATE ── */}
              {pdfSubMode === 'rotate' && pdfPageCount > 0 && (
                <div className="flex flex-col gap-3">
                  <p className="text-xs font-bold text-slate-500 uppercase tracking-widest">Click a page to rotate 90° · Click again to continue</p>
                  <div className="flex flex-wrap gap-3">
                    {Array.from({ length: pdfPageCount }, (_, i) => i + 1).map(n => {
                      const rot = pageRotations[n] ?? 0;
                      return (
                        <button key={n} onClick={() => cycleRotation(n)} className="focus:outline-none group" title={`Page ${n}: rotate`}>
                          <ThumbnailCard
                            pageNum={n}
                            highlight={rot !== 0}
                            badge={
                              rot !== 0
                                ? <span className="bg-indigo-500 text-white text-[9px] font-bold px-1.5 py-0.5 rounded-full">{rot}°</span>
                                : null
                            }
                          >
                            {thumbnails[n - 1]
                              ? <img src={thumbnails[n - 1]} alt={`Page ${n}`} className="w-full object-contain bg-white pointer-events-none" style={{ maxHeight: 100, transform: `rotate(${rot}deg)`, transition: 'transform 0.3s' }} />
                              : <div className="w-full flex-1 flex items-center justify-center bg-slate-100 pointer-events-none" style={{ height: 76 }}>
                                  <RotateCw size={28} className="text-slate-300" style={{ transform: `rotate(${rot}deg)`, transition: 'transform 0.3s' }} />
                                </div>
                            }
                          </ThumbnailCard>
                        </button>
                      );
                    })}
                  </div>
                  {Object.keys(pageRotations).length > 0 && (
                    <p className="text-xs text-indigo-500 font-medium">
                      {Object.keys(pageRotations).length} page{Object.keys(pageRotations).length > 1 ? 's' : ''} will be rotated
                    </p>
                  )}
                </div>
              )}

              {/* ── SPLIT ── */}
              {pdfSubMode === 'split' && pdfPageCount > 0 && (
                <div className="flex flex-col gap-5">
                  <p className="text-xs font-bold text-slate-500 uppercase tracking-widest">Extract page range</p>
                  <div className="flex flex-col gap-4">
                    <div className="flex items-center gap-4 flex-wrap">
                      <div className="flex flex-col gap-1">
                        <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">From page</label>
                        <div className="flex items-center gap-2">
                          <button onClick={() => setSplitFrom(Math.max(1, splitFrom - 1))} className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 flex items-center justify-center transition-colors"><ChevronLeft size={14} /></button>
                          <span className="w-10 text-center font-bold text-slate-800">{splitFrom}</span>
                          <button onClick={() => setSplitFrom(Math.min(splitTo, splitFrom + 1))} className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 flex items-center justify-center transition-colors"><ChevronRight size={14} /></button>
                        </div>
                      </div>
                      <div className="w-8 h-px bg-slate-300 mt-5" />
                      <div className="flex flex-col gap-1">
                        <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">To page</label>
                        <div className="flex items-center gap-2">
                          <button onClick={() => setSplitTo(Math.max(splitFrom, splitTo - 1))} className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 flex items-center justify-center transition-colors"><ChevronLeft size={14} /></button>
                          <span className="w-10 text-center font-bold text-slate-800">{splitTo}</span>
                          <button onClick={() => setSplitTo(Math.min(pdfPageCount, splitTo + 1))} className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 flex items-center justify-center transition-colors"><ChevronRight size={14} /></button>
                        </div>
                      </div>
                    </div>
                    {/* Visual page range preview */}
                    <div className="flex flex-wrap gap-2">
                      {Array.from({ length: pdfPageCount }, (_, i) => i + 1).map(n => (
                        <ThumbnailCard
                          key={n}
                          pageNum={n}
                          thumb={thumbnails[n - 1]}
                          highlight={n >= splitFrom && n <= splitTo}
                          dimmed={n < splitFrom || n > splitTo}
                        />
                      ))}
                    </div>
                    <p className="text-xs text-emerald-600 font-medium">
                      Extracting {splitTo - splitFrom + 1} page{splitTo - splitFrom + 1 !== 1 ? 's' : ''} (pages {splitFrom}–{splitTo})
                    </p>
                  </div>
                </div>
              )}

              {/* ── WATERMARK ── */}
              {pdfSubMode === 'watermark' && (
                <div className="flex flex-col gap-5">
                  <p className="text-xs font-bold text-slate-500 uppercase tracking-widest">Text watermark settings</p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="flex flex-col gap-2">
                      <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Watermark Text</label>
                      <input
                        type="text"
                        value={watermarkText}
                        onChange={e => setWatermarkText(e.target.value)}
                        className="w-full bg-white border border-slate-200 text-slate-900 text-sm font-semibold rounded-xl p-3 focus:ring-2 focus:ring-primary-100 focus:border-primary-300 outline-none"
                        placeholder="e.g. CONFIDENTIAL"
                      />
                    </div>
                    <div className="flex flex-col gap-2">
                      <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                        Opacity — {Math.round(watermarkOpacity * 100)}%
                      </label>
                      <input
                        type="range"
                        min={0.05} max={1} step={0.05}
                        value={watermarkOpacity}
                        onChange={e => setWatermarkOpacity(Number(e.target.value))}
                        className="w-full accent-primary-600 mt-2"
                      />
                    </div>
                  </div>
                  <div className="flex flex-col gap-2">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Position</label>
                    <div className="flex flex-wrap gap-2">
                      {[
                        { id: 'diagonal',     label: 'Diagonal (default)' },
                        { id: 'center',       label: 'Center' },
                        { id: 'top-left',     label: 'Top Left' },
                        { id: 'top-right',    label: 'Top Right' },
                        { id: 'bottom-left',  label: 'Bottom Left' },
                        { id: 'bottom-right', label: 'Bottom Right' },
                      ].map(pos => (
                        <button
                          key={pos.id}
                          onClick={() => setWatermarkPosition(pos.id)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
                            watermarkPosition === pos.id
                              ? 'bg-primary-600 text-white border-primary-600'
                              : 'bg-white text-slate-600 border-slate-200 hover:border-primary-300'
                          }`}
                        >
                          {pos.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  {/* Preview badge */}
                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-6 flex items-center justify-center relative overflow-hidden" style={{ minHeight: 100 }}>
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                      <span
                        className="font-black text-slate-400 select-none text-2xl"
                        style={{
                          opacity: watermarkOpacity,
                          transform: watermarkPosition === 'diagonal' ? 'rotate(-30deg)' : 'none',
                        }}
                      >
                        {watermarkText || 'WATERMARK'}
                      </span>
                    </div>
                    <span className="text-xs text-slate-300 italic z-10">Preview (approximate)</span>
                  </div>
                </div>
              )}

              {/* ── REMOVE WATERMARK ── */}
              {pdfSubMode === 'remove-watermark' && (
                <div className="flex flex-col gap-5">
                  <p className="text-xs font-bold text-slate-500 uppercase tracking-widest">Remove text watermark</p>
                  <div className="flex flex-col gap-2">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Watermark Text to Remove</label>
                    <input
                      type="text"
                      value={removeWatermarkText}
                      onChange={e => setRemoveWatermarkText(e.target.value)}
                      className="w-full bg-white border border-slate-200 text-slate-900 text-sm font-semibold rounded-xl p-3 focus:ring-2 focus:ring-primary-100 focus:border-primary-300 outline-none"
                      placeholder="Exact text to remove (e.g. CONFIDENTIAL)"
                    />
                    <p className="text-xs text-slate-400 italic">This will remove any text matching the string from the PDF.</p>
                  </div>
                </div>
              )}

              {/* ── MERGE ── */}
              {pdfSubMode === 'merge' && (
                <div className="flex flex-col gap-4">
                  <p className="text-xs font-bold text-slate-500 uppercase tracking-widest">Add PDFs to merge (in order)</p>
                  <div className="flex flex-col gap-2">
                    {mergeFiles.map((f, i) => (
                      <div key={i} className="flex items-center gap-3 bg-slate-50 border border-slate-200 rounded-lg px-4 py-3">
                        <div className="p-1.5 bg-red-100 text-red-500 rounded-lg"><FileText size={14} /></div>
                        <span className="text-sm font-medium text-slate-700 flex-1 truncate">{f.name}</span>
                        <span className="text-xs text-slate-400">{(f.size / 1024 / 1024).toFixed(2)} MB</span>
                        <button
                          onClick={() => setMergeFiles(prev => prev.filter((_, j) => j !== i))}
                          className="text-slate-300 hover:text-red-500 transition-colors"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    ))}
                  </div>
                  <label className="flex items-center gap-2 px-4 py-3 rounded-xl border-2 border-dashed border-slate-300 hover:border-primary-400 text-sm text-slate-500 hover:text-primary-600 transition-all cursor-pointer w-fit">
                    <Plus size={16} />
                    Add PDF file
                    <input
                      type="file"
                      accept="application/pdf,.pdf"
                      multiple
                      className="hidden"
                      onChange={e => {
                        const files = Array.from(e.target.files ?? []);
                        setMergeFiles(prev => [...prev, ...files]);
                        e.target.value = '';
                      }}
                    />
                  </label>
                  {mergeFiles.length < 2 && (
                    <p className="text-xs text-amber-500 font-medium">Add at least 2 PDF files to merge</p>
                  )}
                </div>
              )}
            </div>
          )}

          {/* ── Controls Card ─────────────────────────────────────────────── */}
          {!result && (
            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-8 flex flex-col gap-6 shadow-sm">
              <div className="flex items-center justify-between border-b border-slate-200 pb-4">
                <div>
                  <h3 className="font-bold text-slate-800 text-lg">{file.name}</h3>
                  <p className="text-sm text-slate-500">{(file.size / 1024 / 1024).toFixed(2)} MB</p>
                </div>
              </div>

              {/* Resize controls */}
              {mode === 'resize' && fileType === 'image' && (
                <div className="flex flex-col md:flex-row gap-6 items-end">
                  <div className="flex-1 group">
                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2 group-focus-within:text-primary-600 transition-colors">Width (px)</label>
                    <div className="relative">
                      <input type="number"
                        className="w-full bg-white border border-slate-200 text-slate-900 text-sm font-semibold rounded-xl p-3 focus:ring-2 focus:ring-primary-100 focus:border-primary-300 outline-none transition-all"
                        value={width}
                        onChange={e => { const v = e.target.value; setWidth(v); if (lockAspectRatio) setHeight(Math.round(parseInt(v) / aspectRatio).toString()); }}
                        disabled={isUploading}
                      />
                      <div className="absolute right-3 top-3 text-slate-300 pointer-events-none text-xs">px</div>
                    </div>
                  </div>
                  <div className="flex-1 group">
                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2 group-focus-within:text-primary-600 transition-colors">Height (px)</label>
                    <div className="relative">
                      <input type="number"
                        className="w-full bg-white border border-slate-200 text-slate-900 text-sm font-semibold rounded-xl p-3 focus:ring-2 focus:ring-primary-100 focus:border-primary-300 outline-none transition-all"
                        value={height}
                        onChange={e => { const v = e.target.value; setHeight(v); if (lockAspectRatio) setWidth(Math.round(parseInt(v) * aspectRatio).toString()); }}
                        disabled={isUploading}
                      />
                      <div className="absolute right-3 top-3 text-slate-300 pointer-events-none text-xs">px</div>
                    </div>
                  </div>
                  <button
                    onClick={handleResize}
                    disabled={isUploading}
                    className={`w-full md:w-auto px-10 py-3.5 rounded-xl text-white font-bold tracking-tight transition-all active:scale-95 shadow-md ${
                      isUploading ? 'bg-slate-400 cursor-not-allowed' : 'bg-primary-600 hover:bg-primary-700 hover:shadow-lg hover:shadow-primary-100'
                    }`}
                  >
                    {isUploading ? 'Processing…' : 'Apply Resize'}
                  </button>
                </div>
              )}

              {/* Crop controls */}
              {mode === 'crop' && fileType === 'image' && (
                <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center">
                  <div className="flex-1 grid grid-cols-2 gap-3 text-sm text-slate-600">
                    {[['X', cropBox.x], ['Y', cropBox.y], ['Width', cropBox.w], ['Height', cropBox.h]].map(([label, val]) => (
                      <div key={label as string} className="bg-white border border-slate-200 rounded-lg px-3 py-2">
                        <span className="text-slate-400 text-xs uppercase tracking-wider">{label}</span>
                        <span className="ml-2 font-bold tabular-nums">{val}px</span>
                      </div>
                    ))}
                  </div>
                  <button
                    onClick={handleCrop}
                    disabled={isUploading || cropBox.w < 2 || cropBox.h < 2}
                    className={`w-full sm:w-auto px-10 py-3.5 rounded-xl text-white font-bold tracking-tight transition-all active:scale-95 shadow-md flex items-center gap-2 ${
                      isUploading || cropBox.w < 2 || cropBox.h < 2 ? 'bg-slate-400 cursor-not-allowed' : 'bg-primary-600 hover:bg-primary-700 hover:shadow-lg hover:shadow-primary-100'
                    }`}
                  >
                    <Crop size={16} /> Apply Crop
                  </button>
                </div>
              )}

              {/* PDF action buttons */}
              {mode === 'pdf' && fileType === 'pdf' && (
                <>
                  {pdfSubMode === 'delete' && (
                    <button
                      onClick={handlePdfDelete}
                      disabled={isUploading || selectedPages.size === 0 || selectedPages.size === pdfPageCount}
                      className={`w-full px-10 py-3.5 rounded-xl text-white font-bold tracking-tight transition-all active:scale-95 shadow-md flex items-center justify-center gap-2 ${
                        isUploading || selectedPages.size === 0 || selectedPages.size === pdfPageCount
                          ? 'bg-slate-400 cursor-not-allowed'
                          : 'bg-red-500 hover:bg-red-600 hover:shadow-lg'
                      }`}
                    >
                      <Trash2 size={16} />
                      {isUploading ? 'Processing…' : `Delete ${selectedPages.size} Page${selectedPages.size !== 1 ? 's' : ''} & Save`}
                    </button>
                  )}

                  {pdfSubMode === 'reorder' && (
                    <button
                      onClick={handlePdfReorder}
                      disabled={isUploading || pageOrder.length === 0}
                      className={`w-full px-10 py-3.5 rounded-xl text-white font-bold tracking-tight transition-all active:scale-95 shadow-md flex items-center justify-center gap-2 ${
                        isUploading || pageOrder.length === 0 ? 'bg-slate-400 cursor-not-allowed' : 'bg-primary-600 hover:bg-primary-700 hover:shadow-lg'
                      }`}
                    >
                      <ArrowLeftRight size={16} />
                      {isUploading ? 'Processing…' : 'Save Reordered PDF'}
                    </button>
                  )}

                  {pdfSubMode === 'rotate' && (
                    <button
                      onClick={handlePdfRotate}
                      disabled={isUploading || Object.keys(pageRotations).length === 0}
                      className={`w-full px-10 py-3.5 rounded-xl text-white font-bold tracking-tight transition-all active:scale-95 shadow-md flex items-center justify-center gap-2 ${
                        isUploading || Object.keys(pageRotations).length === 0 ? 'bg-slate-400 cursor-not-allowed' : 'bg-indigo-600 hover:bg-indigo-700 hover:shadow-lg'
                      }`}
                    >
                      <RotateCw size={16} />
                      {isUploading ? 'Processing…' : `Rotate ${Object.keys(pageRotations).length} Page${Object.keys(pageRotations).length !== 1 ? 's' : ''} & Save`}
                    </button>
                  )}

                  {pdfSubMode === 'split' && (
                    <button
                      onClick={handlePdfSplit}
                      disabled={isUploading || pdfPageCount === 0}
                      className={`w-full px-10 py-3.5 rounded-xl text-white font-bold tracking-tight transition-all active:scale-95 shadow-md flex items-center justify-center gap-2 ${
                        isUploading || pdfPageCount === 0 ? 'bg-slate-400 cursor-not-allowed' : 'bg-emerald-600 hover:bg-emerald-700 hover:shadow-lg'
                      }`}
                    >
                      <Scissors size={16} />
                      {isUploading ? 'Processing…' : `Extract Pages ${splitFrom}–${splitTo}`}
                    </button>
                  )}

                  {pdfSubMode === 'watermark' && (
                    <button
                      onClick={handlePdfWatermark}
                      disabled={isUploading || !watermarkText.trim()}
                      className={`w-full px-10 py-3.5 rounded-xl text-white font-bold tracking-tight transition-all active:scale-95 shadow-md flex items-center justify-center gap-2 ${
                        isUploading || !watermarkText.trim() ? 'bg-slate-400 cursor-not-allowed' : 'bg-violet-600 hover:bg-violet-700 hover:shadow-lg'
                      }`}
                    >
                      <Droplets size={16} />
                      {isUploading ? 'Processing…' : 'Add Watermark & Save'}
                    </button>
                  )}

                  {pdfSubMode === 'remove-watermark' && (
                    <button
                      onClick={handlePdfRemoveWatermark}
                      disabled={isUploading || !removeWatermarkText.trim()}
                      className={`w-full px-10 py-3.5 rounded-xl text-white font-bold tracking-tight transition-all active:scale-95 shadow-md flex items-center justify-center gap-2 ${
                        isUploading || !removeWatermarkText.trim() ? 'bg-slate-400 cursor-not-allowed' : 'bg-pink-600 hover:bg-pink-700 hover:shadow-lg'
                      }`}
                    >
                      <Eraser size={16} />
                      {isUploading ? 'Processing…' : 'Remove Watermark & Save'}
                    </button>
                  )}

                  {pdfSubMode === 'merge' && (
                    <button
                      onClick={handlePdfMerge}
                      disabled={isUploading || mergeFiles.length < 2}
                      className={`w-full px-10 py-3.5 rounded-xl text-white font-bold tracking-tight transition-all active:scale-95 shadow-md flex items-center justify-center gap-2 ${
                        isUploading || mergeFiles.length < 2 ? 'bg-slate-400 cursor-not-allowed' : 'bg-amber-500 hover:bg-amber-600 hover:shadow-lg'
                      }`}
                    >
                      <GitMerge size={16} />
                      {isUploading ? 'Processing…' : `Merge ${mergeFiles.length} PDFs`}
                    </button>
                  )}
                </>
              )}
            </div>
          )}

          {/* ── Processing indicator ─────────────────────────────────────── */}
          {result?.status === 'processing' && (
            <div className="flex items-center gap-3 text-primary-600 bg-primary-50 border border-primary-100 px-6 py-4 rounded-xl font-bold">
              <div className="w-5 h-5 border-2 border-primary-600 border-t-transparent rounded-full animate-spin" />
              {result.message}
            </div>
          )}

          {/* ── Error ──────────────────────────────────────────────────────── */}
          {result?.status === 'error' && (
            <div className="bg-red-50 border border-red-200 rounded-xl px-6 py-4 text-red-700 font-semibold text-sm">
              {result.message}
            </div>
          )}

          {/* ── Success ──────────────────────────────────────────────────── */}
          {result?.status === 'success' && (
            <div className="bg-green-50 border border-green-200 rounded-2xl p-8">
              <div className="flex items-center gap-3 text-green-800 font-bold mb-6">
                <div className="p-2 bg-green-500 text-white rounded-full"><CheckCircle size={20} /></div>
                <span>{result.message}</span>
              </div>
              <a
                href={`http://localhost:8080/api/upload/${result.taskId}/download`}
                className="flex items-center justify-center w-full sm:w-auto bg-primary-600 hover:bg-primary-700 text-white font-bold py-4 px-8 rounded-xl transition-all shadow-lg hover:shadow-primary-100 active:scale-95"
              >
                <Download size={20} className="mr-3" />
                Download Result
              </a>
            </div>
          )}

          {/* ── Reset ────────────────────────────────────────────────────── */}
          <div className="flex justify-center pt-2">
            <button
              onClick={() => { setFile(null); setResult(null); setMergeFiles([]); }}
              className="flex items-center gap-2 text-slate-400 hover:text-primary-600 font-bold transition-all text-xs uppercase tracking-widest group"
            >
              <RotateCcw size={14} className="group-hover:rotate-[-45deg] transition-transform" />
              Start fresh with another file
            </button>
          </div>

        </div>
      )}
    </div>
  );
}
