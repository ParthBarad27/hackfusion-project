import { useRef, useState } from 'react';
import { FileText, Upload, X } from 'lucide-react';
import clsx from 'clsx';

const formatSizeMB = (bytes) => `${(bytes / (1024 * 1024)).toFixed(2)} MB`;

export function FileUpload({
  onFileSelect,
  accept = 'image/*,application/pdf',
  maxSizeMB = 10,
  label = 'Upload file',
  multiple = false,
}) {
  const inputRef = useRef(null);
  const [files, setFiles] = useState([]);
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState('');

  const handleFiles = (fileList) => {
    const maxSizeBytes = maxSizeMB * 1024 * 1024;
    const selected = Array.from(fileList);

    const invalid = selected.find(
      (file) => file.size > maxSizeBytes || !file.type,
    );

    if (invalid) {
      setError(
        `File too large or invalid type. Max size is ${maxSizeMB} MB.`,
      );
      return;
    }

    setError('');
    setFiles(selected);
    onFileSelect?.(multiple ? selected : selected[0]);
  };

  const onDrop = (event) => {
    event.preventDefault();
    setIsDragging(false);
    if (event.dataTransfer.files && event.dataTransfer.files.length > 0) {
      handleFiles(event.dataTransfer.files);
    }
  };

  const removeFile = () => {
    setFiles([]);
    if (inputRef.current) {
      inputRef.current.value = '';
    }
    onFileSelect?.(multiple ? [] : null);
  };

  return (
    <div className="space-y-2 text-sm text-gray-700">
      {label && <p className="font-medium">{label}</p>}
      <div
        className={clsx(
          'flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-6 text-center transition-colors',
          isDragging
            ? 'border-brand.green bg-brand.green/5'
            : 'border-gray-300 bg-gray-50 hover:border-brand.green hover:bg-brand.green/5',
        )}
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={(e) => {
          e.preventDefault();
          setIsDragging(false);
        }}
        onDrop={onDrop}
      >
        <Upload className="mb-2 h-6 w-6 text-brand.blue" />
        <p className="text-sm">
          <button
            type="button"
            className="font-semibold text-brand.blue underline-offset-2 hover:underline"
            onClick={() => inputRef.current?.click()}
          >
            Click to browse
          </button>{' '}
          or drag and drop
        </p>
        <p className="mt-1 text-xs text-gray-500">
          Max size {maxSizeMB} MB. Supported: images, PDF.
        </p>
        <input
          ref={inputRef}
          type="file"
          hidden
          accept={accept}
          multiple={multiple}
          onChange={(e) => e.target.files && handleFiles(e.target.files)}
        />
      </div>

      {files.length > 0 && (
        <div className="space-y-2 rounded-lg bg-white p-3 shadow-sm">
          {files.map((file) => {
            const isImage = file.type.startsWith('image/');
            return (
              <div
                key={file.name}
                className="flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3">
                  {isImage ? (
                    <img
                      src={URL.createObjectURL(file)}
                      alt={file.name}
                      className="h-10 w-10 rounded-md object-cover"
                    />
                  ) : (
                    <div className="flex h-10 w-10 items-center justify-center rounded-md bg-blue-50 text-blue-500">
                      <FileText className="h-5 w-5" />
                    </div>
                  )}
                  <div className="text-left">
                    <p className="text-xs font-medium text-gray-800">
                      {file.name}
                    </p>
                    <p className="text-xs text-gray-500">
                      {formatSizeMB(file.size)}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={removeFile}
                  className="inline-flex items-center justify-center h-8 w-8 rounded-lg bg-gradient-to-r from-red-400 to-red-500 hover:from-red-500 hover:to-red-600 text-white font-semibold shadow-sm hover:shadow-md transition-all transform hover:scale-105"
                  aria-label="Remove file"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {error && (
        <p className="text-xs font-medium text-red-500" aria-live="assertive">
          {error}
        </p>
      )}
    </div>
  );
}

