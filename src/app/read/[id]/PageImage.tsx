"use client";

import { useEffect, useRef } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";

// Draws a PDF page as a picture, for pages that have no text (scans, images).
export function PageImage({ doc, page }: { doc: PDFDocumentProxy; page: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let cancelled = false;
    let task: { cancel: () => void } | null = null;
    doc.getPage(page).then((p) => {
      const canvas = canvasRef.current;
      if (cancelled || !canvas) return;
      const width = canvas.parentElement?.clientWidth || 600;
      const base = p.getViewport({ scale: 1 });
      const scale = (width / base.width) * Math.min(window.devicePixelRatio || 1, 2);
      const viewport = p.getViewport({ scale });
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      task = p.render({ canvas, viewport });
    });
    return () => {
      cancelled = true;
      task?.cancel();
    };
  }, [doc, page]);

  return <canvas ref={canvasRef} className="h-auto w-full rounded-lg border border-line bg-white" />;
}
