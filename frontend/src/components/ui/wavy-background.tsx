"use client";
import { cn } from "@/lib/utils";
import React, { useEffect, useRef } from "react";
import { createNoise3D } from "simplex-noise";

export const WavyBackground = ({
  children,
  className,
  containerClassName,
  colors,
  waveWidth,
  backgroundFill,
  blur = 10,
  speed = "fast",
  waveOpacity = 0.7,
  ...props
}: {
  children?: any;
  className?: string;
  containerClassName?: string;
  colors?: string[];
  waveWidth?: number;
  backgroundFill?: string;
  blur?: number;
  speed?: "slow" | "fast";
  waveOpacity?: number;
  [key: string]: any;
}) => {
  const noise = createNoise3D();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const getSpeed = () => {
    switch (speed) {
      case "slow":
        return 0.0008;
      case "fast":
        return 0.0015;
      default:
        return 0.001;
    }
  };

  const waveColors = colors ?? [
    "#7caac2",
    "#2b6684",
    "#1a2328",
    "#4f8eaf",
    "#d9e9f6",
    "#0a3a52",
  ];

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;

    const isMobile = window.innerWidth < 768 || window.matchMedia("(pointer: coarse)").matches;
    // Use 0.5x buffer with smooth blur on mobile (avoids 0.2x pixelation while cutting blur pixels by 75%)
    const renderScale = isMobile ? 0.5 : 1;
    let displayW = containerRef.current?.clientWidth || window.innerWidth;
    let displayH = containerRef.current?.clientHeight || window.innerHeight;
    let w = (canvas.width = Math.max(1, Math.floor(displayW * renderScale)));
    let h = (canvas.height = Math.max(1, Math.floor(displayH * renderScale)));
    let nt = 0;
    let animationId: number;
    let isVisible = true;
    let lastFrameTime = 0;
    const minFrameInterval = isMobile ? 32 : 0;

    const mobileBlur = isMobile ? Math.min(blur, 8) : blur;
    canvas.style.filter = `blur(${mobileBlur}px)`;
    (canvas.style as any).webkitFilter = `blur(${mobileBlur}px)`;

    const drawWave = (n: number) => {
      if (!ctx) return;
      nt += getSpeed() * (isMobile ? 1.5 : 1);
      const baseLineWidth = (waveWidth || 45) * renderScale;
      const amplitude = 100 * renderScale;
      const step = isMobile ? 8 : 12;
      for (let i = 0; i < n; i++) {
        ctx.beginPath();
        ctx.lineWidth = baseLineWidth;
        ctx.strokeStyle = waveColors[i % waveColors.length];
        for (let x = 0; x < w + step; x += step) {
          const y = noise((x / renderScale) / 800, 0.3 * i, nt) * amplitude;
          ctx.lineTo(x, y + h * 0.5);
        }
        ctx.stroke();
        ctx.closePath();
      }
    };

    let delayTimer: number | undefined;
    let scrollPauseTimer: number | undefined;
    let isScrolling = false;

    const render = (now = 0) => {
      if (!ctx || !isVisible || isScrolling) return;
      animationId = requestAnimationFrame(render);
      if (minFrameInterval && now - lastFrameTime < minFrameInterval) return;
      lastFrameTime = now;

      if (backgroundFill) {
        ctx.fillStyle = backgroundFill;
        ctx.globalAlpha = waveOpacity || 0.5;
        ctx.fillRect(0, 0, w, h);
      } else {
        // Keep the canvas background transparent so the page background (#090a0f)
        // and global particles show through seamlessly without a black seam.
        ctx.clearRect(0, 0, w, h);
        ctx.globalAlpha = waveOpacity || 0.5;
      }
      drawWave(5);
    };

    const handleScroll = () => {
      if (!isMobile) return;
      if (!isScrolling) {
        isScrolling = true;
        cancelAnimationFrame(animationId);
      }
      if (scrollPauseTimer) clearTimeout(scrollPauseTimer);
      scrollPauseTimer = window.setTimeout(() => {
        isScrolling = false;
        if (isVisible && !document.hidden) render();
      }, 140);
    };

    if (isMobile) {
      window.addEventListener("scroll", handleScroll, { passive: true });
    }

    // Draw initial frame immediately, then on mobile defer the continuous loop
    // briefly so Hero text entrance runs without GPU contention.
    if (isMobile) {
      ctx.clearRect(0, 0, w, h);
      ctx.globalAlpha = waveOpacity || 0.5;
      drawWave(5);
      delayTimer = window.setTimeout(() => {
        if (isVisible) render();
      }, 450);
    } else {
      render();
    }

    const handleResize = () => {
      if (!canvas || !ctx) return;
      const nextW = containerRef.current?.clientWidth || window.innerWidth;
      const nextH = containerRef.current?.clientHeight || window.innerHeight;
      // Avoid resetting canvas buffer on small mobile address-bar height shifts while scrolling
      if (nextW !== displayW || Math.abs(nextH - displayH) > 80) {
        displayW = nextW;
        displayH = nextH;
        w = canvas.width = Math.max(1, Math.floor(displayW * renderScale));
        h = canvas.height = Math.max(1, Math.floor(displayH * renderScale));
      }
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        isVisible = false;
        cancelAnimationFrame(animationId);
      } else {
        isVisible = true;
        render();
      }
    };

    // Pause canvas animation loop when hero component is scrolled out of view
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          if (!isVisible) {
            isVisible = true;
            render();
          }
        } else {
          isVisible = false;
          cancelAnimationFrame(animationId);
        }
      },
      { threshold: 0.05 }
    );

    if (containerRef.current) {
      observer.observe(containerRef.current);
    }

    window.addEventListener("resize", handleResize);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      if (delayTimer) clearTimeout(delayTimer);
      if (scrollPauseTimer) clearTimeout(scrollPauseTimer);
      cancelAnimationFrame(animationId);
      observer.disconnect();
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("resize", handleResize);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className={cn(
        "min-h-screen w-full flex flex-col items-center justify-center relative overflow-x-clip",
        containerClassName
      )}
    >
      <div className="absolute inset-0 overflow-hidden pointer-events-none z-0">
        <canvas
          className="wavy-canvas absolute inset-0 w-full h-full pointer-events-none"
          ref={canvasRef}
          id="canvas"
          style={{
            filter: `blur(${blur}px)`,
            WebkitFilter: `blur(${blur}px)`,
            transform: "translateZ(0)",
            maskImage: "linear-gradient(to bottom, black 0%, black 70%, transparent 100%)",
            WebkitMaskImage: "linear-gradient(to bottom, black 0%, black 70%, transparent 100%)",
          }}
        ></canvas>
      </div>
      <div className={cn("relative z-10 w-full", className)} {...props}>
        {children}
      </div>
    </div>
  );
};

