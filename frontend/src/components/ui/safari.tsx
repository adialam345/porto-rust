import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export interface SafariProps extends HTMLAttributes<HTMLDivElement> {
  url?: string;
  imageSrc?: string | any;
  videoSrc?: string;
  width?: number;
  height?: number;
}

export function Safari({
  imageSrc,
  videoSrc,
  url,
  className,
  ...props
}: SafariProps) {
  const imageSrcUrl = typeof imageSrc === "string" ? imageSrc : imageSrc?.src;

  return (
    <div
      className={cn(
        "w-full max-w-full min-w-0 overflow-hidden rounded-xl border border-[#404040] bg-[#171717] shadow-2xl",
        className
      )}
      {...props}
    >
      {/* Safari Window Chrome */}
      <div className="relative flex h-10 sm:h-12 w-full min-w-0 items-center justify-between gap-2 border-b border-[#404040] bg-[#262626] px-2.5 sm:px-5 select-none">
        {/* Traffic lights & sidebar/nav icons */}
        <div className="flex items-center gap-3 sm:gap-5 shrink-0">
          <div className="flex items-center gap-1.5 sm:gap-2">
            <span className="h-2.5 w-2.5 sm:h-3 sm:w-3 rounded-full bg-[#404040]" />
            <span className="h-2.5 w-2.5 sm:h-3 sm:w-3 rounded-full bg-[#404040]" />
            <span className="h-2.5 w-2.5 sm:h-3 sm:w-3 rounded-full bg-[#404040]" />
          </div>
          <div className="hidden sm:flex items-center gap-2 text-[#A3A3A3]">
            <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="15 18 9 12 15 6" />
            </svg>
            <svg className="w-3.5 h-3.5 opacity-60" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="9 18 15 12 9 6" />
            </svg>
          </div>
        </div>

        {/* Address Bar */}
        <div className="mx-1 sm:mx-4 flex h-6 sm:h-7 flex-1 min-w-0 max-w-md items-center justify-between rounded-md bg-[#404040] px-2 sm:px-3 text-[11px] sm:text-xs text-[#A3A3A3]">
          <svg className="w-3 h-3 shrink-0 opacity-75" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
          </svg>
          <div className="flex min-w-0 flex-1 items-center justify-center gap-1.5 px-1.5 sm:px-2">
            <svg className="w-2.5 h-2.5 shrink-0 opacity-80" viewBox="0 0 24 24" fill="currentColor">
              <path d="M18 10h-1V7A5 5 0 0 0 7 7v3H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2Zm-9-3a3 3 0 0 1 6 0v3H9V7Z" />
            </svg>
            <span className="truncate font-sans">{url}</span>
          </div>
          <svg className="w-3 h-3 shrink-0 opacity-75" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="23 4 23 10 17 10" />
            <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" />
          </svg>
        </div>

        {/* Right Toolbar Icons */}
        <div className="hidden sm:flex items-center gap-3 text-[#A3A3A3] shrink-0">
          <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <line x1="12" y1="5" x2="12" y2="19" />
            <line x1="5" y1="12" x2="19" y2="12" />
          </svg>
          <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
            <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
          </svg>
        </div>
      </div>

      {/* Viewport Content */}
      <div className="relative w-full aspect-[1200/700] bg-neutral-950 overflow-hidden">
        {imageSrcUrl && (
          <img
            src={imageSrcUrl}
            width={1200}
            height={700}
            loading="eager"
            decoding="async"
            fetchPriority="high"
            className="h-full w-full object-cover block"
            alt={url || "Featured project preview"}
          />
        )}
        {videoSrc && (
          <video
            className="h-full w-full object-cover block"
            src={videoSrc}
            autoPlay
            loop
            muted
            playsInline
          />
        )}
      </div>
    </div>
  );
}
