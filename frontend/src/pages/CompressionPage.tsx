import { useState, useEffect } from 'react';
import axios from 'axios';
import { UploadDropzone } from '../components/UploadDropzone';
import { Download, CheckCircle, RotateCcw, Gauge, Zap, ShieldCheck } from 'lucide-react';

export function CompressionPage() {
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [compressionMode, setCompressionMode] = useState('balanced'); // small, balanced, high
  const [isUploading, setIsUploading] = useState(false);
  const [result, setResult] = useState<{status: string, message: string, taskId?: string} | null>(null);

  useEffect(() => {
    if (file) {
      const url = URL.createObjectURL(file);
      setPreviewUrl(url);
      return () => URL.revokeObjectURL(url);
    }
  }, [file]);

  const pollStatus = async (taskId: string) => {
    const interval = setInterval(async () => {
      try {
        const response = await axios.get(`http://localhost:8080/api/upload/${taskId}/status`);
        const { status } = response.data;
        
        if (status === 'COMPLETED') {
          setResult({ status: 'success', message: 'File compressed successfully!', taskId });
          setIsUploading(false);
          clearInterval(interval);
        } else if (status === 'FAILED') {
          setResult({ status: 'error', message: 'Compression failed. Please try again.' });
          setIsUploading(false);
          clearInterval(interval);
        }
      } catch (error) {
        setResult({ status: 'error', message: 'Failed to track compression status.' });
        setIsUploading(false);
        clearInterval(interval);
      }
    }, 2000);
  };

  const handleCompression = async () => {
    if (!file) return;
    setIsUploading(true);
    setResult(null);

    const formData = new FormData();
    formData.append('file', file);
    formData.append('taskType', 'COMPRESSION');
    // Map modes to quality float values
    const quality = compressionMode === 'small' ? '0.2' : compressionMode === 'high' ? '0.8' : '0.5';
    formData.append('quality', quality);

    try {
      const response = await axios.post('http://localhost:8080/api/upload', formData);
      const taskId = response.data.taskId;
      setResult({ status: 'processing', message: 'File uploaded. Compressing...' });
      pollStatus(taskId);
    } catch (error) {
      setResult({ status: 'error', message: 'Failed to upload file. Please try again.' });
      setIsUploading(false);
    }
  };

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-8">
      <h2 className="text-2xl font-bold text-slate-800 mb-6">File Compression</h2>
      <p className="text-slate-500 mb-8">Reduce file size while maintaining visibility. Choose your preferred compression level below.</p>
      
      {!file && (
        <UploadDropzone 
          onFileSelect={setFile} 
          isUploading={false}
          accept={{
            'image/*': ['.jpeg', '.jpg', '.png'],
            'application/pdf': ['.pdf']
          }} 
        />
      )}

      {file && (
        <div className="mt-4 flex flex-col gap-8">
          {/* Visual Preview */}
          {!result && (
            <div className="flex flex-col items-center">
               <div className="relative bg-slate-100 rounded-2xl border-2 border-dashed border-slate-300 overflow-hidden shadow-inner flex items-center justify-center p-6 min-h-[240px] w-full max-w-xl group">
                 {previewUrl ? (
                   <img src={previewUrl} alt="Preview" className="max-h-48 rounded-lg shadow-lg group-hover:scale-[1.02] transition-transform duration-500" />
                 ) : (
                   <div className="flex flex-col items-center text-slate-400">
                     <Gauge size={48} className="mb-2 opacity-20" />
                     <span className="text-sm font-medium">No visual preview available for this file type</span>
                   </div>
                 )}
                 <div className="absolute top-4 right-4 bg-white/90 backdrop-blur px-3 py-1.5 rounded-full shadow-sm border border-slate-200 text-[10px] font-bold uppercase tracking-wider text-slate-600">
                   Target: {compressionMode}
                 </div>
               </div>
            </div>
          )}

          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-8 flex flex-col gap-6 shadow-sm">
            <div className="flex items-center justify-between border-b border-slate-200 pb-4">
              <div>
                <h3 className="font-bold text-slate-800 text-lg">{file.name}</h3>
                <p className="text-sm text-slate-500">Original Size: {(file.size / 1024 / 1024).toFixed(2)} MB</p>
              </div>
              
              {result?.status === 'processing' && (
                <div className="flex items-center text-primary-600 font-bold bg-primary-50 px-4 py-2 rounded-full border border-primary-100">
                  <div className="w-4 h-4 border-2 border-primary-600 border-t-transparent rounded-full animate-spin mr-3"></div>
                  Compressing...
                </div>
              )}
            </div>

            {!result && (
              <div className="space-y-6">
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-4">Compression Level</label>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {[
                      { id: 'high', label: 'Maximum Quality', desc: 'Minimal compression', icon: <ShieldCheck size={18}/> },
                      { id: 'balanced', label: 'Balanced', desc: 'Optimal size/quality', icon: <Gauge size={18}/> },
                      { id: 'small', label: 'Smallest Size', desc: 'Aggressive compression', icon: <Zap size={18}/> }
                    ].map((mode) => (
                      <button
                        key={mode.id}
                        onClick={() => setCompressionMode(mode.id)}
                        className={`p-4 rounded-xl border-2 transition-all text-left flex items-start gap-3 ${
                          compressionMode === mode.id 
                            ? 'border-primary-600 bg-primary-50 ring-4 ring-primary-50' 
                            : 'border-white bg-white hover:border-slate-200'
                        }`}
                      >
                        <div className={`p-2 rounded-lg ${compressionMode === mode.id ? 'bg-primary-600 text-white' : 'bg-slate-100 text-slate-500'}`}>
                          {mode.icon}
                        </div>
                        <div>
                          <p className={`font-bold text-sm ${compressionMode === mode.id ? 'text-primary-900' : 'text-slate-700'}`}>{mode.label}</p>
                          <p className="text-[10px] text-slate-500 mt-0.5">{mode.desc}</p>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                <button 
                  onClick={handleCompression}
                  disabled={isUploading}
                  className={`w-full bg-primary-600 hover:bg-primary-700 text-white font-bold py-4 px-8 rounded-xl transition-all shadow-lg hover:shadow-primary-100 active:scale-95 flex items-center justify-center gap-2 ${
                    isUploading ? 'opacity-50 cursor-not-allowed' : ''
                  }`}
                >
                  <Gauge size={20} />
                  Start Compression
                </button>
              </div>
            )}
            
            {result?.status === 'success' && (
              <div className="bg-green-50 border border-green-200 rounded-xl p-6">
                 <div className="flex items-center gap-3 text-green-800 font-bold mb-6">
                    <div className="p-2 bg-green-500 text-white rounded-full">
                      <CheckCircle size={20} />
                    </div>
                    <span>{result.message}</span>
                 </div>
                <a 
                  href={`http://localhost:8080/api/upload/${result.taskId}/download`}
                  className="flex items-center justify-center w-full sm:w-auto bg-primary-600 hover:bg-primary-700 text-white font-bold py-4 px-8 rounded-xl transition-all shadow-lg hover:shadow-primary-100 active:scale-95">
                  <Download size={20} className="mr-3" />
                  Download Compressed Result
                </a>
              </div>
            )}

            <div className="flex justify-center pt-4">
               <button 
                 onClick={() => { setFile(null); setResult(null); }}
                 className="flex items-center gap-2 text-slate-400 hover:text-primary-600 font-bold transition-all text-xs uppercase tracking-widest group"
               >
                 <RotateCcw size={14} className="group-hover:rotate-[-45deg] transition-transform" />
                 Try another file
               </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
