"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";

export function QrFrame({ value }: { value: string }) {
  const [svg, setSvg] = useState("");

  useEffect(() => {
    let alive = true;
    QRCode.toString(value, {
      type: "svg",
      margin: 4,
      errorCorrectionLevel: "M",
      color: { dark: "#121211", light: "#F0EDE6" },
    })
      .then((out) => {
        if (alive) setSvg(out);
      })
      .catch(() => {
        if (alive) setSvg("");
      });
    return () => {
      alive = false;
    };
  }, [value]);

  return (
    <div className="relative mx-auto aspect-square w-full max-w-[144px]">
      <div className="absolute inset-0 bg-[var(--qr-light)]" />
      <div className="relative h-full w-full [&>svg]:h-full [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: svg }} />
      <Bracket className="left-0 top-0 border-l border-t" />
      <Bracket className="right-0 top-0 border-r border-t" />
      <Bracket className="bottom-0 left-0 border-b border-l" />
      <Bracket className="bottom-0 right-0 border-b border-r" />
    </div>
  );
}

function Bracket({ className }: { className: string }) {
  return <span aria-hidden="true" className={`pointer-events-none absolute h-[10px] w-[10px] border-line-strong ${className}`} />;
}
