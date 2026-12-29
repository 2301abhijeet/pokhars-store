"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";

export type CommunityMediaItem = {
  src: string;
  type?: "image" | "video";
  alt?: string;
};

type Props = {
  media: CommunityMediaItem[];
  title?: string;
  note?: string;
  mediaLabel?: string;
};

function isVideo(item: CommunityMediaItem) {
  return item.type === "video" || /\.(mp4|webm|mov|m4v)(\?.*)?$/i.test(item.src);
}

export function CommunityMediaGallery({ media, title = "Customer photos and videos", note, mediaLabel, uploadHref }: Props) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const slide = (direction: "next" | "previous") => {
    const track = trackRef.current;
    if (!track) return;
    const card = track.querySelector<HTMLElement>(".product-community-media-card");
    const distance = card ? card.getBoundingClientRect().width + 14 : track.clientWidth;
    track.scrollBy({ left: direction === "next" ? distance : -distance, behavior: "smooth" });
  };

  useEffect(() => {
    if (activeIndex === null) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setActiveIndex(null);
      if (event.key === "ArrowRight") setActiveIndex((index) => index === null ? null : (index + 1) % media.length);
      if (event.key === "ArrowLeft") setActiveIndex((index) => index === null ? null : (index - 1 + media.length) % media.length);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [activeIndex, media.length]);

  const active = activeIndex === null ? null : media[activeIndex];

  return (
    <>
      <section className="product-detail-community-media" aria-labelledby="product-community-media-title">
        <div className="product-community-media-heading">
          <h2 id="product-community-media-title">{title}</h2>
          <button type="button" className="product-community-see-all" onClick={() => setExpanded((value) => !value)}>
            {expanded ? "Show less" : "See all"} <span aria-hidden="true">›</span>
          </button>
        </div>
        {media.length > 0 ? (
          <>
            <div className={expanded ? "product-community-media-grid is-expanded" : "product-community-media-carousel"}>
              {!expanded && <button className="product-community-media-arrow is-left" type="button" aria-label="Previous customer photos and videos" onClick={() => slide("previous")}>‹</button>}
              <div className="product-community-media-track" ref={trackRef}>
                {media.map((item, index) => (
                  <button
                    className="product-community-media-card"
                    key={item.src + "-" + index}
                    type="button"
                    onClick={() => setActiveIndex(index)}
                    aria-label={"Open " + (isVideo(item) ? "video " : "image ") + (index + 1) + " in full screen"}
                  >
                    {isVideo(item) ? (
                      <video src={item.src} muted playsInline preload="metadata" />
                    ) : (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img src={item.src} alt={item.alt || "POKHAR’S gallery preview " + (index + 1)} loading="lazy" />
                    )}
                    {isVideo(item) && <span className="product-community-video-play" aria-hidden="true">▶</span>}
                    <span className="product-community-media-label">{mediaLabel || "POKHARS product preview"}</span>
                  </button>
                ))}
              </div>
              {!expanded && <button className="product-community-media-arrow is-right" type="button" aria-label="Next customer photos and videos" onClick={() => slide("next")}>›</button>}
            </div>
            <p className="product-community-media-note">{note || "Sample product images shown for preview. Customer-submitted photos and videos can appear here once available."}</p>\n            {uploadHref && <p className="product-community-upload-guidance">Signed-in customers can share up to 4 files: JPG, PNG or WebP photos (max 15 MB each), and MP4, WebM or MOV videos (max 80 MB each). Submissions appear after review approval.</p>}
          </>
        ) : (
          <p className="product-community-media-empty">Customer photos and videos will appear here soon.</p>\n          {uploadHref && <p className="product-community-upload-guidance">Signed-in customers can share up to 4 files: JPG, PNG or WebP photos (max 15 MB each), and MP4, WebM or MOV videos (max 80 MB each). Submissions appear after review approval.</p>}
        )}
      </section>

      {active && activeIndex !== null && (
        <div className="community-media-lightbox" role="dialog" aria-modal="true" aria-label="Full-screen customer media" onClick={() => setActiveIndex(null)}>
          <button className="community-media-lightbox-close" type="button" aria-label="Close full-screen viewer" onClick={() => setActiveIndex(null)}>×</button>
          {media.length > 1 && (
            <>
              <button className="community-media-lightbox-arrow is-left" type="button" aria-label="Previous media" onClick={(event) => { event.stopPropagation(); setActiveIndex((activeIndex - 1 + media.length) % media.length); }}>‹</button>
              <button className="community-media-lightbox-arrow is-right" type="button" aria-label="Next media" onClick={(event) => { event.stopPropagation(); setActiveIndex((activeIndex + 1) % media.length); }}>›</button>
            </>
          )}
          <div className="community-media-lightbox-content" onClick={(event) => event.stopPropagation()}>
            {isVideo(active) ? (
              <video key={active.src} src={active.src} controls autoPlay playsInline />
            ) : (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img src={active.src} alt={active.alt || "Full-size POKHAR’S gallery preview"} />
            )}
            <span>{activeIndex + 1} / {media.length}</span>
          </div>
        </div>
      )}
    </>
  );
}
