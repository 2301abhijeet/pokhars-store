"use client";

import { useEffect, useRef, useState } from "react";

export function MakhanaDeliveryAnimation() {
  const trackRef = useRef<HTMLDivElement>(null);
  const hasStartedRef = useRef(false);
  const [started, setStarted] = useState(false);

  useEffect(() => {
    const node = trackRef.current;
    if (!node) return;

    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && !hasStartedRef.current) {
        hasStartedRef.current = true;
        setStarted(true);
        observer.disconnect();
      }
    }, { threshold: 0.2 });

    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <div className="makhana-delivery-track" ref={trackRef} aria-label="POKHAR’S delivery rider animation">
      <div className={`makhana-delivery-rider${started ? " is-moving" : ""}`}>
        <svg className="makhana-rider-mask-defs" width="1" height="1" viewBox="0 0 1 1" aria-hidden="true" focusable="false">
          <defs>
            <mask id="makhana-rider-wheel-cutouts" maskUnits="objectBoundingBox" maskContentUnits="objectBoundingBox" x="0" y="0" width="1" height="1">
              <rect x="0" y="0" width="1" height="1" fill="white" />
              <circle cx="0.23" cy="0.78" r="0.145" fill="black" />
              <circle cx="0.84" cy="0.78" r="0.145" fill="black" />
            </mask>
          </defs>
        </svg>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="makhana-rider-body" src="/images/pokhars-delivery-rider-transparent.png" alt="POKHAR’S delivery rider on a scooter" />
        {/* Wheels sit behind the scooter body and show through the two transparent wheel cut-outs. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <span className="makhana-rider-wheel makhana-rider-wheel-rear" aria-hidden="true"><img src="/images/pokhars-rear-wheel.png" alt="" /></span>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <span className="makhana-rider-wheel makhana-rider-wheel-front" aria-hidden="true"><img src="/images/pokhars-front-wheel.png" alt="" /></span>
      </div>
    </div>
  );
}
