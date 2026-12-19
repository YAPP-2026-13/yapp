// 바텀시트 — 뒤 화면(backdrop)은 그대로 두고, 배경이 어두워지면서 시트가 화면 맨 아래에서 올라온다.
// 내용이 길면 가운데만 스크롤되고, header와 footer(버튼)는 항상 보인다.
// 닫을 때는 내려가는 모션이 끝난 뒤 onClosed를 부른다. 모션 값은 base.css의 ds-sheet-*.
import { useState, type ReactNode } from "react";
import { Screen } from "./components.tsx";

export function BottomSheet({
  label,
  className = "",
  backdrop,
  onClosed,
  header,
  footer,
  children,
}: {
  label: string;
  className?: string;
  /** 시트 뒤에 보이는 화면. 누르거나 초점을 옮길 수 없다 */
  backdrop?: ReactNode;
  onClosed: () => void;
  /** 시트 위에 고정되는 손잡이·제목 */
  header?: (close: () => void) => ReactNode;
  /** 시트 아래에 고정되는 버튼 */
  footer?: (close: () => void) => ReactNode;
  children: ReactNode;
}) {
  const [closing, setClosing] = useState(false);
  const close = () => setClosing(true);

  return (
    <Screen>
      {backdrop && (
        <div className="ds-sheet-backdrop" inert>
          {backdrop}
        </div>
      )}
      <div className={`ds-sheet-dim${closing ? " closing" : ""}`} onClick={close}>
        <section
          className={`ds-sheet ${className}`}
          role="dialog"
          aria-modal="true"
          aria-label={label}
          onClick={(e) => e.stopPropagation()}
          onAnimationEnd={(e) => {
            if (closing && e.target === e.currentTarget) onClosed();
          }}
        >
          {header && <div className="ds-sheet-header">{header(close)}</div>}
          <div className="ds-sheet-body">{children}</div>
          {footer && <div className="ds-sheet-footer">{footer(close)}</div>}
        </section>
      </div>
    </Screen>
  );
}
