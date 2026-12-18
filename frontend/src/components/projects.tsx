import { useState, useRef, useEffect, useCallback } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useGSAP } from '@gsap/react'
import { ArrowUpRight, X } from 'lucide-react'
import { usePortfolioData, type ProjectItem as StoredProjectItem } from '@/lib/portfolio-store'

if (typeof window !== 'undefined') {
  gsap.registerPlugin(ScrollTrigger, useGSAP)
}

// ── Fibonacci sphere — evenly distribute N points on sphere surface ────────────
function fibonacciSphere(n: number, radius: number) {
  const phi = (1 + Math.sqrt(5)) / 2
  return Array.from({ length: n }, (_, i) => {
    const theta = 2 * Math.PI * i / phi
    const cosZ  = 1 - (2 * i + 1) / n
    const sinZ  = Math.sqrt(1 - cosZ * cosZ)
    return {
      x: radius * sinZ * Math.cos(theta),
      y: radius * cosZ,
      z: radius * sinZ * Math.sin(theta),
    }
  })
}

// Pre-computed orbit radii for desktop (radius 260) and mobile (radius 130)
const SPHERE_POINTS_DESKTOP = fibonacciSphere(6, 260)
const SPHERE_POINTS_MOBILE  = fibonacciSphere(6, 130)

function getSpherePoints(count: number = 6) {
  if (typeof window === 'undefined') return fibonacciSphere(count, 260)
  const isMobile = window.innerWidth < 768
  if (isMobile) {
    const mobileRadius = Math.min(window.innerWidth * 0.38, 160)
    return fibonacciSphere(count, Math.max(130, mobileRadius))
  }
  const r = Math.min(window.innerWidth * 0.22, 280)
  return fibonacciSphere(count, Math.max(220, r))
}

interface ProjectItem {
  id: number; title: string; description: string
  tags: string[]; image: string; link?: string
}
interface DetailState { project: ProjectItem; originRect: DOMRect }

// ── Sphere drag state (all in refs — zero re-renders per frame) ───────────────
interface SphereState {
  rotX: number; rotY: number
  targetRotX: number; targetRotY: number
  velX: number; velY: number
  dragging: boolean
  lastX: number; lastY: number
  startX: number; startY: number
  moved: boolean
}

const DRAG_THRESHOLD = 8

