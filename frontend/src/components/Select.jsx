import { useEffect, useId, useRef, useState } from 'react';

function Chevron() {
  return (
    <svg
      className="ct-dd-chevron"
      viewBox="0 0 14 14"
      width="14"
      height="14"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M2 5l5 5 5-5" />
    </svg>
  );
}

export default function Select({
  id,
  value,
  options,
  onChange,
  placeholder = 'Выберите',
  disabled = false,
  'aria-label': ariaLabel
}) {
  const listId = useId();
  const rootRef = useRef(null);
  const listRef = useRef(null);

  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  const selectedIndex = options.findIndex(
    (option) => String(option.value) === String(value)
  );
  const selected = selectedIndex >= 0 ? options[selectedIndex] : null;

  useEffect(() => {
    if (!isOpen) {
      return undefined;
    }

    function handlePointerDown(event) {
      if (!rootRef.current?.contains(event.target)) {
        setIsOpen(false);
      }
    }

    document.addEventListener('pointerdown', handlePointerDown);

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
    };
  }, [isOpen]);

  useEffect(() => {
    if (isOpen && activeIndex >= 0) {
      listRef.current?.children[activeIndex]?.scrollIntoView?.({
        block: 'nearest'
      });
    }
  }, [isOpen, activeIndex]);

  function openList() {
    setActiveIndex(selectedIndex >= 0 ? selectedIndex : 0);
    setIsOpen(true);
  }

  function choose(option) {
    onChange(option.value);
    setIsOpen(false);
  }

  function move(delta) {
    setActiveIndex((current) => {
      const next = current + delta;

      return Math.min(options.length - 1, Math.max(0, next));
    });
  }

  function handleKeyDown(event) {
    if (disabled) {
      return;
    }

    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();

        if (isOpen) {
          move(1);
        } else {
          openList();
        }

        break;

      case 'ArrowUp':
        event.preventDefault();

        if (isOpen) {
          move(-1);
        } else {
          openList();
        }

        break;

      case 'Home':
        if (isOpen) {
          event.preventDefault();
          setActiveIndex(0);
        }

        break;

      case 'End':
        if (isOpen) {
          event.preventDefault();
          setActiveIndex(options.length - 1);
        }

        break;

      case 'Enter':
      case ' ':
        if (isOpen) {
          event.preventDefault();

          if (activeIndex >= 0 && options[activeIndex]) {
            choose(options[activeIndex]);
          }
        }

        break;

      case 'Escape':
        if (isOpen) {
          event.preventDefault();
          setIsOpen(false);
        }

        break;

      case 'Tab':
        setIsOpen(false);
        break;

      default:
        if (event.key.length === 1 && !event.ctrlKey && !event.metaKey) {
          const letter = event.key.toLowerCase();
          const start = isOpen ? activeIndex + 1 : selectedIndex + 1;

          const found = [
            ...options.slice(start),
            ...options.slice(0, start)
          ].find((option) => option.label.toLowerCase().startsWith(letter));

          if (found) {
            const index = options.indexOf(found);

            if (isOpen) {
              setActiveIndex(index);
            } else {
              onChange(found.value);
            }
          }
        }
    }
  }

  return (
    <div
      ref={rootRef}
      className={isOpen ? 'ct-dd ct-dd-open' : 'ct-dd'}
    >
      <button
        id={id}
        type="button"
        role="combobox"
        className="ct-dd-trigger"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={listId}
        aria-activedescendant={
          isOpen && activeIndex >= 0 ? `${listId}-${activeIndex}` : undefined
        }
        onClick={() => (isOpen ? setIsOpen(false) : openList())}
        onKeyDown={handleKeyDown}
      >
        <span
          className={
            selected ? 'ct-dd-value' : 'ct-dd-value ct-dd-placeholder'
          }
        >
          {selected ? selected.label : placeholder}
        </span>

        <Chevron />
      </button>

      {isOpen && (
        <ul
          id={listId}
          ref={listRef}
          role="listbox"
          className="ct-dd-list"
        >
          {options.length === 0 && (
            <li className="ct-dd-empty">Нет вариантов</li>
          )}

          {options.map((option, index) => (
            <li
              key={option.value}
              id={`${listId}-${index}`}
              role="option"
              aria-selected={index === selectedIndex}
              className={
                index === activeIndex
                  ? 'ct-dd-option ct-dd-option-active'
                  : 'ct-dd-option'
              }
              onMouseDown={(event) => event.preventDefault()}
              onMouseEnter={() => setActiveIndex(index)}
              onClick={() => choose(option)}
            >
              <span>{option.label}</span>

              {option.hint && <small>{option.hint}</small>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}