import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { CloseIcon, SearchIcon } from './Icons';

export interface CommandItem {
  id: string;
  label: string;
  group: 'Screens' | 'Quick Actions';
  keywords?: string;
  icon?: ReactNode;
  shortcut?: string;
  onSelect: () => void;
}

interface Props {
  open: boolean;
  items: CommandItem[];
  onClose: () => void;
}

export function CommandPalette({ open, items, onClose }: Props) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const prevFocusRef = useRef<HTMLElement | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q) ||
        (item.keywords ?? '').toLowerCase().includes(q),
    );
  }, [items, query]);

  useEffect(() => {
    if (!open) return;
    prevFocusRef.current = document.activeElement as HTMLElement | null;
    setQuery('');
    setActiveIndex(0);
    const timer = window.setTimeout(() => inputRef.current?.focus(), 10);
    return () => {
      window.clearTimeout(timer);
      prevFocusRef.current?.focus();
    };
  }, [open]);

  useEffect(() => {
    if (activeIndex >= filtered.length) {
      setActiveIndex(Math.max(0, filtered.length - 1));
    }
  }, [filtered.length, activeIndex]);

  if (!open) return null;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (filtered.length > 0) {
        setActiveIndex((prev) => (prev + 1) % filtered.length);
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (filtered.length > 0) {
        setActiveIndex((prev) => (prev - 1 + filtered.length) % filtered.length);
      }
    } else if (e.key === 'Enter' && filtered[activeIndex]) {
      e.preventDefault();
      filtered[activeIndex].onSelect();
      onClose();
    }
  };

  const groups: ('Quick Actions' | 'Screens')[] = ['Quick Actions', 'Screens'];

  return (
    <div
      className="cmd-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="cmd-dialog"
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
        onKeyDown={handleKeyDown}
      >
        <div className="cmd-search-row">
          <SearchIcon size={18} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
          <label htmlFor="cmd-palette-input" className="skip-link">
            Search pages and actions
          </label>
          <input
            ref={inputRef}
            id="cmd-palette-input"
            className="cmd-input"
            type="search"
            placeholder="Jump to a screen or action..."
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
          />
          <button
            type="button"
            className="btn btn-icon"
            aria-label="Close command palette"
            onClick={onClose}
          >
            <CloseIcon size={18} />
          </button>
        </div>

        <div className="cmd-results" role="listbox" aria-label="Search results">
          {filtered.length === 0 ? (
            <div className="empty-state" style={{ margin: 8 }}>
              <p className="muted" style={{ margin: 0 }}>
                No pages or actions match &ldquo;{query}&rdquo;.
              </p>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setQuery('');
                  inputRef.current?.focus();
                }}
              >
                Clear search
              </button>
            </div>
          ) : (
            groups.map((groupName) => {
              const groupItems = filtered.filter((item) => item.group === groupName);
              if (groupItems.length === 0) return null;
              return (
                <div key={groupName}>
                  <div className="cmd-group-label">{groupName}</div>
                  {groupItems.map((item) => {
                    const idx = filtered.indexOf(item);
                    const isActive = idx === activeIndex;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        role="option"
                        aria-selected={isActive}
                        className={`cmd-option ${isActive ? 'is-active' : ''}`}
                        onMouseEnter={() => setActiveIndex(idx)}
                        onClick={() => {
                          item.onSelect();
                          onClose();
                        }}
                      >
                        <span className="cmd-option-main">
                          {item.icon}
                          <span>{item.label}</span>
                        </span>
                        {item.shortcut && <kbd className="kbd-chip">{item.shortcut}</kbd>}
                      </button>
                    );
                  })}
                </div>
              );
            })
          )}
        </div>

        <div className="cmd-footer">
          <span>Use ↑↓ to move, Enter to open</span>
          <span>Esc to close</span>
        </div>
      </div>
    </div>
  );
}
