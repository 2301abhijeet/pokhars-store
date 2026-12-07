"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";

type SequenceDefinition = {
  name: string;
  count: number;
  template: string;
};

const SEQUENCES: SequenceDefinition[] = [
  {
    name: "The ponds",
    count: 201,
    template: process.env.NEXT_PUBLIC_POKHARS_HERO_S1_TEMPLATE ?? "",
  },
  {
    name: "The harvest",
    count: 199,
    template: process.env.NEXT_PUBLIC_POKHARS_HERO_S2_TEMPLATE ?? "",
  },
  {
    name: "The crunch",
    count: 73,
    template: process.env.NEXT_PUBLIC_POKHARS_HERO_S3_TEMPLATE ?? "",
  },
];

const TOTAL_FRAMES = SEQUENCES.reduce((total, sequence) => total + sequence.count, 0);
const CACHE_LIMIT = 52;

const CHAPTERS = [
  {
    kicker: "CHAPTER 01 · THE ROOTS",
    title: "A story rooted in Bihar.",
    copy: "Every POKHAR’S story begins with the land, the water and the people behind Bihar’s makhana.",
  },
  {
    kicker: "CHAPTER 02 · THE CRAFT",
    title: "Patience in every little detail.",
    copy: "A little care, a little craft and generations of know-how turn a harvest into something special.",
  },
  {
    kicker: "CHAPTER 03 · THE CRUNCH",
    title: "From our side of the map to yours.",
    copy: "A familiar taste, a fresh mood. Discover the POKHAR’S way to snack happy.",
  },
];

function frameUrl(index: number) {
  let remaining = index;

  for (const sequence of SEQUENCES) {
    if (remaining < sequence.count) {
      return sequence.template.replace("{frame}", String(remaining).padStart(3, "0"));
    }
    remaining -= sequence.count;
  }

  return "";
}

function chapterForFrame(index: number) {
  if (index < SEQUENCES[0].count) return 0;
  if (index < SEQUENCES[0].count + SEQUENCES[1].count) return 1;
  return 2;
}

