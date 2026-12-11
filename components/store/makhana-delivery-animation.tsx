"use client";

import { useEffect, useRef, useState } from "react";

export function MakhanaDeliveryAnimation() {
  const trackRef = useRef<HTMLDivElement>(null);
  const hasStartedRef = useRef(false);
  const [started, setStarted] = useState(false);

  useEffect(() => {
    const node = trackRef.current;
    if (!node || hasStartedRef.current) return;

    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && !hasStartedRef.current) {
        hasStartedRef.current = true;
        setStarted(true);
        observer.disconnect();
      }
    }, { threshold: 0.15, rootMargin: "0px 0px -8% 0px" });

    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <div className="makhana-delivery-track" ref={trackRef} aria-label="POKHAR’S delivery rider animation">
      <div className={`makhana-delivery-rider${started ? " is-moving" : ""}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="makhana-rider-body" src="/images/pokhars-delivery-rider-transparent.png" alt="POKHAR’S delivery rider on a scooter" />
        <span className="makhana-rider-wheel-cover makhana-rider-wheel-cover-rear" aria-hidden="true" />
        <span className="makhana-rider-wheel-cover makhana-rider-wheel-cover-front" aria-hidden="true" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="makhana-rider-wheel makhana-rider-wheel-rear" src="/images/pokhars-rear-wheel.png" alt="" aria-hidden="true" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="makhana-rider-wheel makhana-rider-wheel-front" src="/images/pokhars-front-wheel.png" alt="" aria-hidden="true" />
      </div>
    </div>
  );
}
