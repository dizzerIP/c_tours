import { useEffect, useRef, useState } from 'react';

import { addDays, formatDate, todayString } from '../utils/dates';

const WEEKDAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];

function pad(number) {
  return String(number).padStart(2, '0');
}

function parts(value) {
  const [y, m, d] = value.split('-').map(Number);

  return { y, m, d };
}

function toValue(y, m, d) {
  return `${y}-${pad(m)}-${pad(d)}`;
}

function daysInMonth(y, m) {
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

function startOffset(y, m) {
  return (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7;
}

function shiftMonth(y, m, delta) {
  const index = y * 12 + (m - 1) + delta;

  return { y: Math.floor(index / 12), m: (index % 12) + 1 };
}

function monthTitle(y, m) {
  return new Date(Date.UTC(y, m - 1, 1))
    .toLocaleDateString('ru-RU', {
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC'
    })
    .replace(/\s?г\.$/, '');
}

function CalendarIcon() {
  return (
    <svg
      className="ct-dd-chevron"
      viewBox="0 0 16 16"
      width="16"
      height="16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="2" y="3" width="12" height="11" rx="2" />
      <path d="M2 7h12M5.5 1.5v3M10.5 1.5v3" />
    </svg>
  );
}

export default function DatePicker({
  id,
  value,
  min,
  max,
  onChange,
  disabled = false,
  placeholder = 'Выберите дату'
}) {
  const today = todayString();

  const rootRef = useRef(null);
  const popRef = useRef(null);
  const triggerRef = useRef(null);
  const focusRequest = useRef(false);

  const [isOpen, setIsOpen] = useState(false);
  const [view, setView] = useState(() => parts(value || today));
  const [focusDate, setFocusDate] = useState('');

  function isDisabledDate(date) {
    return Boolean((min && date < min) || (max && date > max));
  }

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
    if (isOpen && focusRequest.current) {
      focusRequest.current = false;

      popRef.current
        ?.querySelector(`[data-date="${focusDate}"]`)
        ?.focus();
    }
  }, [isOpen, focusDate, view]);

  function openCalendar() {
    let start = value || today;

    if (min && start < min) {
      start = min;
    } else if (max && start > max) {
      start = max;
    }

    setView(parts(start));
    setFocusDate(start);
    focusRequest.current = true;
    setIsOpen(true);
  }

  function closeCalendar() {
    setIsOpen(false);
    triggerRef.current?.focus();
  }

  function choose(date) {
    onChange(date);
    closeCalendar();
  }

  function moveFocus(date) {
    if (isDisabledDate(date)) {
      return;
    }

    focusRequest.current = true;
    setFocusDate(date);
    setView(parts(date));
  }

  function pickInMonth(y, m, preferredDay) {
    const total = daysInMonth(y, m);

    for (let offset = 0; offset < total; offset += 1) {
      const day = ((preferredDay - 1 + offset) % total) + 1;
      const candidate = toValue(y, m, day);

      if (!isDisabledDate(candidate)) {
        return candidate;
      }
    }

    return '';
  }

  function navigate(delta) {
    const next = shiftMonth(view.y, view.m, delta);
    const picked = pickInMonth(
      next.y,
      next.m,
      focusDate ? parts(focusDate).d : 1
    );

    setView(next);

    if (picked) {
      setFocusDate(picked);
    }
  }

  function handleKeyDown(event) {
    const steps = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };

    if (event.key === 'Escape') {
      event.preventDefault();
      closeCalendar();

      return;
    }

    if (!focusDate) {
      return;
    }

    if (event.key in steps) {
      event.preventDefault();
      moveFocus(addDays(focusDate, steps[event.key]));
    }

    if (event.key === 'PageUp' || event.key === 'PageDown') {
      event.preventDefault();

      const current = parts(focusDate);
      const next = shiftMonth(
        current.y,
        current.m,
        event.key === 'PageUp' ? -1 : 1
      );

      moveFocus(
        toValue(
          next.y,
          next.m,
          Math.min(current.d, daysInMonth(next.y, next.m))
        )
      );
    }
  }

  const total = daysInMonth(view.y, view.m);
  const offset = startOffset(view.y, view.m);

  const previous = shiftMonth(view.y, view.m, -1);
  const following = shiftMonth(view.y, view.m, 1);

  const previousDisabled = Boolean(
    min && toValue(previous.y, previous.m, daysInMonth(previous.y, previous.m)) < min
  );

  const followingDisabled = Boolean(
    max && toValue(following.y, following.m, 1) > max
  );

  return (
    <div
      ref={rootRef}
      className={isOpen ? 'ct-dd ct-cal ct-dd-open' : 'ct-dd ct-cal'}
    >
      <button
        id={id}
        ref={triggerRef}
        type="button"
        className="ct-dd-trigger"
        disabled={disabled}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        onClick={() => (isOpen ? setIsOpen(false) : openCalendar())}
      >
        <span
          className={value ? 'ct-dd-value' : 'ct-dd-value ct-dd-placeholder'}
        >
          {value ? formatDate(value) : placeholder}
        </span>

        <CalendarIcon />
      </button>

      {isOpen && (
        <div
          ref={popRef}
          className="ct-cal-pop"
          role="dialog"
          aria-label="Выбор даты"
          onKeyDown={handleKeyDown}
        >
          <div className="ct-cal-head">
            <button
              type="button"
              className="ct-cal-nav"
              aria-label="Предыдущий месяц"
              disabled={previousDisabled}
              onClick={() => navigate(-1)}
            >
              ‹
            </button>

            <span className="ct-cal-title" aria-live="polite">
              {monthTitle(view.y, view.m)}
            </span>

            <button
              type="button"
              className="ct-cal-nav"
              aria-label="Следующий месяц"
              disabled={followingDisabled}
              onClick={() => navigate(1)}
            >
              ›
            </button>
          </div>

          <div className="ct-cal-grid">
            {WEEKDAYS.map((day) => (
              <span key={day} className="ct-cal-dow" aria-hidden="true">
                {day}
              </span>
            ))}

            {Array.from({ length: offset }, (_, index) => (
              <span key={`blank-${index}`} />
            ))}

            {Array.from({ length: total }, (_, index) => {
              const date = toValue(view.y, view.m, index + 1);

              let className = 'ct-cal-day';

              if (date === value) {
                className += ' ct-cal-day-selected';
              }

              if (date === today) {
                className += ' ct-cal-day-today';
              }

              return (
                <button
                  key={date}
                  type="button"
                  data-date={date}
                  className={className}
                  tabIndex={date === focusDate ? 0 : -1}
                  disabled={isDisabledDate(date)}
                  aria-label={formatDate(date)}
                  aria-pressed={date === value}
                  onClick={() => choose(date)}
                >
                  {index + 1}
                </button>
              );
            })}
          </div>

          {!isDisabledDate(today) && (
            <div className="ct-cal-foot">
              <button
                type="button"
                className="ct-link-btn"
                onClick={() => choose(today)}
              >
                Сегодня
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}