export function ScrollSequenceHero() {
  const sectionRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const progressRef = useRef<HTMLSpanElement>(null);
  const imageCacheRef = useRef<Map<number, HTMLImageElement>>(new Map());
  const currentFrameRef = useRef(0);
  const activeChapterRef = useRef(0);
  const [activeChapter, setActiveChapter] = useState(0);
  const [isReady, setIsReady] = useState(false);

  const isConfigured = SEQUENCES.every(
    (sequence) => sequence.template.includes("{frame}"),
  );

  useEffect(() => {
    if (!isConfigured) return;

    const section = sectionRef.current;
    const canvas = canvasRef.current;
    if (!section || !canvas) return;

    const cache = imageCacheRef.current;
    let animationFrame = 0;
    let previousFrame = 0;

    const draw = (image: HTMLImageElement) => {
      const context = canvas.getContext("2d");
      if (!context || !image.naturalWidth || !image.naturalHeight) return;

      const bounds = canvas.getBoundingClientRect();
      const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
      const width = Math.max(1, Math.round(bounds.width * pixelRatio));
      const height = Math.max(1, Math.round(bounds.height * pixelRatio));

      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }

      context.fillStyle = "#681217";
      context.fillRect(0, 0, width, height);

      const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight);
      const drawWidth = image.naturalWidth * scale;
      const drawHeight = image.naturalHeight * scale;
      const offsetX = (width - drawWidth) / 2;
      const offsetY = (height - drawHeight) / 2;

      context.drawImage(image, offsetX, offsetY, drawWidth, drawHeight);
      setIsReady(true);
    };

    const remember = (index: number, image: HTMLImageElement) => {
      cache.delete(index);
      cache.set(index, image);

      while (cache.size > CACHE_LIMIT) {
        const oldestIndex = cache.keys().next().value;
        if (oldestIndex === undefined) break;
        cache.delete(oldestIndex);
      }
    };

    const loadFrame = (index: number) => {
      if (index < 0 || index >= TOTAL_FRAMES) return;

      const cached = cache.get(index);
      if (cached) {
        cache.delete(index);
        cache.set(index, cached);
        if (cached.complete && cached.naturalWidth && index === currentFrameRef.current) {
          draw(cached);
        }
        return;
      }

      const image = new Image();
      image.decoding = "async";
      remember(index, image);
      image.onload = () => {
        if (index === currentFrameRef.current) draw(image);
      };
      image.onerror = () => {
        cache.delete(index);
      };
      image.src = frameUrl(index);
    };

    const preloadAround = (index: number, direction: number) => {
      const ahead = window.innerWidth < 700 ? 7 : 14;
      loadFrame(index);

      // Keep a small buffer behind the current frame so reverse scrolling feels immediate.
      for (let offset = 1; offset <= 3; offset += 1) {
        loadFrame(index - direction * offset);
      }

      // Load in the direction the visitor is currently scrolling.
      for (let offset = 1; offset <= ahead; offset += 1) {
        loadFrame(index + direction * offset);
      }
    };

    const update = () => {
      animationFrame = 0;
      const bounds = section.getBoundingClientRect();
      const scrollableDistance = Math.max(1, section.offsetHeight - window.innerHeight);
      const progress = Math.min(1, Math.max(0, -bounds.top / scrollableDistance));
      const nextFrame = Math.min(
        TOTAL_FRAMES - 1,
        Math.max(0, Math.round(progress * (TOTAL_FRAMES - 1))),
      );

      currentFrameRef.current = nextFrame;

      if (progressRef.current) {
        progressRef.current.style.transform = `scaleX(${progress})`;
      }

      const nextChapter = chapterForFrame(nextFrame);
      if (nextChapter !== activeChapterRef.current) {
        activeChapterRef.current = nextChapter;
        setActiveChapter(nextChapter);
      }

      const direction = nextFrame >= previousFrame ? 1 : -1;
      previousFrame = nextFrame;
      preloadAround(nextFrame, direction);
    };

    const queueUpdate = () => {
      if (animationFrame) return;
      animationFrame = window.requestAnimationFrame(update);
    };

    const resizeObserver = new ResizeObserver(queueUpdate);
    resizeObserver.observe(section);
    window.addEventListener("scroll", queueUpdate, { passive: true });
    window.addEventListener("resize", queueUpdate);

    loadFrame(0);
    queueUpdate();

    return () => {
      window.removeEventListener("scroll", queueUpdate);
      window.removeEventListener("resize", queueUpdate);
      resizeObserver.disconnect();
      if (animationFrame) window.cancelAnimationFrame(animationFrame);
      cache.clear();
    };
  }, [isConfigured]);

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== "mouse" || !stageRef.current) return;

    const bounds = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - bounds.left) / bounds.width - 0.5;
    const y = (event.clientY - bounds.top) / bounds.height - 0.5;

    stageRef.current.style.setProperty("--pointer-x", String(x));
    stageRef.current.style.setProperty("--pointer-y", String(y));
  };

  const resetPointer = () => {
    stageRef.current?.style.setProperty("--pointer-x", "0");
    stageRef.current?.style.setProperty("--pointer-y", "0");
  };

  // Hide the section until the three ImageKit frame templates are configured.
  if (!isConfigured) return null;

  return (
    <section
      ref={sectionRef}
      className="pokhars-sequence-scroll"
      aria-label="The POKHAR’S story, told through a scroll-controlled film"
    >
      <div
        ref={stageRef}
        className={isReady ? "pokhars-sequence-stage is-ready" : "pokhars-sequence-stage"}
        onPointerMove={handlePointerMove}
        onPointerLeave={resetPointer}
      >
        <canvas
          ref={canvasRef}
          className="pokhars-sequence-canvas"
          aria-label="Cinematic POKHAR’S brand film"
          role="img"
        />

        <div className="pokhars-sequence-shade" aria-hidden="true" />
        <div className="pokhars-sequence-frame" aria-hidden="true" />

        <div className="pokhars-sequence-copy" aria-live="polite">
          <p className="pokhars-sequence-eyebrow">{CHAPTERS[activeChapter].kicker}</p>
          <h1>{CHAPTERS[activeChapter].title}</h1>
          <p className="pokhars-sequence-description">{CHAPTERS[activeChapter].copy}</p>
          <a className="pokhars-sequence-cta" href="#flavours">
            DISCOVER THE FLAVOURS <span>↗</span>
          </a>
        </div>

        <div className="pokhars-sequence-footer">
          <span className="pokhars-sequence-brand">POKHAR’S <i>·</i> A TASTE OF BIHAR</span>
          <span className="pokhars-sequence-scroll-cue"><b /> SCROLL TO EXPLORE</span>
          <span className="pokhars-sequence-count">0{activeChapter + 1} <i>/</i> 03</span>
        </div>

        <div className="pokhars-sequence-progress" aria-hidden="true">
          <span ref={progressRef} />
        </div>
      </div>
    </section>
  );
}
