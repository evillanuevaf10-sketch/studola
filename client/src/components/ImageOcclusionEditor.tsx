/**
 * ImageOcclusionEditor
 *
 * Allows the user to:
 * 1. Upload a base image (drag-and-drop or click)
 * 2. Draw rectangular occlusion boxes over the image by clicking and dragging
 * 3. Label each box with a short text label
 * 4. Delete boxes by clicking the × button that appears on hover
 *
 * All coordinates are stored as percentages (0–100) relative to the image
 * dimensions so they are resolution-independent.
 *
 * The component is controlled: the parent passes `value` (OcclusionData | null)
 * and receives updates via `onChange`.
 */

import React, { useCallback, useRef, useState } from "react";
import { X, Plus, MousePointer, ImageIcon, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { trpc } from "@/lib/trpc";
import type { OcclusionBox, OcclusionData } from "../../../shared/types";

// ─── Types ────────────────────────────────────────────────────────────────────

interface DrawState {
  startX: number; // % relative to image
  startY: number;
  currentX: number;
  currentY: number;
}

interface Props {
  value: OcclusionData | null;
  onChange: (data: OcclusionData | null) => void;
  /** Optional: disable editing (view-only) */
  readOnly?: boolean;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function clamp(v: number, min = 0, max = 100) {
  return Math.max(min, Math.min(max, v));
}

function rectFromDraw(draw: DrawState): { x: number; y: number; width: number; height: number } {
  const x = Math.min(draw.startX, draw.currentX);
  const y = Math.min(draw.startY, draw.currentY);
  const width = Math.abs(draw.currentX - draw.startX);
  const height = Math.abs(draw.currentY - draw.startY);
  return { x, y, width, height };
}

function generateBoxId() {
  return `box-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function ImageOcclusionEditor({ value, onChange, readOnly = false }: Props) {
  const imageContainerRef = useRef<HTMLDivElement>(null);
  const [drawState, setDrawState] = useState<DrawState | null>(null);
  const [mode, setMode] = useState<"draw" | "select">("draw");
  const [selectedBoxId, setSelectedBoxId] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const uploadImage = trpc.customDecks.uploadImage.useMutation();

  // ── Image Upload ────────────────────────────────────────────────────────────

  const handleFileSelect = useCallback(async (file: File) => {
    if (!file.type.startsWith("image/")) {
      setUploadError("Please select an image file (PNG, JPG, WebP, etc.)");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setUploadError("Image must be smaller than 10 MB");
      return;
    }
    setUploadError(null);
    setUploading(true);
    try {
      const reader = new FileReader();
      const base64 = await new Promise<string>((resolve, reject) => {
        reader.onload = () => resolve((reader.result as string).split(",")[1]);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      const { url } = await uploadImage.mutateAsync({ base64, mimeType: file.type, side: "front" });
      onChange({ imageUrl: url, boxes: value?.boxes ?? [] });
    } catch {
      setUploadError("Upload failed. Please try again.");
    } finally {
      setUploading(false);
    }
  }, [uploadImage, onChange, value]);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (file) handleFileSelect(file);
  }, [handleFileSelect]);

  // ── Box Drawing ─────────────────────────────────────────────────────────────

  function getRelativePercent(e: React.MouseEvent): { x: number; y: number } {
    const rect = imageContainerRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return {
      x: clamp(((e.clientX - rect.left) / rect.width) * 100),
      y: clamp(((e.clientY - rect.top) / rect.height) * 100),
    };
  }

  function handleMouseDown(e: React.MouseEvent) {
    if (readOnly || mode !== "draw" || !value?.imageUrl) return;
    e.preventDefault();
    const { x, y } = getRelativePercent(e);
    setDrawState({ startX: x, startY: y, currentX: x, currentY: y });
    setSelectedBoxId(null);
  }

  function handleMouseMove(e: React.MouseEvent) {
    if (!drawState) return;
    const { x, y } = getRelativePercent(e);
    setDrawState((prev) => prev ? { ...prev, currentX: x, currentY: y } : null);
  }

  function handleMouseUp() {
    if (!drawState || !value) return;
    const { x, y, width, height } = rectFromDraw(drawState);
    // Ignore tiny accidental clicks (< 2% in either dimension)
    if (width < 2 || height < 2) {
      setDrawState(null);
      return;
    }
    const newBox: OcclusionBox = { id: generateBoxId(), label: "", x, y, width, height };
    onChange({ ...value, boxes: [...value.boxes, newBox] });
    setSelectedBoxId(newBox.id);
    setDrawState(null);
  }

  // ── Box Management ──────────────────────────────────────────────────────────

  function updateLabel(id: string, label: string) {
    if (!value) return;
    onChange({ ...value, boxes: value.boxes.map((b) => b.id === id ? { ...b, label } : b) });
  }

  function deleteBox(id: string) {
    if (!value) return;
    onChange({ ...value, boxes: value.boxes.filter((b) => b.id !== id) });
    if (selectedBoxId === id) setSelectedBoxId(null);
  }

  // ── Render ──────────────────────────────────────────────────────────────────

  const hasImage = Boolean(value?.imageUrl);
  const boxes = value?.boxes ?? [];
  const inProgressRect = drawState ? rectFromDraw(drawState) : null;

  return (
    <div className="flex flex-col gap-4">
      {/* Toolbar */}
      {hasImage && !readOnly && (
        <div className="flex items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant={mode === "draw" ? "default" : "outline"}
            onClick={() => setMode("draw")}
            className="gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            Draw Box
          </Button>
          <Button
            type="button"
            size="sm"
            variant={mode === "select" ? "default" : "outline"}
            onClick={() => setMode("select")}
            className="gap-1.5"
          >
            <MousePointer className="w-3.5 h-3.5" />
            Select
          </Button>
          <span className="text-sm text-muted-foreground ml-2">
            {boxes.length} box{boxes.length !== 1 ? "es" : ""}
          </span>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="ml-auto text-sm text-muted-foreground"
            onClick={() => fileInputRef.current?.click()}
          >
            Change Image
          </Button>
        </div>
      )}

      {/* Image Canvas */}
      <div
        ref={imageContainerRef}
        className={[
          "relative w-full rounded-xl studola-card overflow-hidden border border-border select-none",
          !hasImage ? "min-h-[200px] flex items-center justify-center bg-muted/30 cursor-pointer hover:bg-muted/50 transition-colors" : "",
          hasImage && mode === "draw" && !readOnly ? "cursor-crosshair" : "",
          hasImage && mode === "select" && !readOnly ? "cursor-default" : "",
        ].join(" ")}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onDrop={handleDrop}
        onDragOver={(e) => e.preventDefault()}
        onClick={!hasImage ? () => fileInputRef.current?.click() : undefined}
      >
        {!hasImage && (
          <div className="flex flex-col items-center gap-3 p-8 text-center">
            {uploading ? (
              <Loader2 className="w-8 h-8 text-primary animate-spin" />
            ) : (
              <>
                <ImageIcon className="w-10 h-10 text-muted-foreground" />
                <div>
                  <p className="font-medium text-foreground">Click or drag an image here</p>
                  <p className="text-sm text-muted-foreground mt-1">PNG, JPG, WebP — max 10 MB</p>
                </div>
              </>
            )}
          </div>
        )}

        {hasImage && (
          <>
            {/* Base image */}
            <img
              src={value!.imageUrl}
              alt="Occlusion base"
              className="w-full h-auto block pointer-events-none"
              draggable={false}
            />

            {/* Existing boxes */}
            {boxes.map((box) => (
              <OcclusionBoxOverlay
                key={box.id}
                box={box}
                selected={selectedBoxId === box.id}
                readOnly={readOnly}
                onSelect={() => { if (mode === "select") setSelectedBoxId(box.id); }}
                onDelete={() => deleteBox(box.id)}
              />
            ))}

            {/* In-progress drawing box */}
            {inProgressRect && inProgressRect.width > 0 && inProgressRect.height > 0 && (
              <div
                className="absolute border-2 border-dashed border-primary bg-primary/20 pointer-events-none"
                style={{
                  left: `${inProgressRect.x}%`,
                  top: `${inProgressRect.y}%`,
                  width: `${inProgressRect.width}%`,
                  height: `${inProgressRect.height}%`,
                }}
              />
            )}
          </>
        )}
      </div>

      {/* Upload error */}
      {uploadError && (
        <p className="text-sm text-destructive">{uploadError}</p>
      )}

      {/* Hidden file input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleFileSelect(file);
          e.target.value = "";
        }}
      />

      {/* Label editor for selected box */}
      {selectedBoxId && !readOnly && (() => {
        const box = boxes.find((b) => b.id === selectedBoxId);
        if (!box) return null;
        return (
          <div className="flex items-center gap-2 p-3 rounded-lg border border-border bg-muted/30">
            <div
              className="w-4 h-4 rounded-sm shrink-0 bg-amber-400/80 border border-amber-500"
            />
            <span className="text-sm text-muted-foreground shrink-0">Label:</span>
            <Input
              autoFocus
              value={box.label}
              onChange={(e) => updateLabel(box.id, e.target.value)}
              placeholder="e.g. Mitral Valve"
              className="h-7 text-sm"
              onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }}
            />
            <Button
              type="button"
              size="icon"
              variant="ghost"
              className="h-7 w-7 shrink-0 text-destructive hover:text-destructive"
              onClick={() => deleteBox(box.id)}
            >
              <X className="w-3.5 h-3.5" />
            </Button>
          </div>
        );
      })()}

      {/* Box list (when no box selected) */}
      {!selectedBoxId && boxes.length > 0 && !readOnly && (
        <div className="flex flex-col gap-1.5">
          <p className="text-sm text-muted-foreground font-medium">Boxes — click a box on the image to edit its label</p>
          <div className="flex flex-col gap-1">
            {boxes.map((box, i) => (
              <div
                key={box.id}
                className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-border bg-card text-sm cursor-pointer hover:bg-muted/30 transition-colors"
                onClick={() => { setMode("select"); setSelectedBoxId(box.id); }}
              >
                <span className="text-muted-foreground text-sm w-5 shrink-0">{i + 1}.</span>
                <span className={box.label ? "text-foreground" : "text-muted-foreground italic"}>
                  {box.label || "Unlabelled"}
                </span>
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  className="h-5 w-5 ml-auto text-muted-foreground hover:text-destructive"
                  onClick={(e) => { e.stopPropagation(); deleteBox(box.id); }}
                >
                  <X className="w-3 h-3" />
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── OcclusionBoxOverlay ──────────────────────────────────────────────────────

interface BoxOverlayProps {
  box: OcclusionBox;
  selected: boolean;
  readOnly: boolean;
  onSelect: () => void;
  onDelete: () => void;
}

function OcclusionBoxOverlay({ box, selected, readOnly, onSelect, onDelete }: BoxOverlayProps) {
  const [hovered, setHovered] = useState(false);

  return (
    <div
      className={[
        "absolute group",
        selected
          ? "border-2 border-primary bg-amber-400/40 ring-2 ring-primary/30"
          : "border-2 border-amber-400 bg-amber-400/30 hover:bg-amber-400/50",
        "transition-colors",
        readOnly ? "" : "cursor-pointer",
      ].join(" ")}
      style={{
        left: `${box.x}%`,
        top: `${box.y}%`,
        width: `${box.width}%`,
        height: `${box.height}%`,
      }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onMouseDown={(e) => { e.stopPropagation(); onSelect(); }}
    >
      {/* Delete button */}
      {!readOnly && (hovered || selected) && (
        <button
          type="button"
          className="absolute -top-2.5 -right-2.5 w-5 h-5 rounded-full bg-destructive text-white flex items-center justify-center shadow-sm hover:bg-destructive/80 transition-colors z-10"
          onMouseDown={(e) => { e.stopPropagation(); onDelete(); }}
        >
          <X className="w-3 h-3" />
        </button>
      )}
      {/* Label preview */}
      {box.label && (
        <span className="absolute bottom-0.5 left-0.5 right-0.5 text-[10px] font-semibold text-amber-900 dark:text-amber-100 bg-amber-200/80 rounded px-0.5 truncate leading-tight">
          {box.label}
        </span>
      )}
    </div>
  );
}
