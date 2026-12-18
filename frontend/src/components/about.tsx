import { useRef, useCallback, useEffect } from 'react'
import gsap from 'gsap'
import { useGSAP } from '@gsap/react'
import { MarqueeDemo } from './techstack-marquee'
import { usePortfolioData, type ProfileData } from '@/lib/portfolio-store'



export function About({ initialProfile }: { initialProfile?: ProfileData }) {
  const { profile } = usePortfolioData(initialProfile ? { profile: initialProfile } : undefined)
  const sectionRef   = useRef<HTMLElement>(null)
  const card3dRef    = useRef<HTMLDivElement>(null)
  const cardInnerRef = useRef<HTMLDivElement>(null)

  // ── 3D Holographic Card Mouse Tilt (using gsap.quickTo for smooth 60fps) ──
  const quickRotateX = useRef<((val: number) => void) | null>(null)
  const quickRotateY = useRef<((val: number) => void) | null>(null)

  useGSAP(() => {
    if (cardInnerRef.current) {
      // Register high-performance quickTo setters
      quickRotateX.current = gsap.quickTo(cardInnerRef.current, 'rotateX', { duration: 0.45, ease: 'power2.out' })
      quickRotateY.current = gsap.quickTo(cardInnerRef.current, 'rotateY', { duration: 0.45, ease: 'power2.out' })
    }
  }, { scope: sectionRef })

  useEffect(() => {
    document.documentElement.dataset.aboutHydrated = 'true'
    window.dispatchEvent(new Event('portfolio:about-hydrated'))
    return () => {
      delete document.documentElement.dataset.aboutHydrated
    }
  }, [])

  const handleMouseMove = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    if (!card3dRef.current || !quickRotateX.current || !quickRotateY.current) return

    const rect = card3dRef.current.getBoundingClientRect()
    const x = e.clientX - rect.left - rect.width / 2
    const y = e.clientY - rect.top - rect.height / 2

    // Max 18 degrees 3D tilt
    const rotX = -(y / (rect.height / 2)) * 18
    const rotY = (x / (rect.width / 2)) * 18

    quickRotateX.current(rotX)
    quickRotateY.current(rotY)
  }, [])

  const handleMouseLeave = useCallback(() => {
    if (quickRotateX.current && quickRotateY.current) {
      quickRotateX.current(0)
      quickRotateY.current(0)
    }
  }, [])

  return (
    <section id="about" ref={sectionRef} className="py-16 sm:py-28 px-4 sm:px-6 overflow-x-clip select-none">
      <div className="max-w-6xl mx-auto">
        <div className="grid md:grid-cols-2 gap-12 md:gap-16 items-center">

          {/* ── Text Column ──────────────────────────────────── */}
          <div>
            {/* Target for GSAP Shared Morph */}
            <div id="about-shared-target" className="min-h-[36px] mb-5 flex items-center gap-2.5 sm:gap-3 overflow-visible py-1">
              <span className="w-6 sm:w-12 h-px bg-emerald-500 inline-block opacity-0 shrink-0" id="shared-line" />
              <span
                id="about-shared-target-text"
                className="opacity-0 text-[10px] sm:text-sm font-mono uppercase tracking-[0.18em] sm:tracking-[0.25em] text-emerald-400 font-bold m-0 py-1 px-0.5 sm:px-1 leading-normal inline-block whitespace-nowrap"
              >
                CRAFTING DIGITAL EXPERIENCES
              </span>
            </div>

            <h2 className="text-2xl sm:text-4xl md:text-5xl lg:text-6xl font-display tracking-tight leading-[1.05] mb-5 sm:mb-6">
              <span className="block font-light italic text-neutral-300">
                {profile.aboutHeadline1 || 'where'}
              </span>
              <span className="block font-extrabold text-white mt-1.5">
                {profile.aboutHeadline2 || 'EXPERIENCE BUILDS CHARACTER'}
              </span>
            </h2>

            <div className="border-l border-emerald-500/30 pl-4 sm:pl-5 space-y-3.5 sm:space-y-4 text-[13.5px] sm:text-[15.5px] md:text-[17px] leading-[1.75] sm:leading-[1.8] tracking-[0.005em] text-neutral-300/90 font-normal [text-wrap:pretty]">
              {(profile.aboutBio || '')
                .split(/(?<=\.)\s+(?=[A-Z])/)
                .filter(Boolean)
                .map((paragraph, idx) => (
                  <p key={idx} className={idx === 0 ? 'text-neutral-200' : undefined}>
                    {paragraph}
                  </p>
                ))}
            </div>

            {/* Stat cards removed */}
          </div>

          {/* ── 3D Holographic Interactive Image Column ────────────────────────── */}
          <div
            ref={card3dRef}
            onMouseMove={handleMouseMove}
            onMouseLeave={handleMouseLeave}
            className="relative flex justify-center items-center py-6 cursor-pointer"
            style={{ perspective: '1200px' }}
          >
            {/* Dark blurry backdrop behind 3D card */}
            <div
              className="absolute w-96 h-96 rounded-full bg-[radial-gradient(circle,rgba(9,10,15,0.9)_0%,rgba(15,17,24,0.72)_45%,transparent_72%)] md:backdrop-blur-md pointer-events-none"
              style={{ transform: 'translateZ(-60px)' }}
            />

            {/* The 3D Interactive Card Container */}
            <div
              ref={cardInnerRef}
              className="relative w-72 h-72 sm:w-[340px] sm:h-[340px] md:w-[380px] md:h-[380px]"
              style={{ transformStyle: 'preserve-3d', willChange: 'transform' }}
            >
              {/* Layer 1: Outer Border & Base Frame (Z: 0px) */}
              <div className="absolute -inset-1.5 rounded-3xl bg-gradient-to-br from-white/10 via-neutral-800/40 to-black/60 blur-md pointer-events-none" />

              {/* Layer 2: Main Image Card (Depth Z: 20px) */}
              <div
                className="w-full h-full rounded-3xl overflow-hidden border border-white/20 shadow-[0_30px_90px_rgba(0,0,0,0.8)] relative bg-neutral-900"
                style={{ transform: 'translateZ(20px)', transformStyle: 'preserve-3d' }}
              >
                <img
                  src={profile.profileImage || '/profile.webp'}
                  alt="Profile photo"
                  loading="eager"
                  decoding="async"
                  fetchPriority="high"
                  className="w-full h-full object-cover"
                />
                {/* Metallic Sheen Overlay */}
                <div className="absolute inset-0 bg-gradient-to-tr from-black/40 via-transparent to-white/10 pointer-events-none" />
              </div>

            </div>
          </div>

        </div>
      </div>

      {/* Marquee */}
      <div className="mt-20 sm:mt-28">
        <MarqueeDemo />
      </div>
    </section>
  )
}
