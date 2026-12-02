"use client";
import { useRef, useState } from "react";

interface Props {
  listingId: number;
  slot: string;
  label: string;
  targetAspect: number; // width / height
  initialCroppedUrl?: string | null;
}

interface UploadResult {
  originalUrl: string;
  croppedUrl: string;
  imageWidth: number;
  imageHeight: number;
  cropBox: { x: number; y: number; width: number; height: number };
}

const DISPLAY_MAX_WIDTH = 480;

export default function PhotoSlotEditor({ listingId, slot, label, targetAspect, initialCroppedUrl }: Props) {
  const [croppedUrl, setCroppedUrl] = useState<string | null>(initialCroppedUrl ?? null);
  const [uploadResult, setUploadResult] = useState<UploadResult | null>(null);
  const [adjusting, setAdjusting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Crop box state, in DISPLAY pixel coordinates (scaled-down image).
  const [box, setBox] = useState({ x: 0, y: 0, width: 0, height: 0 });
  const dragState = useRef<{ startX: number; startY: number; boxX: number; boxY: number } | null>(null);
  const imgRef = useRef<HTMLImageElement>(null);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError("");
    const form = new FormData();
    form.append("file", file);
    form.append("slot", slot);
    const res = await fetch(`/api/listings/${listingId}/photos`, { method: "POST", body: form });
    setUploading(false);
    if (!res.ok) {
      setError("Upload failed. Try a different photo.");
      return;
    }
    const data: UploadResult = await res.json();
    setUploadResult(data);
    setCroppedUrl(data.croppedUrl);
    setAdjusting(false);
  }

  function startAdjusting() {
    if (!uploadResult) return;
    const displayScale = Math.min(1, DISPLAY_MAX_WIDTH / uploadResult.imageWidth);
    setBox({
      x: uploadResult.cropBox.x * displayScale,
      y: uploadResult.cropBox.y * displayScale,
      width: uploadResult.cropBox.width * displayScale,
      height: uploadResult.cropBox.height * displayScale,
    });
    setAdjusting(true);
  }

  function onPointerDown(e: React.PointerEvent) {
    (e.target as Element).setPointerCapture(e.pointerId);
    dragState.current = { startX: e.clientX, startY: e.clientY, boxX: box.x, boxY: box.y };
  }

  function onPointerMove(e: React.PointerEvent) {
    if (!dragState.current || !uploadResult) return;
    const displayScale = Math.min(1, DISPLAY_MAX_WIDTH / uploadResult.imageWidth);
    const dispW = uploadResult.imageWidth * displayScale;
    const dispH = uploadResult.imageHeight * displayScale;
    const dx = e.clientX - dragState.current.startX;
    const dy = e.clientY - dragState.current.startY;
    let nx = dragState.current.boxX + dx;
    let ny = dragState.current.boxY + dy;
    nx = Math.max(0, Math.min(nx, dispW - box.width));
    ny = Math.max(0, Math.min(ny, dispH - box.height));
    setBox((b) => ({ ...b, x: nx, y: ny }));
  }

  function onPointerUp() {
    dragState.current = null;
  }

  function changeZoom(e: React.ChangeEvent<HTMLInputElement>) {
    if (!uploadResult) return;
    const displayScale = Math.min(1, DISPLAY_MAX_WIDTH / uploadResult.imageWidth);
    const dispW = uploadResult.imageWidth * displayScale;
    const dispH = uploadResult.imageHeight * displayScale;

    // Slider 0..100: 100 = full available size at this aspect, 10 = smallest reasonable crop.
    const pct = Number(e.target.value) / 100;
    const maxWidthByW = dispW;
    const maxWidthByH = dispH * targetAspect;
    const maxWidth = Math.min(maxWidthByW, maxWidthByH);
    const minWidth = maxWidth * 0.3;
    const newWidth = minWidth + (maxWidth - minWidth) * pct;
    const newHeight = newWidth / targetAspect;

    // Keep the box centered on its current center point.
    const cx = box.x + box.width / 2;
    const cy = box.y + box.height / 2;
    let nx = cx - newWidth / 2;
    let ny = cy - newHeight / 2;
    nx = Math.max(0, Math.min(nx, dispW - newWidth));
    ny = Math.max(0, Math.min(ny, dispH - newHeight));

    setBox({ x: nx, y: ny, width: newWidth, height: newHeight });
  }

  async function saveAdjustedCrop() {
    if (!uploadResult) return;
    const displayScale = Math.min(1, DISPLAY_MAX_WIDTH / uploadResult.imageWidth);
    const originalBox = {
      x: box.x / displayScale,
      y: box.y / displayScale,
      width: box.width / displayScale,
      height: box.height / displayScale,
    };
    const res = await fetch(`/api/listings/${listingId}/photos/${slot}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(originalBox),
    });
    if (res.ok) {
      const data = await res.json();
      setCroppedUrl(data.croppedUrl);
      setAdjusting(false);
    } else {
      setError("Couldn't save that crop. Try again.");
    }
  }

  const displayScale = uploadResult ? Math.min(1, DISPLAY_MAX_WIDTH / uploadResult.imageWidth) : 1;

  return (
    <div className="border border-gray-200 rounded-lg p-3">
      <p className="text-xs font-semibold text-gray-600 mb-2">{label}</p>

      {!adjusting && (
        <>
          {croppedUrl ? (
            <img src={croppedUrl} alt={label} className="w-full rounded-md object-cover mb-2" style={{ aspectRatio: targetAspect }} />
          ) : (
            <div
              className="w-full rounded-md bg-gray-100 flex items-center justify-center text-gray-400 text-xs mb-2"
              style={{ aspectRatio: targetAspect }}
            >
              No photo yet
            </div>
          )}
          <div className="flex gap-2">
            <button
              onClick={() => fileInputRef.current?.click()}
              className="text-xs bg-[#012169] text-white rounded px-3 py-1.5 font-semibold"
              disabled={uploading}
            >
              {uploading ? "Uploading..." : croppedUrl ? "Replace photo" : "Upload photo"}
            </button>
            {uploadResult && (
              <button onClick={startAdjusting} className="text-xs border border-gray-300 rounded px-3 py-1.5">
                Adjust crop
              </button>
            )}
          </div>
          <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleFileChange} />
        </>
      )}

      {adjusting && uploadResult && (
        <div>
          <div
            className="relative select-none touch-none"
            style={{ width: uploadResult.imageWidth * displayScale, height: uploadResult.imageHeight * displayScale }}
          >
            <img
              ref={imgRef}
              src={uploadResult.originalUrl}
              alt="Original"
              draggable={false}
              className="absolute top-0 left-0"
              style={{ width: uploadResult.imageWidth * displayScale, height: uploadResult.imageHeight * displayScale }}
            />
            {/* Dim everything outside the crop box */}
            <div className="absolute inset-0 bg-black/40 pointer-events-none" />
            <div
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              className="absolute border-2 border-white shadow-[0_0_0_9999px_rgba(0,0,0,0.0)] cursor-move"
              style={{
                left: box.x,
                top: box.y,
                width: box.width,
                height: box.height,
                backgroundImage: `url(${uploadResult.originalUrl})`,
                backgroundPosition: `-${box.x}px -${box.y}px`,
                backgroundSize: `${uploadResult.imageWidth * displayScale}px ${uploadResult.imageHeight * displayScale}px`,
              }}
            />
          </div>
          <div className="flex items-center gap-2 mt-2">
            <span className="text-[10px] text-gray-500">Zoom</span>
            <input type="range" min={0} max={100} defaultValue={70} onChange={changeZoom} className="flex-1" />
          </div>
          <p className="text-[10px] text-gray-400 mt-1">Drag the box to reposition. Use the slider to zoom in/out.</p>
          <div className="flex gap-2 mt-2">
            <button onClick={saveAdjustedCrop} className="text-xs bg-[#012169] text-white rounded px-3 py-1.5 font-semibold">
              Save crop
            </button>
            <button onClick={() => setAdjusting(false)} className="text-xs border border-gray-300 rounded px-3 py-1.5">
              Cancel
            </button>
          </div>
        </div>
      )}

      {error && <p className="text-xs text-red-600 mt-2">{error}</p>}
    </div>
  );
}
