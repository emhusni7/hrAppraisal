"use client";

import { useRef } from "react";

// Input nilai tanpa mengetik: bilah nilai (score bar).
// Klik sekali pada kotak = nilai itu; tekan lalu geser = nilai mengikuti posisi jari / mouse.
// Klik lagi pada nilai yang sama (tanpa geser) = kosongkan (0, belum dinilai).
// Keyboard: panah kiri / kanan (±1), Home / End, Delete = kosongkan.

function ScoreBar({ value, max, onChange, disabled, colorFor, label, showNumbers }) {
  const barRef = useRef(null);
  const drag = useRef(null);
  const current = Math.max(0, Math.min(max, Number(value) || 0));

  function valueAt(clientX) {
    const rect = barRef.current.getBoundingClientRect();
    const ratio = (clientX - rect.left) / rect.width;
    return Math.min(max, Math.max(1, Math.floor(ratio * max) + 1));
  }

  function onPointerDown(e) {
    if (disabled || e.button > 0) return;
    e.preventDefault();
    barRef.current.focus();
    barRef.current.setPointerCapture?.(e.pointerId);
    const v = valueAt(e.clientX);
    drag.current = { start: v, before: current, moved: false };
    if (v !== current) onChange(v);
  }

  function onPointerMove(e) {
    if (!drag.current) return;
    const v = valueAt(e.clientX);
    if (v !== drag.current.start) drag.current.moved = true;
    if (v !== current) onChange(v);
  }

  function onPointerUp() {
    const d = drag.current;
    drag.current = null;
    // Klik (tanpa geser) pada nilai yang sudah terpilih: kosongkan
    if (d && !d.moved && d.start === d.before) onChange(0);
  }

  function onKeyDown(e) {
    if (disabled) return;
    const keys = {
      ArrowRight: current + 1,
      ArrowUp: current + 1,
      ArrowLeft: current - 1,
      ArrowDown: current - 1,
      Home: 1,
      End: max,
      Delete: 0,
      Backspace: 0,
    };
    if (!(e.key in keys)) return;
    e.preventDefault();
    onChange(Math.max(0, Math.min(max, keys[e.key])));
  }

  const fill = current ? colorFor(current) : "";
  return (
    <div
      ref={barRef}
      role="slider"
      tabIndex={disabled ? -1 : 0}
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={current}
      aria-disabled={disabled || undefined}
      title={disabled ? undefined : "Klik atau geser untuk memberi nilai; klik nilai yang sama untuk mengosongkan"}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={() => (drag.current = null)}
      onKeyDown={onKeyDown}
      className={`flex touch-none select-none overflow-hidden rounded border border-gray-300 outline-none focus-visible:ring-2 focus-visible:ring-blue-400 ${
        disabled ? "cursor-not-allowed opacity-70" : "cursor-pointer"
      }`}
    >
      {Array.from({ length: max }, (_, i) => {
        const n = i + 1;
        return (
          <div
            key={n}
            className={`flex h-8 min-w-0 flex-1 items-center justify-center border-l border-white text-xs first:border-l-0 ${
              n <= current ? fill : "bg-gray-100 text-gray-500"
            } ${n === current ? "font-bold" : ""}`}
          >
            {showNumbers ? n : ""}
          </div>
        );
      })}
    </div>
  );
}

// Warna: merah = rendah, kuning = sedang, hijau = tinggi
const RED = "bg-red-500 text-white";
const AMBER = "bg-amber-500 text-white";
const GREEN = "bg-emerald-600 text-white";

// Prestasi 1 - 10: 1 - 4 merah, 5 - 7 kuning, 8 - 10 hijau
const prestasiColor = (n) => (n <= 4 ? RED : n <= 7 ? AMBER : GREEN);

export function PrestasiPicker({ value, onChange, disabled }) {
  return (
    <div className="w-72">
      <ScoreBar
        value={value}
        max={10}
        onChange={onChange}
        disabled={disabled}
        colorFor={prestasiColor}
        label="Skor 1 - 10"
        showNumbers
      />
    </div>
  );
}

// Pedoman Evaluasi Perilaku: 0 - 10 Kurang, 11 - 20 Cukup, 21 - 30 Bagus
export const PERILAKU_LEVELS = [
  { label: "Kurang", min: 0, max: 10 },
  { label: "Cukup", min: 11, max: 20 },
  { label: "Bagus", min: 21, max: 30 },
];
const perilakuColor = (n) => (n <= 10 ? RED : n <= 20 ? AMBER : GREEN);

export function perilakuLevel(value) {
  const n = Number(value) || 0;
  if (n <= 0) return null; // 0 = belum dinilai
  return PERILAKU_LEVELS.find((level) => n >= level.min && n <= level.max) ?? null;
}

export function PerilakuPicker({ value, onChange, disabled }) {
  const current = Number(value) || 0;
  const level = perilakuLevel(current);
  return (
    <div className="flex w-96 items-center gap-3">
      <div className="flex-1">
        <ScoreBar value={current} max={30} onChange={onChange} disabled={disabled} colorFor={perilakuColor} label="Nilai 0 - 30" />
        <div className="mt-0.5 grid grid-cols-3 text-center text-[11px] text-gray-500">
          <span>Kurang (1-10)</span>
          <span>Cukup (11-20)</span>
          <span>Bagus (21-30)</span>
        </div>
      </div>
      <div className="w-14 text-right">
        <div className="text-base font-semibold tabular-nums">{current}</div>
        <div className="text-[11px] text-gray-500">{level ? level.label : "—"}</div>
      </div>
    </div>
  );
}
