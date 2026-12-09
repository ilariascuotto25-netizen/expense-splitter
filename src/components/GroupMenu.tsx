import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { CURRENCIES } from '../lib/format';
import type { Currency } from '../lib/types';

interface Props {
  currency: Currency;
  onCurrency: (currency: Currency) => void;
  onDelete: () => void;
}

/**
 * The group's "⋯" menu: currency and Delete group, kept out of the header.
 * Follows the ARIA menu button pattern: arrow keys move, Escape closes and
 * returns focus to the button, clicking outside closes.
 */
export function GroupMenu({ currency, onCurrency, onDelete }: Props) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuId = useId();

  const items = () => [...(menuRef.current?.querySelectorAll<HTMLElement>('[role^="menuitem"]') ?? [])];

  function openMenu(focus: 'first' | 'last' = 'first') {
    setOpen(true);
    requestAnimationFrame(() => {
      const list = items();
      (focus === 'first' ? list[0] : list[list.length - 1])?.focus();
    });
  }

  function close(returnFocus = true) {
    setOpen(false);
    if (returnFocus) buttonRef.current?.focus();
  }

  useEffect(() => {
    if (!open) return;
    function onPointer(e: PointerEvent) {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('pointerdown', onPointer);
    return () => document.removeEventListener('pointerdown', onPointer);
  }, [open]);

  function onButtonKey(e: KeyboardEvent) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      openMenu(e.key === 'ArrowDown' ? 'first' : 'last');
    }
  }

  function onMenuKey(e: KeyboardEvent) {
    const list = items();
    const i = list.indexOf(document.activeElement as HTMLElement);
    const move = (to: number) => {
      e.preventDefault();
      list[(to + list.length) % list.length]?.focus();
    };
    if (e.key === 'ArrowDown') move(i + 1);
    else if (e.key === 'ArrowUp') move(i - 1);
    else if (e.key === 'Home') move(0);
    else if (e.key === 'End') move(list.length - 1);
    else if (e.key === 'Tab') close(false);
  }

  function onRootKey(e: KeyboardEvent) {
    if (open && e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      close();
    }
  }

  return (
    <div className="menu" ref={rootRef} onKeyDown={onRootKey}>
      <button
        ref={buttonRef}
        type="button"
        className="icon-btn menu__button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-label="Group options"
        onClick={() => (open ? close() : openMenu())}
        onKeyDown={onButtonKey}
      >
        <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true">
          <circle cx="4.5" cy="10" r="1.6" fill="currentColor" />
          <circle cx="10" cy="10" r="1.6" fill="currentColor" />
          <circle cx="15.5" cy="10" r="1.6" fill="currentColor" />
        </svg>
      </button>

      {open && (
        <div className="menu__list" role="menu" id={menuId} aria-label="Group options" ref={menuRef} onKeyDown={onMenuKey}>
          <div role="group" aria-labelledby={`${menuId}-currency`}>
            <p className="menu__label" id={`${menuId}-currency`}>
              Currency
            </p>
            {CURRENCIES.map((c) => (
              <button
                key={c.code}
                type="button"
                role="menuitemradio"
                aria-checked={c.code === currency}
                tabIndex={-1}
                className="menu__item"
                onClick={() => {
                  onCurrency(c.code);
                  close();
                }}
              >
                <span className="menu__symbol" aria-hidden="true">
                  {c.symbol}
                </span>
                {c.name}
                <svg className="menu__check" viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
                  <path d="M3 8.5l3.2 3L13 4.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
            ))}
          </div>
          <div className="menu__separator" role="separator" />
          <button
            type="button"
            role="menuitem"
            tabIndex={-1}
            className="menu__item menu__item--danger"
            onClick={() => {
              close(false);
              onDelete();
            }}
          >
            <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
              <path d="M4 6h12M8 6V4h4v2M6 6l1 10h6l1-10" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Delete group
          </button>
        </div>
      )}
    </div>
  );
}
