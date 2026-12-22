import { T } from './Pixel'
import type { ReactNode } from 'react'
import type { Skin } from '../game/look'
import { avatarUrl, skinOf } from '../scene/sprites'
import { L } from '../i18n'

export function Avatar({ skin, size = 28, dead }: { skin: Skin; size?: number; dead?: boolean }) {
  return (
    <img
      className={`avatar${dead ? ' dead' : ''}`}
      src={avatarUrl(skinOf(skin))}
      width={size}
      height={Math.round(size * 1.5)}
      alt=""
      draggable={false}
    />
  )
}

export function Plate({ children, className = '', tone }: { children: ReactNode; className?: string; tone?: 'blood' | 'lamp' }) {
  return <div className={`plate${tone ? ` plate-${tone}` : ''} ${className}`}>{children}</div>
}

export function Modal({ children, onClose, wide, bare }: { children: ReactNode; onClose?: () => void; wide?: boolean; bare?: boolean }) {
  return (
    <div className="modal-back" onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
      <div className={`modal${wide ? ' wide' : ''}${bare ? ' bare' : ''}`} role="dialog" aria-modal="true">
        {onClose && (
          <button className="modal-x" onClick={onClose} aria-label={L('Zamknij', 'Close')}>
            <T>✕</T>
          </button>
        )}
        {children}
      </div>
    </div>
  )
}

export function Seg<T extends string | number>({
  value,
  options,
  onChange,
}: {
  value: T
  options: { value: T; label: string }[]
  onChange: (v: T) => void
}) {
  return (
    <div className="seg">
      {options.map((o) => (
        <button key={String(o.value)} className={o.value === value ? 'on' : ''} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  )
}
