import { useRef, useEffect } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useGSAP } from '@gsap/react'
import { WavyBackground } from './ui/wavy-background'
import { usePortfolioData, type ProfileData } from '@/lib/portfolio-store'

if (typeof window !== 'undefined') {
  gsap.registerPlugin(ScrollTrigger, useGSAP)
  ScrollTrigger.config({ ignoreMobileResize: true })
}

// ─── Roles that cycle like a morphing typewriter ───────────────────────────
const CYCLING_ROLES = ['FULL-STACK', 'FRONTEND', 'BACKEND', 'SOFTWARE']

// ─── Split string into individual letter spans grouped by word ────────────
function SplitText({ text, className }: { text: string; className?: string }) {
  const words = text.split(' ')
  return (
    <>
      {words.map((word, wIdx) => (
        <span key={wIdx} className="inline-block whitespace-nowrap">
          {word.split('').map((ch, cIdx) => (
            <span
              key={cIdx}
              className={`split-char inline-block ${className ?? ''}`}
            >
              {ch}
            </span>
          ))}
          {wIdx < words.length - 1 && <span className="inline-block">&nbsp;</span>}
        </span>
      ))}
    </>
  )
}

export function Hero({ initialProfile }: { initialProfile?: ProfileData }) {
  const { profile } = usePortfolioData(initialProfile ? { profile: initialProfile } : undefined)
  const pinRef        = useRef<HTMLDivElement>(null)
  const containerRef  = useRef<HTMLDivElement>(null)
  const badgeRef      = useRef<HTMLDivElement>(null)
  const line1Ref      = useRef<HTMLSpanElement>(null)
  const line2Ref      = useRef<HTMLSpanElement>(null)
  const roleWordRef   = useRef<HTMLSpanElement>(null)
  const bioRef        = useRef<HTMLParagraphElement>(null)
  const ctaBtnsRef    = useRef<HTMLDivElement>(null)
  const scrollHintRef = useRef<HTMLDivElement>(null)
  const roleIndex     = useRef(0)

  useGSAP(() => {
    if (!containerRef.current || !pinRef.current) return

    // ── 1. Cinematic Entrance + Pinned Scrub Timeline ──────────────────────
    const isMobileOrTouch = window.matchMedia('(max-width: 767px), (pointer: coarse)').matches
    const master = gsap.timeline({ defaults: { ease: 'power4.out' } })

    if (isMobileOrTouch) {
      // Lightweight line-level entrance on mobile (avoids 35+ char transforms at t=0)
      master
        .fromTo(badgeRef.current, { opacity: 0, y: -12 }, { opacity: 1, y: 0, duration: 0.4 })
        .fromTo(line1Ref.current, { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 0.5 }, '-=0.2')
        .fromTo(line2Ref.current, { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 0.5 }, '-=0.35')
        .fromTo(bioRef.current, { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.45 }, '-=0.3')
        .fromTo('.hero-cta-btn', { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.4, stagger: 0.06 }, '-=0.25')
        .fromTo(scrollHintRef.current, { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.35 }, '-=0.15')
    } else {
      master
        .fromTo(
          badgeRef.current,
          { opacity: 0, y: -16, scale: 0.85 },
          { opacity: 1, y: 0, scale: 1, duration: 0.65 }
        )
        .fromTo(
          '.hero-line1 .split-char',
          { opacity: 0, y: 80, skewX: -12, scale: 0.85 },
          { opacity: 1, y: 0, skewX: 0, scale: 1, duration: 0.8, stagger: { each: 0.04, from: 'start' } },
          '-=0.2'
        )
        .fromTo(
          '.hero-line2 .split-char',
          { opacity: 0, y: 80, skewX: -10, scale: 0.85 },
          { opacity: 1, y: 0, skewX: 0, scale: 1, duration: 0.75, stagger: { each: 0.025, from: 'start' } },
          '-=0.55'
        )
        .fromTo(
          bioRef.current,
          { opacity: 0, y: 24 },
          { opacity: 1, y: 0, duration: 0.65 },
          '-=0.4'
        )
        .fromTo(
          '.hero-cta-btn',
          { opacity: 0, y: 22, scale: 0.92 },
          { opacity: 1, y: 0, scale: 1, duration: 0.55, stagger: 0.1 },
          '-=0.4'
        )
        .fromTo(
          scrollHintRef.current,
          { opacity: 0, y: 10 },
          { opacity: 1, y: 0, duration: 0.5 },
          '-=0.2'
        )
    }

    // ── 2. Scroll-hint bounce loop ────────────────────────────────────────
    gsap.to(scrollHintRef.current, {
      y: 9,
      repeat: -1,
      yoyo: true,
      duration: 1.3,
      ease: 'sine.inOut',
      delay: 2.5,
    })

    // ── 3. Pinned Section Scrub Transition (desktop) / Natural Scroll Fade (mobile) ──
    const mm = gsap.matchMedia()

    mm.add('(min-width: 768px) and (pointer: fine)', () => {
      gsap.timeline({
        scrollTrigger: {
          trigger: pinRef.current,
          start: 'top top',
          end: '+=70%',
          pin: true,
          pinSpacing: true,
          scrub: 1,
        },
      })
      .to('.wavy-canvas', { opacity: 0.2 }, 0)
      .to(badgeRef.current, { y: -30, opacity: 0, scale: 0.9 }, 0)
      .to(line1Ref.current, { y: -60, scale: 1.08, opacity: 0.3, skewX: -6 }, 0)
      .to(line2Ref.current, { y: -60, scale: 1.08, opacity: 0.3, skewX: 6 }, 0)
      .to(bioRef.current, { y: -40, opacity: 0 }, 0)
      .to(ctaBtnsRef.current, { y: -30, opacity: 0, scale: 0.9 }, 0)
      .to(scrollHintRef.current, { opacity: 0 }, 0)
    })

    mm.add('(max-width: 767px), (pointer: coarse)', () => {
      gsap.timeline({
        scrollTrigger: {
          trigger: pinRef.current,
          start: 'top top',
          end: 'bottom top',
          scrub: 0.3,
        },
      })
      .to('.wavy-canvas', { opacity: 0.25 }, 0)
      .to(scrollHintRef.current, { opacity: 0 }, 0)
    })

    document.documentElement.dataset.heroHydrated = 'true'
    window.dispatchEvent(new Event('portfolio:hero-hydrated'))

    return () => {
      mm.revert()
      delete document.documentElement.dataset.heroHydrated
    }
  }, { scope: pinRef })

  // ── 5. Role-word cycling morph ─────────────────────────────────────────
  useEffect(() => {
    if (!roleWordRef.current) return
    const el = roleWordRef.current

    const cycle = () => {
      roleIndex.current = (roleIndex.current + 1) % CYCLING_ROLES.length
      const next = CYCLING_ROLES[roleIndex.current]
      // morph out
      gsap.to(el, {
        clipPath: 'polygon(0% 0%, 0% 0%, 0% 100%, 0% 100%)',
        duration: 0.35,
        ease: 'power2.in',
        onComplete: () => {
          el.textContent = next
          // morph in
          gsap.fromTo(
            el,
            { clipPath: 'polygon(0% 0%, 0% 0%, 0% 100%, 0% 100%)' },
            { clipPath: 'polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)', duration: 0.45, ease: 'power2.out' }
          )
        },
      })
    }

    const id = setInterval(cycle, 2400)
    return () => clearInterval(id)
  }, [])

  return (
    <div ref={pinRef} id="home" className="relative">
      <WavyBackground containerClassName="min-h-[100svh] sm:min-h-screen">

        <div
          ref={containerRef}
          className="flex min-h-[100svh] sm:min-h-screen justify-center items-center relative px-4 sm:px-6 py-16 sm:py-24 text-center"
        >
        <div className="max-w-5xl mx-auto flex flex-col items-center w-full">

          {/* Badge */}
          <div
            ref={badgeRef}
            className="opacity-0 mb-6 sm:mb-8 inline-flex items-center gap-2.5 px-4 py-1.5 rounded-full border border-white/15 bg-white/10 md:bg-white/5 md:backdrop-blur-md text-xs sm:text-sm text-neutral-300 font-mono tracking-wide"
          >
            <span className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399] animate-pulse" />
            Available for new projects
          </div>

          <h1 className="w-full flex flex-col items-center">
            {/* Line 1: italic role label + cycling word */}
            <span
              ref={line1Ref}
              className="hero-line1 text-xl sm:text-3xl md:text-5xl lg:text-7xl font-display font-extrabold tracking-tight leading-none flex flex-wrap justify-center items-baseline gap-2 sm:gap-4"
            >
              <span className="italic font-light text-neutral-400 text-[0.65em]">
                <SplitText text={profile.role1 || "I'm a"} />
              </span>
              <span
                ref={roleWordRef}
                className="text-white inline-block whitespace-nowrap"
                style={{ clipPath: 'polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)' }}
              >
                {profile.role2 || 'FULL-STACK'}
              </span>
            </span>

            {/* Line 2: DEVELOPER & SOFTWARE ENGINEER */}
            <span
              ref={line2Ref}
              className="hero-line2 mt-2 sm:mt-3 text-xl sm:text-3xl md:text-5xl lg:text-7xl font-display font-extrabold tracking-tight leading-tight text-white flex flex-wrap justify-center items-center gap-x-3 gap-y-1"
            >
              <SplitText text={profile.role3 || 'DEVELOPER & ENGINEER'} />
            </span>
          </h1>

          {/* Decorative thin rule */}
          <div className="mt-6 sm:mt-8 w-16 h-px bg-gradient-to-r from-transparent via-white/30 to-transparent" />

          {/* Bio */}
          <p
            ref={bioRef}
            className="opacity-0 mt-6 text-sm sm:text-base md:text-xl text-neutral-300 max-w-2xl leading-relaxed text-balance px-2"
          >
            {profile.heroBio}
          </p>

          {/* CTAs */}
          <div ref={ctaBtnsRef} className="mt-9 sm:mt-10 flex flex-col sm:flex-row items-center gap-3 sm:gap-4 w-full sm:w-auto px-4">
            <a href="#about" className="w-full sm:w-auto">
              <button className="hero-cta-btn opacity-0 w-full sm:w-auto bg-white text-black hover:bg-neutral-100 px-8 sm:px-10 py-3.5 rounded-full font-semibold text-sm sm:text-base transition-all shadow-[0_0_30px_rgba(255,255,255,0.2)] hover:shadow-[0_0_50px_rgba(255,255,255,0.35)] hover:scale-105 active:scale-95">
                Know more
              </button>
            </a>
            <a href="#contact" className="w-full sm:w-auto">
              <button className="hero-cta-btn opacity-0 w-full sm:w-auto border border-white/20 bg-white/10 md:bg-white/5 md:backdrop-blur-md hover:bg-white/12 hover:border-white/40 text-white px-8 sm:px-10 py-3.5 rounded-full font-medium text-sm sm:text-base transition-all hover:scale-105 active:scale-95">
                Contact
              </button>
            </a>
            <a href={profile.cvUrl || '/CV_Adi_Alam_Sami_Aji_1.pdf'} download="CV_Adi_Alam_Sami_Aji.pdf" className="w-full sm:w-auto">
              <button className="hero-cta-btn opacity-0 w-full sm:w-auto border border-white/20 bg-white/10 md:bg-white/5 md:backdrop-blur-md hover:bg-white/12 hover:border-white/40 text-white px-8 sm:px-10 py-3.5 rounded-full font-medium text-sm sm:text-base transition-all hover:scale-105 active:scale-95 flex items-center justify-center gap-2">
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                  <polyline points="7 10 12 15 17 10"/>
                  <line x1="12" y1="15" x2="12" y2="3"/>
                </svg>
                Download CV
              </button>
            </a>
          </div>

          {/* Scroll hint */}
          <div ref={scrollHintRef} className="opacity-0 mt-12 sm:mt-16 flex flex-col items-center gap-2 relative z-10">
            <span className="text-[10px] uppercase tracking-[0.3em] text-neutral-500 font-mono">Scroll</span>
            <div className="w-px h-10 bg-gradient-to-b from-neutral-500 to-transparent" />
          </div>

          {/* GSAP Shared Morph Origin — centered with flex so GSAP transform never conflicts with translate-x-1/2 */}
          <div className="pointer-events-none absolute bottom-8 sm:bottom-10 inset-x-0 flex justify-center z-20">
            <div
              id="hero-shared-origin"
              style={{ color: 'rgba(52, 211, 153, 0.22)', transformOrigin: 'center center', willChange: 'transform, opacity' }}
              className="opacity-0 text-[6vw] sm:text-[7vw] md:text-[8vw] font-display font-black whitespace-nowrap pointer-events-none tracking-tighter select-none py-2 leading-normal"
            >
              CRAFTING DIGITAL EXPERIENCES
            </div>
          </div>
        </div>
        </div>
      </WavyBackground>
    </div>
  )
}
