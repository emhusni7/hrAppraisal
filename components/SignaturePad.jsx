"use client";

import { useEffect, useRef } from "react";

// Kotak tanda tangan (mouse / jari / stylus). Nilai: gambar PNG sebagai data URL, "" = kosong.
const WIDTH = 600;
const HEIGHT = 220;

export default function SignaturePad({ value, onChange, disabled }) {
  const canvasRef = useRef(null);
  const drawing = useRef(false);
  const emitted = useRef(null); // nilai terakhir dari kotak ini sendiri (tidak perlu digambar ulang)

  // Gambar ulang hanya bila nilai berubah dari luar (data awal, Buang, Hapus)
  useEffect(() => {
    if (value === emitted.current) return;
    emitted.current = value;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (!value) return;
    const img = new Image();
    img.onload = () => ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    img.src = value;
  }, [value]);

  function point(e) {
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    return [
      ((e.clientX - rect.left) * canvas.width) / rect.width,
      ((e.clientY - rect.top) * canvas.height) / rect.height,
    ];
  }

  function start(e) {
    if (disabled) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const ctx = canvasRef.current.getContext("2d");
    ctx.lineWidth = 2.5;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#111827";
    const [x, y] = point(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 0.01, y); // titik saat hanya diklik
    ctx.stroke();
    drawing.current = true;
  }

  function move(e) {
    if (!drawing.current) return;
    const ctx = canvasRef.current.getContext("2d");
    const [x, y] = point(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  }

  function end() {
    if (!drawing.current) return;
    drawing.current = false;
    const data = canvasRef.current.toDataURL("image/png");
    emitted.current = data;
    onChange(data);
  }

  function clear() {
    const canvas = canvasRef.current;
    canvas.getContext("2d").clearRect(0, 0, canvas.width, canvas.height);
    emitted.current = "";
    onChange("");
  }

  return (
    <div>
      <canvas
        ref={canvasRef}
        width={WIDTH}
        height={HEIGHT}
        aria-label="Kotak tanda tangan"
        className={`block w-full rounded-md border border-dashed bg-white ${
          disabled ? "border-gray-200" : "cursor-crosshair border-gray-400"
        }`}
        style={{ touchAction: "none", aspectRatio: `${WIDTH} / ${HEIGHT}` }}
        onPointerDown={start}
        onPointerMove={move}
        onPointerUp={end}
        onPointerCancel={end}
      />
      {!disabled && (
        <div className="mt-2 flex justify-end">
          <button type="button" className="btn-secondary" onClick={clear} disabled={!value}>
            Hapus Tanda Tangan
          </button>
        </div>
      )}
    </div>
  );
}
