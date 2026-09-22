import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { FiAlertCircle, FiCheckCircle, FiInfo } from 'react-icons/fi';

/* Toasts and confirmation dialogs, available anywhere through useFeedback(). */

const FeedbackContext = createContext(null);

const TOAST_ICONS = { success: FiCheckCircle, error: FiAlertCircle, info: FiInfo };

export function FeedbackProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const [confirmState, setConfirmState] = useState(null);
  const nextId = useRef(0);

  const toast = useCallback((message, type = 'success') => {
    const id = ++nextId.current;
    setToasts((list) => [...list, { id, message, type }]);
    setTimeout(() => setToasts((list) => list.filter((t) => t.id !== id)), 3200);
  }, []);

  const confirm = useCallback(
    (options) => new Promise((resolve) => setConfirmState({ ...options, resolve })),
    []
  );

  const closeConfirm = (result) => {
    confirmState?.resolve(result);
    setConfirmState(null);
  };

  return (
    <FeedbackContext.Provider value={{ toast, confirm }}>
      {children}

      <div className="toast-stack" role="status" aria-live="polite">
        {toasts.map(({ id, message, type }) => {
          const Icon = TOAST_ICONS[type] || FiInfo;
          return (
            <div key={id} className={`toast ${type}`}>
              <Icon />
              <span>{message}</span>
            </div>
          );
        })}
      </div>

      {confirmState && <ConfirmDialog {...confirmState} onClose={closeConfirm} />}
    </FeedbackContext.Provider>
  );
}

function ConfirmDialog({ title, message, confirmLabel = 'Confirm', danger = false, onClose }) {
  const confirmRef = useRef(null);

  useEffect(() => {
    confirmRef.current?.focus();
    const onKey = (e) => e.key === 'Escape' && onClose(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <>
      <div className="overlay" onClick={() => onClose(false)} />
      <div className="dialog" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title">
        <h3 id="confirm-title">{title}</h3>
        {message && <p>{message}</p>}
        <div className="dialog-actions">
          <button className="btn btn-ghost" onClick={() => onClose(false)}>Cancel</button>
          <button
            ref={confirmRef}
            className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`}
            onClick={() => onClose(true)}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </>
  );
}

export function useFeedback() {
  return useContext(FeedbackContext);
}
