"use client";

import { useEffect, useRef, useState } from "react";

export function MakhanaDeliveryAnimation() {
  const trackRef = useRef<HTMLDivElement>(null);
  const [started, setStarted] = useState(false);

  useEffect(() => {
    const node = trackRef.current;
    if (!node) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && !started) {
        setStarted(true);
        observer.disconnect();
      }
    }, { threshold: 0.2 });
    observer.observe(node);
    return () => observer.disconnect();
  }, [started]);

  return (
    <div className="makhana-delivery-track" ref={trackRef} aria-label="POKHAR’S delivery rider animation">
      <div className={`makhana-delivery-rider${started ? " is-moving" : ""}`}>
        <img className="makhana-rider-body" src="/images/pokhars-delivery-rider-transparent.png" alt="POKHAR’S delivery rider on a scooter" />
        <img className="makhana-rider-wheel makhana-rider-wheel-rear" src="/images/pokhars-rear-wheel.png" alt="" />
        <img className="makhana-rider-wheel makhana-rider-wheel-front" src="/images/pokhars-front-wheel.png" alt="" />
      </div>
    </div>
  );
}
