import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { Icon } from './Icon';

type ModalProps = {
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  /** 머리의 닫기 버튼 왼쪽 */
  headerExtra?: ReactNode;
};

/** <dialog> 래퍼: 렌더링하면 열리고, 언마운트하면 닫힌다 */
export function Modal({ title, onClose, children, footer, headerExtra }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);

  // 내용의 크기 계산(useLayoutEffect)이 열린 뒤에 돌도록 layout 단계에서 연다.
  // showModal 은 첫 버튼(닫기)에 초점을 주므로 data-autofocus 칸으로 옮긴다
  useLayoutEffect(() => {
    ref.current?.showModal();
    ref.current?.querySelector<HTMLElement>('[data-autofocus]')?.focus();
  }, []);

  return (
    <dialog ref={ref} className="modal" onClose={onClose}>
      <header className="modal-header">
        <h2>{title}</h2>
        {headerExtra}
        <button type="button" className="icon-btn" aria-label="닫기" onClick={onClose}>
          <Icon name="close" />
        </button>
      </header>
      <div className="modal-body">{children}</div>
      {footer && <footer className="modal-footer">{footer}</footer>}
    </dialog>
  );
}

type ConfirmProps = {
  title: string;
  children: ReactNode;
  onConfirm: () => void;
  onCancel: () => void;
};

export function ConfirmDialog({ title, children, onConfirm, onCancel }: ConfirmProps) {
  return (
    <Modal
      title={title}
      onClose={onCancel}
      footer={
        <>
          <button type="button" onClick={onCancel}>
            취소
          </button>
          <button type="button" className="primary danger" onClick={onConfirm}>
            삭제
          </button>
        </>
      }
    >
      {children}
    </Modal>
  );
}
