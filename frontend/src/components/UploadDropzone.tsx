import { useCallback } from 'react';
import { useDropzone } from 'react-dropzone';
import { FileUp } from 'lucide-react';
import clsx from 'clsx';

interface UploadDropzoneProps {
  onFileSelect: (file: File) => void;
  accept?: Record<string, string[]>;
  isUploading?: boolean;
}

export function UploadDropzone({ onFileSelect, accept, isUploading }: UploadDropzoneProps) {
  const onDrop = useCallback((acceptedFiles: File[]) => {
    if (acceptedFiles.length > 0) {
      onFileSelect(acceptedFiles[0]);
    }
  }, [onFileSelect]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept,
    multiple: false,
    disabled: isUploading
  });

  return (
    <div 
      {...getRootProps()} 
      className={clsx(
        "border-2 border-dashed rounded-xl p-12 flex flex-col items-center justify-center text-center transition-colors cursor-pointer",
        isDragActive ? "border-primary-500 bg-primary-50" : "border-slate-300 bg-slate-50 hover:bg-slate-100",
        isUploading && "opacity-50 cursor-not-allowed"
      )}
    >
      <input {...getInputProps()} />
      <FileUp size={48} className={clsx("mb-4", isDragActive ? "text-primary-500" : "text-slate-400")} />
      {isDragActive ? (
        <p className="text-lg font-medium text-primary-600">Drop the file here ...</p>
      ) : (
        <>
          <p className="text-lg font-medium text-slate-700">Drag & drop a file here</p>
          <p className="text-slate-500 mt-2">or click to browse</p>
        </>
      )}
      {isUploading && (
        <p className="mt-4 text-primary-600 font-medium">Uploading...</p>
      )}
    </div>
  );
}
