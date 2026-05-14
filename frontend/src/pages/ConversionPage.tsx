import { useState, useEffect } from 'react';
import axios from 'axios';
import { UploadDropzone } from '../components/UploadDropzone';
import { Download, CheckCircle, FileText, Image as ImageIcon, FileCode, RotateCcw, Share2 } from 'lucide-react';

export function ConversionPage() {
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [targetFormat, setTargetFormat] = useState('pdf');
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
          setResult({ status: 'success', message: 'File converted successfully!', taskId });
          setIsUploading(false);
          clearInterval(interval);
        } else if (status === 'FAILED') {
          setResult({ status: 'error', message: 'Conversion failed. Please check the file format.' });
          setIsUploading(false);
          clearInterval(interval);
        }
      } catch (error) {
        setResult({ status: 'error', message: 'Failed to track conversion status.' });
        setIsUploading(false);
        clearInterval(interval);
      }
    }, 2000);
  };

  const handleConvert = async () => {
    if (!file) return;
    setIsUploading(true);
    setResult(null);

    const formData = new FormData();
    formData.append('file', file);
    formData.append('taskType', 'CONVERSION');
    formData.append('targetFormat', targetFormat);

    try {
      const response = await axios.post('http://localhost:8080/api/upload', formData);
      const taskId = response.data.taskId;
      setResult({ status: 'processing', message: 'File uploaded. Processing...' });
      pollStatus(taskId);
    } catch (error) {
      setResult({ status: 'error', message: 'Failed to upload file. Please try again.' });
      setIsUploading(false);
    }
  };

  const formats = [
    { id: 'pdf', label: 'PDF Document', icon: <FileText size={20} />, color: 'text-red-600', bg: 'bg-red-50' },
    { id: 'docx', label: 'Word (DOCX)', icon: <FileCode size={20} />, color: 'text-blue-600', bg: 'bg-blue-50' },
    { id: 'png', label: 'Image (PNG)', icon: <ImageIcon size={20} />, color: 'text-emerald-600', bg: 'bg-emerald-50' },
    { id: 'jpg', label: 'Image (JPG)', icon: <ImageIcon size={20} />, color: 'text-amber-600', bg: 'bg-amber-50' },
  ];

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-8">
      <h2 className="text-2xl font-bold text-slate-800 mb-6">File Conversion</h2>
      <p className="text-slate-500 mb-8">Seamlessly transform your files between formats. Select your source and target above.</p>
      
      {!file && (
        <UploadDropzone 
          onFileSelect={setFile} 
          isUploading={false}
        />
      )}

      {file && (
        <div className="mt-4 flex flex-col gap-8">
             {/* Preview Container */}
             {!result && (
              <div className="flex flex-col items-center">
                <div className="relative bg-slate-100 rounded-2xl border-2 border-dashed border-slate-300 overflow-hidden shadow-inner flex items-center justify-center p-6 min-h-[200px] w-full max-w-xl group">
                  {previewUrl ? (
                    <img src={previewUrl} alt="Preview" className="max-h-40 rounded shadow-md group-hover:scale-[1.03] transition-transform duration-700" />
                  ) : (
                    <div className="flex flex-col items-center text-slate-400">
                      <Share2 size={48} className="mb-2 opacity-20" />
                      <span className="text-sm font-medium">Conversion preview ready</span>
                    </div>
                  )}
                  <div className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-white/90 backdrop-blur px-4 py-1 rounded-full shadow-sm border border-slate-200 text-[10px] font-bold uppercase tracking-widest text-slate-500">
                    Converting to {targetFormat.toUpperCase()}
                  </div>
                </div>
              </div>
            )}

          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-8 flex flex-col gap-6 shadow-sm">
            <div className="flex items-center justify-between border-b border-slate-200 pb-4">
              <div>
                <h3 className="font-bold text-slate-800 text-lg">{file.name}</h3>
                <p className="text-sm text-slate-500">Source size: {(file.size / 1024 / 1024).toFixed(2)} MB</p>
              </div>
              
              {result?.status === 'processing' && (
                <div className="flex items-center text-primary-600 font-bold bg-primary-50 px-4 py-2 rounded-full border border-primary-100">
                  <div className="w-4 h-4 border-2 border-primary-600 border-t-transparent rounded-full animate-spin mr-3"></div>
                  Converting...
                </div>
              )}
            </div>

            {!result && (
              <div className="space-y-6">
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-4">Select Target Format</label>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    {formats.map((f) => (
                      <button
                        key={f.id}
                        onClick={() => setTargetFormat(f.id)}
                        className={`p-4 rounded-xl border-2 transition-all flex flex-col items-center gap-3 group ${
                          targetFormat === f.id 
                            ? 'border-primary-600 bg-white shadow-lg ring-4 ring-primary-50' 
                            : 'border-white bg-white hover:border-slate-100 hover:shadow-sm'
                        }`}
                      >
                        <div className={`p-3 rounded-2xl transition-transform ${f.bg} ${f.color} ${targetFormat === f.id ? 'scale-110' : 'group-hover:scale-105'}`}>
                          {f.icon}
                        </div>
                        <span className={`text-[11px] font-bold uppercase tracking-tight ${targetFormat === f.id ? 'text-primary-700' : 'text-slate-500'}`}>
                          {f.id.toUpperCase()}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                <button 
                  onClick={handleConvert}
                  disabled={isUploading}
                  className={`w-full bg-primary-600 hover:bg-primary-700 text-white font-bold py-4 px-8 rounded-xl transition-all shadow-lg hover:shadow-primary-100 active:scale-95 flex items-center justify-center gap-3 ${
                    isUploading ? 'opacity-50 cursor-not-allowed' : ''
                  }`}
                >
                  <FileText size={20} />
                  {isUploading ? 'Initiating...' : 'Start Conversion'}
                </button>
              </div>
            )}
            
            {result?.status === 'success' && (
              <div className="bg-green-50 border border-green-200 rounded-2xl p-8 text-center sm:text-left">
                <div className="flex flex-col sm:flex-row items-center gap-4 mb-6">
                   <div className="p-3 bg-green-500 text-white rounded-2xl shadow-lg ring-4 ring-green-100 flex-shrink-0">
                      <CheckCircle size={28} />
                   </div>
                   <div>
                      <h4 className="text-green-900 font-bold text-lg leading-tight">Transformation Complete!</h4>
                      <p className="text-green-700 text-sm">{result.message}</p>
                   </div>
                </div>
                <a 
                  href={`http://localhost:8080/api/upload/${result.taskId}/download`}
                  className="flex items-center justify-center w-full sm:w-auto bg-primary-600 hover:bg-primary-700 text-white font-bold py-4 px-8 rounded-xl transition-all shadow-lg hover:shadow-primary-100 active:scale-95">
                  <Download size={20} className="mr-3" />
                  Download Result
                </a>
              </div>
            )}

            <div className="flex justify-center pt-4">
               <button 
                 onClick={() => { setFile(null); setResult(null); }}
                 className="flex items-center gap-2 text-slate-400 hover:text-primary-600 font-bold transition-all text-xs uppercase tracking-widest group"
               >
                 <RotateCcw size={14} className="group-hover:rotate-[-45deg] transition-transform" />
                 Start over
               </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
