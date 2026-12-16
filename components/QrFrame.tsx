"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";

export function QrFrame({ value }: { value: string }) {
  const [svg, setSvg] = useState("");

  useEffect(() => {
    let alive = true;
    QRCode.toString(value, {
      type: "svg",
      margin: 2,
      errorCorrectionLevel: "M",
      color: { dark: "#121417", light: "#ffffff" },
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
    <div className="relative mx-auto aspect-square w-full max-w-[164px] overflow-hidden rounded-xl border border-line bg-white p-2 shadow-[var(--shadow)]">
      <div className="relative h-full w-full [&>svg]:h-full [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: svg }} />
    </div>
  );
}
