import React, { useEffect, useRef } from 'react';

interface ModalDialogProps {
  isOpen: boolean;
  onClose: () => void;
  labelledBy: string;
  variant?: 'default' | 'wide' | 'projector';
  lightDismiss?: boolean;
  children: React.ReactNode;
}

/**
 * Нативный модальный <dialog> (Top Layer, инертный фон, захват и возврат фокуса, закрытие по Esc).
 */
export const ModalDialog: React.FC<ModalDialogProps> = ({
  isOpen,
  onClose,
  labelledBy,
  variant = 'default',
  lightDismiss = true,
  children,
}) => {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const pressedOutsideRef = useRef(false);

  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;

    if (isOpen) {
      if (!el.open) {
        try {
          el.showModal();
        } catch {
          // already open
        }
      }
    } else if (el.open) {
      el.close();
    }
  }, [isOpen]);

  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;

    const handleClose = () => {
      el.returnValue = '';
      onClose();
    };

    el.addEventListener('close', handleClose);
    return () => el.removeEventListener('close', handleClose);
  }, [onClose]);

  // Fallback для light-dismiss (клик вне окна), если браузер ещё не поддерживает атрибут closedby="any"
  const isOutsideDialog = (e: React.PointerEvent<HTMLDialogElement>) => {
    const el = dialogRef.current;
    if (!el) return false;
    const r = el.getBoundingClientRect();
    return (
      e.clientX < r.left ||
      e.clientX > r.right ||
      e.clientY < r.top ||
      e.clientY > r.bottom
    );
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDialogElement>) => {
    if (!lightDismiss) return;
    if ('closedBy' in HTMLDialogElement.prototype) return;
    pressedOutsideRef.current = isOutsideDialog(e);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDialogElement>) => {
    if (!lightDismiss) return;
    if ('closedBy' in HTMLDialogElement.prototype) return;
    if (pressedOutsideRef.current && isOutsideDialog(e)) {
      dialogRef.current?.close();
    }
    pressedOutsideRef.current = false;
  };

  if (!isOpen) return null;

  const sizeClass =
    variant === 'projector'
      ? 'sd-dialog sd-dialog-projector'
      : variant === 'wide'
      ? 'sd-dialog sd-dialog-wide'
      : 'sd-dialog';

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={labelledBy}
      className={sizeClass}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      {...({
        closedby: lightDismiss ? 'any' : 'closerequest',
      } as React.DialogHTMLAttributes<HTMLDialogElement>)}
    >
      {children}
    </dialog>
  );
};
