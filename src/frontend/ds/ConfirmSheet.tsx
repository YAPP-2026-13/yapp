// 되돌리기 어려운 일(거절·철회)을 하기 전에 한 번 더 묻는 바텀시트. 보던 화면 위에 그대로 뜬다.
import { useEffect, useState } from "react";
import { Button } from "./components.tsx";

export function ConfirmSheet({ title, description, confirmLabel, onConfirm, onClosed }: { title: string; description: string; confirmLabel: string; onConfirm: () => void; onClosed: () => void }) {
  const [closing, setClosing] = useState(false);
  const close = () => setClosing(true);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setClosing(true);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className={`ds-sheet-dim ds-confirm${closing ? " closing" : ""}`} onClick={close}>
      <section
        className="ds-sheet"
        role="alertdialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        onAnimationEnd={(e) => {
          if (closing && e.target === e.currentTarget) onClosed();
        }}
      >
        <div className="ds-sheet-body">
          <div className="ds-stack" style={{ gap: 4 }}>
            <h2 className="t-heading-l c-strong">{title}</h2>
            <p className="t-body-s c-alt">{description}</p>
          </div>
        </div>
        <div className="ds-sheet-footer">
          <Button variant="secondary" autoFocus onClick={close}>
            돌아가기
          </Button>
          <Button onClick={onConfirm}>{confirmLabel}</Button>
        </div>
      </section>
    </div>
  );
}
