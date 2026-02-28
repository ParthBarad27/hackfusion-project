import { useState, useRef } from 'react';
import { Mail, Send, CheckCircle, AlertCircle, Loader2, Paperclip, X } from 'lucide-react';
import { MainLayout } from '../components/layout/MainLayout';

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api/v1';

export default function EmailSenderPage() {
  const [form, setForm] = useState({ to: '', subject: '', message: '' });
  const [attachment, setAttachment] = useState(null); // File object
  const [status, setStatus] = useState(null); // null | 'loading' | 'success' | 'error'
  const [result, setResult] = useState(null);
  const [errors, setErrors] = useState({});
  const fileInputRef = useRef(null);

  const MAX_FILE_MB = 10;

  const validate = () => {
    const e = {};
    if (!form.to.trim()) e.to = 'Recipient email is required';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.to.trim()))
      e.to = 'Enter a valid email address';
    if (!form.message.trim()) e.message = 'Message body is required';
    return e;
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_FILE_MB * 1024 * 1024) {
      setErrors((prev) => ({ ...prev, attachment: `File must be under ${MAX_FILE_MB} MB` }));
      return;
    }
    setErrors((prev) => ({ ...prev, attachment: undefined }));
    setAttachment(file);
  };

  const removeAttachment = () => {
    setAttachment(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length) { setErrors(errs); return; }
    setErrors({});
    setStatus('loading');
    setResult(null);

    try {
      let body;
      let headers = {};

      if (attachment) {
        // Use FormData when an attachment is present
        const fd = new FormData();
        fd.append('to', form.to.trim());
        fd.append('message', form.message.trim());
        if (form.subject.trim()) fd.append('subject', form.subject.trim());
        fd.append('attachment', attachment);
        body = fd;
        // Do NOT set Content-Type — browser sets it with the boundary automatically
      } else {
        body = JSON.stringify({
          to: form.to.trim(),
          message: form.message.trim(),
          ...(form.subject.trim() ? { subject: form.subject.trim() } : {}),
        });
        headers['Content-Type'] = 'application/json';
      }

      const res = await fetch(`${API_BASE}/email-send`, { method: 'POST', headers, body });
      const data = await res.json();

      if (res.ok && data.success !== false) {
        setStatus('success');
        setResult(data);
        setForm({ to: '', subject: '', message: '' });
        setAttachment(null);
        if (fileInputRef.current) fileInputRef.current.value = '';
      } else {
        setStatus('error');
        setResult({ message: data.message || 'Failed to send email' });
      }
    } catch (err) {
      setStatus('error');
      setResult({ message: err.message || 'Network error — is the backend running?' });
    }
  };

  const handleChange = (field) => (e) => {
    setForm((prev) => ({ ...prev, [field]: e.target.value }));
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  const fmtSize = (bytes) => bytes < 1024 * 1024
    ? `${(bytes / 1024).toFixed(1)} KB`
    : `${(bytes / (1024 * 1024)).toFixed(2)} MB`;

  return (
    <MainLayout>
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-green-50 py-12 px-4">
        <div className="mx-auto max-w-xl">
          {/* Header */}
          <div className="mb-8 text-center">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#0c45b3] shadow-lg">
              <Mail className="h-8 w-8 text-white" />
            </div>
            <h1 className="text-3xl font-bold text-[#0c45b3]">Send Email</h1>
            <p className="mt-2 text-gray-500 text-sm">
              Sends via{' '}
              <code className="rounded bg-gray-100 px-1.5 py-0.5 font-mono text-xs">
                POST {API_BASE}/email-send
              </code>
            </p>
          </div>

          {/* Form Card */}
          <div className="rounded-2xl bg-white shadow-xl ring-1 ring-gray-100 p-8">
            <form onSubmit={handleSubmit} className="space-y-5" noValidate>
              {/* To */}
              <div>
                <label className="mb-1.5 block text-sm font-semibold text-gray-700">
                  To <span className="text-red-500">*</span>
                </label>
                <input
                  type="email"
                  value={form.to}
                  onChange={handleChange('to')}
                  placeholder="recipient@example.com"
                  className={`w-full rounded-xl border px-4 py-2.5 text-sm outline-none transition focus:ring-2 focus:ring-[#0c45b3]/30 ${
                    errors.to
                      ? 'border-red-400 bg-red-50 focus:border-red-400'
                      : 'border-gray-200 focus:border-[#0c45b3]'
                  }`}
                />
                {errors.to && (
                  <p className="mt-1 flex items-center gap-1 text-xs text-red-500">
                    <AlertCircle className="h-3 w-3" /> {errors.to}
                  </p>
                )}
              </div>

              {/* Subject */}
              <div>
                <label className="mb-1.5 block text-sm font-semibold text-gray-700">
                  Subject{' '}
                  <span className="text-xs font-normal text-gray-400">(optional)</span>
                </label>
                <input
                  type="text"
                  value={form.subject}
                  onChange={handleChange('subject')}
                  placeholder="Message from KlugMed"
                  className="w-full rounded-xl border border-gray-200 px-4 py-2.5 text-sm outline-none transition focus:border-[#0c45b3] focus:ring-2 focus:ring-[#0c45b3]/30"
                />
              </div>

              {/* Message */}
              <div>
                <label className="mb-1.5 block text-sm font-semibold text-gray-700">
                  Message <span className="text-red-500">*</span>
                </label>
                <textarea
                  rows={6}
                  value={form.message}
                  onChange={handleChange('message')}
                  placeholder="Type your email message here..."
                  className={`w-full resize-none rounded-xl border px-4 py-2.5 text-sm outline-none transition focus:ring-2 focus:ring-[#0c45b3]/30 ${
                    errors.message
                      ? 'border-red-400 bg-red-50 focus:border-red-400'
                      : 'border-gray-200 focus:border-[#0c45b3]'
                  }`}
                />
                {errors.message && (
                  <p className="mt-1 flex items-center gap-1 text-xs text-red-500">
                    <AlertCircle className="h-3 w-3" /> {errors.message}
                  </p>
                )}
              </div>

              {/* Attachment */}
              <div>
                <label className="mb-1.5 block text-sm font-semibold text-gray-700">
                  Attachment{' '}
                  <span className="text-xs font-normal text-gray-400">(optional, max {MAX_FILE_MB} MB)</span>
                </label>

                {attachment ? (
                  <div className="flex items-center justify-between rounded-xl border border-blue-200 bg-blue-50 px-4 py-2.5">
                    <div className="flex items-center gap-2 min-w-0">
                      <Paperclip className="h-4 w-4 flex-shrink-0 text-blue-600" />
                      <span className="truncate text-sm font-medium text-blue-800">{attachment.name}</span>
                      <span className="flex-shrink-0 text-xs text-blue-500">{fmtSize(attachment.size)}</span>
                    </div>
                    <button
                      type="button"
                      onClick={removeAttachment}
                      className="ml-3 flex-shrink-0 rounded-full p-1 text-blue-400 hover:bg-blue-100 hover:text-blue-700 transition"
                      title="Remove attachment"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex w-full items-center gap-2 rounded-xl border-2 border-dashed border-gray-200 px-4 py-3 text-sm text-gray-500 transition hover:border-[#0c45b3] hover:text-[#0c45b3]"
                  >
                    <Paperclip className="h-4 w-4" />
                    Click to attach a file
                  </button>
                )}

                <input
                  ref={fileInputRef}
                  type="file"
                  className="hidden"
                  onChange={handleFileChange}
                />
                {errors.attachment && (
                  <p className="mt-1 flex items-center gap-1 text-xs text-red-500">
                    <AlertCircle className="h-3 w-3" /> {errors.attachment}
                  </p>
                )}
              </div>

              {/* Submit */}
              <button
                type="submit"
                disabled={status === 'loading'}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0c45b3] px-6 py-3 text-sm font-semibold text-white shadow-md transition hover:bg-[#0a3a9a] disabled:opacity-60"
              >
                {status === 'loading' ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Sending…
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4" />
                    Send Email
                  </>
                )}
              </button>
            </form>

            {/* Result Banner */}
            {status === 'success' && (
              <div className="mt-5 flex items-start gap-3 rounded-xl border border-green-200 bg-green-50 p-4">
                <CheckCircle className="h-5 w-5 flex-shrink-0 text-green-600 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold text-green-800">Email sent successfully!</p>
                  {result?.provider && (
                    <p className="mt-0.5 text-xs text-green-600">Provider: {result.provider}</p>
                  )}
                </div>
              </div>
            )}

            {status === 'error' && (
              <div className="mt-5 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4">
                <AlertCircle className="h-5 w-5 flex-shrink-0 text-red-600 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold text-red-800">Failed to send email</p>
                  <p className="mt-0.5 text-xs text-red-600">{result?.message}</p>
                </div>
              </div>
            )}
          </div>

          {/* API Hint */}
          <div className="mt-6 rounded-xl bg-gray-900 p-4 text-xs font-mono text-gray-300">
            <p className="mb-2 text-gray-500">// Equivalent API call</p>
            <p className="text-green-400">POST {API_BASE}/email-send</p>
            <pre className="mt-1 text-gray-200">{`{
  "to": "${form.to || 'recipient@example.com'}",
  "subject": "${form.subject || 'Message from KlugMed'}",
  "message": "${form.message ? form.message.substring(0, 40) + (form.message.length > 40 ? '...' : '') : 'Your message here'}"
}`}</pre>
          </div>
        </div>
      </div>
    </MainLayout>
  );
}
