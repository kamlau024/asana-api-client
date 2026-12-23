"use client";

import { useRef } from "react";

const STEP = 16;

type Props = {
  label: string;
  width: number;
  min: number;
  max: number;
  onChange: (width: number) => void;
  className?: string;
  children: React.ReactNode;
};

/** A left-hand panel resized by dragging its edge, or with the arrow keys. */
export function ResizablePanel({ label, width, min, max, onChange, className = "", children }: Props) {
  const drag = useRef<{ x: number; width: number } | null>(null);

  const onKeyDown = (event: React.KeyboardEvent) => {
    const next = { ArrowLeft: width - STEP, ArrowRight: width + STEP, Home: min, End: max }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    onChange(next);
  };

  return (
    <aside className={`relative shrink-0 border-r border-border bg-surface ${className}`} style={{ width }}>
      {children}
      <div
        role="separator"
        tabIndex={0}
        aria-label={label}
        aria-orientation="vertical"
        aria-valuenow={width}
        aria-valuemin={min}
        aria-valuemax={max}
        onKeyDown={onKeyDown}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          drag.current = { x: event.clientX, width };
        }}
        onPointerMove={(event) => {
          if (drag.current) onChange(drag.current.width + event.clientX - drag.current.x);
        }}
        onLostPointerCapture={() => {
          drag.current = null;
        }}
        className="absolute inset-y-0 -right-1.5 z-10 w-3 cursor-col-resize touch-none outline-none after:absolute after:inset-y-0 after:left-1/2 after:w-0.5 after:-translate-x-1/2 after:transition-colors hover:after:bg-brand-coral focus-visible:after:bg-focus active:after:bg-brand-coral"
      />
    </aside>
  );
}
