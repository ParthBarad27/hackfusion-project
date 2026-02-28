import toast from 'react-hot-toast';

/**
 * Custom toast with close button
 * @param {string} message - Toast message
 * @param {Object} options - Toast options
 */
const ToastWithClose = ({ message, type = 'default', toastId }) => {
  const handleClose = () => {
    toast.dismiss(toastId);
  };

  return (
    <div className="flex items-center gap-2 relative">
      <span className="flex-1">{message}</span>
      <button
        onClick={handleClose}
        className="toast-close-button"
        aria-label="Close notification"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 20 20"
          fill="currentColor"
        >
          <path
            fillRule="evenodd"
            d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
            clipRule="evenodd"
          />
        </svg>
      </button>
    </div>
  );
};

/**
 * Enhanced toast utilities with close buttons
 */
export const showToast = {
  success: (message, options = {}) => {
    return toast.success((t) => <ToastWithClose message={message} type="success" toastId={t.id} />, {
      ...options,
      className: 'toast-with-close',
    });
  },

  error: (message, options = {}) => {
    return toast.error((t) => <ToastWithClose message={message} type="error" toastId={t.id} />, {
      ...options,
      className: 'toast-with-close',
    });
  },

  loading: (message, options = {}) => {
    return toast.loading((t) => <ToastWithClose message={message} type="loading" toastId={t.id} />, {
      ...options,
      className: 'toast-with-close',
    });
  },

  custom: (message, options = {}) => {
    return toast((t) => <ToastWithClose message={message} type="custom" toastId={t.id} />, {
      ...options,
      className: 'toast-with-close',
    });
  },

  promise: (promise, messages, options = {}) => {
    return toast.promise(
      promise,
      {
        loading: (t) => <ToastWithClose message={messages.loading} type="loading" toastId={t.id} />,
        success: (t) => <ToastWithClose message={messages.success} type="success" toastId={t.id} />,
        error: (t) => <ToastWithClose message={messages.error} type="error" toastId={t.id} />,
      },
      {
        ...options,
        className: 'toast-with-close',
      }
    );
  },
};

// Re-export toast for cases where default behavior is needed
export { toast };
export default showToast;