export function Projects({ initialProjects }: { initialProjects?: StoredProjectItem[] }) {
  const { projectsList } = usePortfolioData(initialProjects ? { projectsList: initialProjects } : undefined)
  const projects = projectsList.filter(p => p.isActive !== false)

  const sectionRef      = useRef<HTMLElement>(null)
  const sceneRef        = useRef<HTMLDivElement>(null)   // perspective container
  const sphereRef       = useRef<HTMLDivElement>(null)   // rotates in 3D
  const itemRefs        = useRef<(HTMLDivElement | null)[]>([])
  const overlayRef        = useRef<HTMLDivElement>(null)
  const overlayImgSlotRef = useRef<HTMLDivElement>(null)
  const overlayImgRef     = useRef<HTMLImageElement>(null)
  const overlayPanelRef   = useRef<HTMLDivElement>(null)

  const [detail, setDetail]         = useState<DetailState | null>(null)
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null)
  const [spherePoints, setSpherePoints] = useState(() => fibonacciSphere(projects.length, 260))

  // Run layout effect before paint to immediately calculate mobile sphere points
  useEffect(() => {
    setSpherePoints(getSpherePoints(projects.length))
    let lastWidth = window.innerWidth
    const handleResize = () => {
      if (window.innerWidth === lastWidth) return
      lastWidth = window.innerWidth
      setSpherePoints(getSpherePoints(projects.length))
    }
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [projects.length])

  const sphere = useRef<SphereState>({
    rotX: -15, rotY: 0,
    targetRotX: -15, targetRotY: 0,
    velX: 0, velY: 0,
    dragging: false, lastX: 0, lastY: 0,
    startX: 0, startY: 0, moved: false,
  })
  const rafRef = useRef<number>()

  const lastTickRef = useRef(0)

  // ── RAF: auto-rotate + drag inertia + 2D perspective projection ────────────
  // Projecting 3D sphere points directly to flat translate3d + scale avoids
  // nested preserve-3d perspective bitmap re-sampling on mobile GPUs.
  const tick = useCallback((now = 0) => {
    const s = sphere.current
    if (!sphereRef.current) { rafRef.current = requestAnimationFrame(tick); return }

    const dt = lastTickRef.current ? Math.min(32, Math.max(4, now - lastTickRef.current)) / 16.67 : 1
    lastTickRef.current = now

    // Auto-rotate when idle (slightly brisker angular speed on smaller mobile radius)
    if (!s.dragging) {
      const autoSpeed = window.innerWidth < 768 ? 0.22 : 0.16
      s.targetRotY += autoSpeed * dt
      const damp = Math.pow(0.92, dt)
      s.velX *= damp
      s.velY *= damp
      s.targetRotX += s.velX * dt
      s.targetRotY += s.velY * dt
    }

    // Clamp vertical rotation so sphere doesn't flip upside-down
    s.targetRotX = Math.max(-60, Math.min(60, s.targetRotX))

    // Track finger/mouse smoothly without twitchiness; coast smoothly after release
    const baseLerp = s.dragging ? 0.32 : 0.10
    const lerpFactor = Math.min(1, baseLerp * dt)
    s.rotX += (s.targetRotX - s.rotX) * lerpFactor
    s.rotY += (s.targetRotY - s.rotY) * lerpFactor

    const rotXr = s.rotX * Math.PI / 180
    const rotYr = s.rotY * Math.PI / 180
    const cosYr = Math.cos(rotYr)
    const sinYr = Math.sin(rotYr)
    const cosXr = Math.cos(rotXr)
    const sinXr = Math.sin(rotXr)
    const perspectiveDist = 1000

    const items = itemRefs.current
    for (let i = 0; i < items.length; i++) {
      const el = items[i]
      const pt = spherePoints[i]
      if (!el || !pt) continue

      const x1 = pt.x * cosYr + pt.z * sinYr
      const z1 = -pt.x * sinYr + pt.z * cosYr
      const y2 = pt.y * cosXr - z1 * sinXr
      const z2 = pt.y * sinXr + z1 * cosXr

      const perspScale = perspectiveDist / Math.max(200, perspectiveDist - z2)
      const sx = x1 * perspScale
      const sy = y2 * perspScale

      // Coarse 4-bucket zIndex prevents frequent main-thread layer re-sorting during swipe
      const norm = (z2 / 280 + 1) / 2
      const nextZ = String(1 + Math.round(norm * 3))
      if (el.dataset.z !== nextZ) {
        el.dataset.z = nextZ
        el.style.zIndex = nextZ
      }

      el.style.transform = `translate3d(${sx.toFixed(2)}px, ${sy.toFixed(2)}px, 0) scale(${perspScale.toFixed(4)})`
    }

    rafRef.current = requestAnimationFrame(tick)
  }, [spherePoints])

  useEffect(() => {
    let active = true
    let inView = false

    const startLoop = () => {
      if (!active || !inView || document.hidden || rafRef.current) return
      rafRef.current = requestAnimationFrame(tick)
    }

    const stopLoop = () => {
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current)
        rafRef.current = undefined
      }
      lastTickRef.current = 0
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        inView = entry.isIntersecting
        if (inView) startLoop()
        else stopLoop()
        if (window.innerWidth < 768 || window.matchMedia('(pointer: coarse)').matches) {
          window.dispatchEvent(new CustomEvent('portfolio:sphere-drag', { detail: inView }))
        }
      },
      { rootMargin: '120px' }
    )

    if (sectionRef.current) observer.observe(sectionRef.current)

    const onVisChange = () => {
      if (document.hidden) stopLoop()
      else startLoop()
    }
    document.addEventListener('visibilitychange', onVisChange)

    return () => {
      active = false
      stopLoop()
      observer.disconnect()
      document.removeEventListener('visibilitychange', onVisChange)
    }
  }, [tick])

  // ── Pointer drag handlers (single unified PointerEvents path, zero mouse/touch double-fire) ──
  const activePointerId = useRef<number | null>(null)

  const onPointerDown = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('a, button')) return
    const s = sphere.current
    activePointerId.current = e.pointerId
    s.dragging = true
    s.moved = false
    s.startX = e.clientX
    s.startY = e.clientY
    s.lastX = e.clientX
    s.lastY = e.clientY
    s.velX = 0
    s.velY = 0
  }, [])

  const onPointerMove = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    const s = sphere.current
    if (!s.dragging || activePointerId.current !== e.pointerId) return

    const dx = Math.max(-40, Math.min(40, e.clientX - s.lastX))
    const dy = Math.max(-40, Math.min(40, e.clientY - s.lastY))
    const dist = Math.hypot(e.clientX - s.startX, e.clientY - s.startY)

    if (!s.moved && dist > DRAG_THRESHOLD) {
      s.moved = true
      try {
        e.currentTarget.setPointerCapture(e.pointerId)
      } catch {}
      if (sceneRef.current) sceneRef.current.style.cursor = 'grabbing'
      window.dispatchEvent(new CustomEvent('portfolio:sphere-drag', { detail: true }))
    }
    if (!s.moved) return

    const isTouch = e.pointerType === 'touch'
    const sens = isTouch || window.innerWidth < 768 ? 0.28 : 0.30
    s.velY = dx * sens * 0.45 + s.velY * 0.55
    s.velX = -dy * 0.20 * 0.45 + s.velX * 0.55
    s.targetRotY += dx * sens
    s.targetRotX -= dy * 0.20
    s.lastX = e.clientX
    s.lastY = e.clientY
  }, [])

  const onPointerUpOrCancel = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerId.current !== e.pointerId) return
    const wasMoved = sphere.current.moved
    activePointerId.current = null
    sphere.current.dragging = false
    if (sceneRef.current) sceneRef.current.style.cursor = 'grab'
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId)
      }
    } catch {}
    if (wasMoved) {
      window.dispatchEvent(new CustomEvent('portfolio:sphere-drag', { detail: false }))
    }
  }, [])

  // ── Heading scroll entrance (animate from() only when still below viewport) ─
  useGSAP(() => {
    if (!sectionRef.current) return
    const isMobileOrTouch = window.matchMedia('(max-width: 767px), (pointer: coarse)').matches
    const triggerPct = isMobileOrTouch ? 0.82 : 0.92
    const alreadyVisible = sectionRef.current.getBoundingClientRect().top < window.innerHeight * triggerPct
    if (alreadyVisible) return

    const triggerConfig = {
      scrollTrigger: {
        trigger: sectionRef.current,
        start: isMobileOrTouch ? 'top 82%' : 'top 88%',
        once: true,
      },
    }
    gsap.from('.proj-label, .proj-heading, .proj-sub', {
      opacity: 0, y: 18, duration: 0.4, ease: 'power3.out', stagger: 0.05, ...triggerConfig,
    })
    if (sceneRef.current) {
      gsap.from(sceneRef.current, {
        opacity: 0, scale: 0.94, duration: 0.45, ease: 'power3.out', ...triggerConfig,
      })
    }
  }, { scope: sectionRef })

  // ── Morph open trigger ───────────────────────────────────────────────────
  const handleOpen = useCallback((project: ProjectItem, idx: number) => {
    if (sphere.current.moved) return
    const thumb = itemRefs.current[idx]
    if (!thumb) return

    const pt = spherePoints[idx]
    if (pt) {
      // Calculate target 3D angles to bring clicked card front & center
      const yAngle = Math.atan2(-pt.x, pt.z) * (180 / Math.PI)
      const xAngle = Math.atan2(pt.y, Math.sqrt(pt.x * pt.x + pt.z * pt.z)) * (180 / Math.PI)

      const currentRotY = sphere.current.rotY
      const diffY = ((yAngle - (currentRotY % 360) + 540) % 360) - 180
      sphere.current.targetRotY = currentRotY + diffY
      sphere.current.targetRotX = xAngle
    }

    // 3D scale zoom effect on card
    gsap.to(thumb, { scale: 1.35, zIndex: 999, duration: 0.35, ease: 'back.out(1.7)' })

    setTimeout(() => {
      const rect = thumb.getBoundingClientRect()
      setDetail({ project, originRect: rect })
    }, 120)
  }, [spherePoints])

  // ── Animate overlay when `detail` state changes ──────────────────────────
  useEffect(() => {
    if (!detail || !overlayRef.current || !overlayImgSlotRef.current || !overlayImgRef.current || !overlayPanelRef.current) return

    const rect = detail.originRect
    const overlayEl = overlayRef.current
    const slotEl = overlayImgSlotRef.current
    const imgEl = overlayImgRef.current
    const panelEl = overlayPanelRef.current

    const prevBodyOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    overlayEl.style.display = 'block'
    overlayEl.style.opacity = '0'
    overlayEl.scrollTop = 0

    // Compute compact image size so title & description start comfortably in view
    const isMobile = window.innerWidth < 768
    const maxImgH = Math.min(window.innerHeight * (isMobile ? 0.28 : 0.36), isMobile ? 210 : 340)
    const tw = Math.min(window.innerWidth * (isMobile ? 0.90 : 0.82), maxImgH / 0.5625, isMobile ? 420 : 640)
    const th = tw * 0.5625

    slotEl.style.width = `${tw}px`
    slotEl.style.height = `${th}px`

    const targetRect = slotEl.getBoundingClientRect()

    // Set starting position at clicked thumbnail
    gsap.set(imgEl, {
      position: 'fixed',
      left: rect.left,
      top: rect.top,
      width: rect.width,
      height: rect.height,
      borderRadius: 16,
      zIndex: 60,
      objectFit: 'cover',
    })

    // Fade backdrop
    gsap.to(overlayEl, { opacity: 1, duration: 0.35, ease: 'power2.out' })

    gsap.to(imgEl, {
      left: targetRect.left,
      top: targetRect.top,
      width: targetRect.width,
      height: targetRect.height,
      borderRadius: isMobile ? 14 : 20,
      duration: 0.7,
      ease: 'power3.inOut',
      onComplete: () => {
        // Place image back in document flow inside slotEl so it scrolls cleanly with text
        gsap.set(imgEl, {
          position: 'relative',
          left: 'auto',
          top: 'auto',
          width: '100%',
          height: '100%',
          zIndex: 'auto',
        })
      },
    })

    // Slide up text details panel
    gsap.fromTo(
      panelEl,
      { y: 24, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.45, ease: 'power3.out', delay: 0.35 }
    )

    return () => {
      document.body.style.overflow = prevBodyOverflow
    }
  }, [detail])

  // ── Morph close ───────────────────────────────────────────────────────────
  const handleClose = useCallback(() => {
    if (!detail || !overlayRef.current || !overlayImgRef.current || !overlayPanelRef.current) return
    const { originRect: r } = detail
    const overlayEl = overlayRef.current
    const imgEl = overlayImgRef.current
    const panelEl = overlayPanelRef.current

    gsap.killTweensOf([overlayEl, imgEl, panelEl])

    // Snapshot current on-screen image rect (works from any scroll position) before morphing back
    const curImgRect = imgEl.getBoundingClientRect()
    gsap.set(imgEl, {
      position: 'fixed',
      left: curImgRect.left,
      top: curImgRect.top,
      width: curImgRect.width,
      height: curImgRect.height,
      zIndex: 60,
    })

    gsap.to(panelEl, { y: 20, opacity: 0, duration: 0.22, ease: 'power2.in' })
    gsap.to(imgEl, {
      left: r.left,
      top: r.top,
      width: r.width,
      height: r.height,
      borderRadius: 16,
      duration: 0.55,
      ease: 'power3.inOut',
      onComplete: () => {
        gsap.to(overlayEl, {
          opacity: 0,
          duration: 0.2,
          onComplete: () => {
            overlayEl.style.display = 'none'
            document.body.style.overflow = ''
            setDetail(null)
            itemRefs.current.forEach(el => {
              if (el) {
                el.dataset.z = ''
                gsap.to(el, { scale: 1, clearProps: 'zIndex', duration: 0.4, ease: 'power2.out' })
              }
            })
          },
        })
      },
    })
  }, [detail])

  useEffect(() => {
    const fn = (e: KeyboardEvent) => { if (e.key === 'Escape' && detail) handleClose() }
    window.addEventListener('keydown', fn)
    return () => window.removeEventListener('keydown', fn)
  }, [detail, handleClose])

  return (
    <>
      <section id="work" ref={sectionRef} className="relative z-0 isolate py-12 sm:py-24 px-4 sm:px-6 overflow-hidden select-none">
        {/* Heading */}
        <div className="text-center mb-4 sm:mb-8">
          <span className="proj-label inline-flex items-center gap-2 text-[11px] font-mono uppercase tracking-widest text-neutral-500 mb-3">
            <span className="w-6 h-px bg-neutral-600" />Portfolio<span className="w-6 h-px bg-neutral-600" />
          </span>
          <h2 className="proj-heading text-3xl sm:text-5xl font-extrabold font-display tracking-tight text-white">
            All Projects
          </h2>
          <p className="proj-sub text-neutral-500 text-xs sm:text-sm mt-2 font-mono">
            Drag to spin · Klik untuk melihat detail
          </p>
        </div>

        {/* ── 3D Sphere Scene ──────────────────────────────────────────────── */}
        <div
          ref={sceneRef}
          className="relative mx-auto flex items-center justify-center w-full max-w-4xl touch-none select-none"
          style={{
            height: 'clamp(340px, 76vw, 560px)',
            cursor: 'grab',
            touchAction: 'none',
          }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUpOrCancel}
          onPointerCancel={onPointerUpOrCancel}
          aria-label="3D project sphere — drag to rotate, click to open"
        >
          {/* Dark blurry backdrop at center of sphere */}
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div className="w-72 sm:w-96 h-72 sm:h-96 rounded-full bg-[radial-gradient(circle,rgba(9,10,15,0.88)_0%,rgba(15,17,24,0.65)_48%,transparent_72%)] md:backdrop-blur-md" />
          </div>

          {/* Orbit ring guides */}
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none" aria-hidden>
            <div
              className="rounded-full border border-white/6"
              style={{
                width: 'clamp(290px, 76vw, 560px)',
                height: 'clamp(290px, 76vw, 560px)',
                transform: 'rotateX(75deg)', WebkitTransform: 'rotateX(75deg)',
              }}
            />
            <div
              className="absolute rounded-full border border-white/4"
              style={{
                width: 'clamp(210px, 56vw, 420px)',
                height: 'clamp(210px, 56vw, 420px)',
                transform: 'rotateX(75deg) rotateZ(45deg)', WebkitTransform: 'rotateX(75deg) rotateZ(45deg)',
              }}
            />
          </div>

          {/* The rotating sphere wrapper */}
          <div
            ref={sphereRef}
            style={{
              width: 0, height: 0,
              position: 'relative',
            }}
          >
            {projects.map((project, i) => {
              return (
                <div
                  key={project.id}
                  ref={el => { itemRefs.current[i] = el }}
                  className="absolute group cursor-pointer w-[100px] md:w-[210px] -ml-[50px] md:-ml-[105px] -mt-[28.1px] md:-mt-[59px]"
                  style={{ willChange: 'transform', backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden' }}
                  onClick={(e) => {
                    e.stopPropagation()
                    handleOpen(project, i)
                  }}
                  onMouseEnter={() => {
                    if (!sphere.current.moved && window.matchMedia('(pointer: fine)').matches) {
                      setHoveredIdx(i)
                    }
                  }}
                  onMouseLeave={() => {
                    setHoveredIdx(null)
                  }}
                  role="button"
                  tabIndex={0}
                  aria-label={`View ${project.title}`}
                  onKeyDown={e => { if (e.key === 'Enter') handleOpen(project, i) }}
                >
                  {/* Card */}
                  <div className="overflow-hidden rounded-xl border border-white/15 md:border-white/10 md:shadow-[0_8px_40px_rgba(0,0,0,0.6)] md:group-hover:border-white/30 md:transition-colors md:duration-300">
                    <img
                      src={project.image || '/ponpes.webp'}
                      alt={project.title}
                      loading="eager"
                      decoding="async"
                      draggable={false}
                      className="w-full aspect-video object-cover pointer-events-none"
                    />
                  </div>

                  {/* Hover label (desktop pointer only) */}
                  <div
                    className="hidden md:block absolute -bottom-9 left-0 right-0 text-center pointer-events-none transition-all duration-300"
                    style={{
                      opacity: hoveredIdx === i ? 1 : 0,
                      transform: hoveredIdx === i ? 'translateY(0)' : 'translateY(4px)',
                    }}
                  >
                    <p className="text-[9px] font-mono uppercase tracking-widest text-neutral-500">{project.tags?.[0]}</p>
                    <h3 className="text-xs font-bold text-white leading-tight mt-0.5 line-clamp-2 break-words px-1">{project.title}</h3>
                  </div>

                  {/* Expand icon (desktop pointer only) */}
                  <div
                    aria-hidden
                    className="hidden md:flex absolute -top-2 -right-2 w-7 h-7 rounded-full bg-white items-center justify-center shadow-lg pointer-events-none transition-all duration-300 scale-0 group-hover:scale-100"
                  >
                    <ArrowUpRight className="w-3.5 h-3.5 text-black" />
                  </div>
                </div>
              )
            })}
          </div>

          {/* Drag hint */}
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 text-[9px] font-mono uppercase tracking-[0.25em] text-neutral-700 pointer-events-none" aria-hidden>
            ↺ Drag to rotate
          </div>
        </div>
      </section>

      {/* ── Morph Overlay ──────────────────────────────────────────────────── */}
      <div
        ref={overlayRef}
        data-lenis-prevent
        className="fixed inset-0 z-[9999] overflow-y-auto overscroll-contain touch-pan-y px-4 pt-14 sm:pt-16 pb-12 bg-black/90"
        style={{
          display: 'none',
          opacity: 0,
          WebkitBackdropFilter: 'blur(24px)',
          backdropFilter: 'blur(24px)',
          WebkitOverflowScrolling: 'touch',
        }}
        onClick={e => { if (e.target === overlayRef.current) handleClose() }}
        role="dialog" aria-modal="true" aria-label={detail?.project.title ?? 'Project detail'}
      >
        <button
          onClick={handleClose}
          className="fixed top-4 right-4 sm:top-5 sm:right-5 z-[70] p-2.5 rounded-full border border-white/25 bg-neutral-900/80 text-white hover:bg-white/15 transition-colors backdrop-blur-md"
          aria-label="Close"
        >
          <X className="w-5 h-5" />
        </button>

        {detail && (
          <div
            className="min-h-full flex flex-col items-center justify-center py-2"
            onClick={e => { if (e.target === e.currentTarget) handleClose() }}
          >
            <div ref={overlayImgSlotRef} className="mx-auto shrink-0">
              <img
                ref={overlayImgRef}
                src={detail.project.image || '/ponpes.webp'}
                alt={detail.project.title}
                draggable={false}
                className="rounded-2xl object-cover shadow-[0_40px_120px_rgba(0,0,0,0.8)] pointer-events-none"
                style={{ position: 'fixed', willChange: 'left,top,width,height' }}
              />
            </div>

            <div
              ref={overlayPanelRef}
              className="relative w-full max-w-3xl mx-auto mt-6 px-2 sm:px-6 pb-6 pointer-events-auto"
              style={{ opacity: 0 }}
            >
              <p className="text-[10px] sm:text-[11px] font-mono uppercase tracking-widest text-neutral-400 mb-1">{detail.project.tags?.[0]}</p>
              <h2 className="text-xl sm:text-3xl md:text-4xl font-extrabold text-white font-display tracking-tight mb-2 break-words leading-snug">{detail.project.title}</h2>
              <p className="text-neutral-300 text-sm sm:text-base leading-relaxed mb-5 max-w-2xl">{detail.project.description}</p>
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex flex-wrap gap-2">
                  {detail.project.tags?.map(tag => (
                    <span key={tag} className="text-[11px] font-mono px-3 py-1 rounded-full border border-white/20 text-neutral-300 bg-white/5">{tag}</span>
                  ))}
                </div>
                {detail.project.link && (
                  <a href={detail.project.link} target="_blank" rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 bg-white text-black px-5 py-2.5 rounded-full text-xs font-bold hover:bg-neutral-100 transition-colors shadow-lg ml-auto cursor-pointer"
                    onClick={e => e.stopPropagation()}
                  >
                    View Project <ArrowUpRight className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  )
}
