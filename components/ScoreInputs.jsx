"use client";

import { useRef } from "react";

// Input nilai tanpa mengetik: bilah nilai (score bar).
// Klik sekali pada kotak = nilai itu; tekan lalu geser = nilai mengikuti posisi jari / mouse.
// Klik lagi pada nilai yang sama (tanpa geser) = kosongkan (0, belum dinilai).
// Keyboard: panah kiri / kanan (± step), Home / End, Delete = kosongkan.
// step: jarak antar nilai (mis. 2 = 2, 4, 6, 8, 10).

function ScoreBar({ value, max, step = 1, onChange, disabled, colorFor, label, showNumbers }) {
  const count = Math.floor(max / step);
  const barRef = useRef(null);
  const drag = useRef(null);
  const current = Math.max(0, Math.min(max, Number(value) || 0));

  function valueAt(clientX) {
    const rect = barRef.current.getBoundingClientRect();
    const ratio = (clientX - rect.left) / rect.width;
    return Math.min(count, Math.max(1, Math.floor(ratio * count) + 1)) * step;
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
      // nilai lama yang bukan kelipatan step dibulatkan ke kelipatan terdekat
      ArrowRight: (Math.floor(current / step) + 1) * step,
      ArrowUp: (Math.floor(current / step) + 1) * step,
      ArrowLeft: (Math.ceil(current / step) - 1) * step,
      ArrowDown: (Math.ceil(current / step) - 1) * step,
      Home: step,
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
      {Array.from({ length: count }, (_, i) => {
        const n = (i + 1) * step;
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

// Prestasi kelipatan 2 (2, 4, 6, 8, 10): 2 - 4 merah, 6 kuning, 8 - 10 hijau
const prestasiColor = (n) => (n <= 4 ? RED : n <= 7 ? AMBER : GREEN);

export function PrestasiPicker({ value, onChange, disabled }) {
  return (
    <div className="w-60">
      <ScoreBar
        value={value}
        max={10}
        step={2}
        onChange={onChange}
        disabled={disabled}
        colorFor={prestasiColor}
        label="Skor 2 - 10 (kelipatan 2)"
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
    <div className="flex w-80 items-center gap-3">
      <div className="flex-1">
        {/* Kelipatan 6: 6 = Kurang; 12, 18 = Cukup; 24, 30 = Bagus */}
        <ScoreBar
          value={current}
          max={30}
          step={6}
          onChange={onChange}
          disabled={disabled}
          colorFor={perilakuColor}
          label="Nilai 6 - 30 (kelipatan 6)"
          showNumbers
        />
        <div className="mt-0.5 grid grid-cols-5 text-center text-[11px] text-gray-500">
          <span>Kurang</span>
          <span className="col-span-2">Cukup</span>
          <span className="col-span-2">Bagus</span>
        </div>
      </div>
      <div className="w-14 text-right">
        <div className="text-base font-semibold tabular-nums">{current}</div>
        <div className="text-[11px] text-gray-500">{level ? level.label : "—"}</div>
      </div>
    </div>
  );
}
