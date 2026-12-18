import React, { useState, useRef, useCallback, useEffect } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { SplitText } from 'gsap/SplitText'
import { useGSAP } from '@gsap/react'
import { GraduationCap, Award, Calendar, MapPin, ExternalLink, BadgeCheck, X, Eye, FileText, Download, ChevronDown, ChevronUp } from 'lucide-react'
import { usePortfolioData, EducationItem, CertificateItem } from '@/lib/portfolio-store'

if (typeof window !== 'undefined') {
  gsap.registerPlugin(ScrollTrigger, SplitText, useGSAP)
}

// ─── Helper: scatter chars to 3D positions (lightweight, no expensive blur) ──
function scatterSet(chars: Element[]) {
  gsap.set(chars, {
    opacity: 0,
    x: () => gsap.utils.random(-180, 180),
    y: () => gsap.utils.random(-90, 90),
    rotationX: () => gsap.utils.random(-90, 90),
    rotationY: () => gsap.utils.random(-90, 90),
    scale: () => gsap.utils.random(0.6, 1.5),
    force3D: true,
  })
}

// ─── Helper: chars assemble smoothly into position ───────────────────────────
function scatterAssemble(chars: Element[], delay = 0) {
  return gsap.to(chars, {
    opacity: 1,
    x: 0,
    y: 0,
    rotationX: 0,
    rotationY: 0,
    scale: 1,
    duration: 0.75,
    ease: 'back.out(1.6)',
    stagger: { each: 0.02, from: 'random' },
    delay,
    force3D: true,
    overwrite: true,
  })
}

export function EducationCertificates({
  initialEducation,
  initialCertificates,
}: {
  initialEducation?: EducationItem[]
  initialCertificates?: CertificateItem[]
}) {
  const { educationList, certificatesList } = usePortfolioData(
    initialEducation || initialCertificates
      ? { educationList: initialEducation, certificatesList: initialCertificates }
      : undefined
  )
  const [activeTab, setActiveTab] = useState<'all' | 'education' | 'certificates'>('all')
  const [selectedCert, setSelectedCert] = useState<CertificateItem | null>(null)
  const [showAllCerts, setShowAllCerts] = useState(false)

  const INITIAL_CERT_LIMIT = 3
  const hasMoreCerts = certificatesList.length > INITIAL_CERT_LIMIT
  const displayedCerts = showAllCerts || !hasMoreCerts
    ? certificatesList
    : certificatesList.slice(0, INITIAL_CERT_LIMIT)
  
  const sectionRef = useRef<HTMLDivElement>(null)
  const certsHeadingRef = useRef<HTMLDivElement>(null)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const subRef = useRef<HTMLParagraphElement>(null)
  const labelRef = useRef<HTMLSpanElement>(null)
  const tabsRef = useRef<HTMLDivElement>(null)
  const certModalRef = useRef<HTMLDivElement>(null)
  const isFirstRender = useRef(true)

  const handleToggleCerts = () => {
    if (showAllCerts) {
      // Scroll smoothly back to the Certifications heading BEFORE collapsing extra cards,
      // preventing the page height shrink from snapping the viewport down to Get in Touch.
      if (certsHeadingRef.current) {
        window.dispatchEvent(
          new CustomEvent('portfolio:scroll-to', {
            detail: { target: certsHeadingRef.current, offset: -80, duration: 0.45 },
          })
        )
      }
      window.setTimeout(() => {
        setShowAllCerts(false)
      }, 260)
    } else {
      setShowAllCerts(true)
    }
  }

  // Animate newly revealed certificates smoothly on expand
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false
      return
    }

    if (showAllCerts) {
      const extraCards = sectionRef.current?.querySelectorAll('.gsap-cert-card-extra')
      if (extraCards && extraCards.length > 0) {
        gsap.fromTo(
          extraCards,
          {
            opacity: 0,
            y: 35,
            scale: 0.92,
            rotationX: -12,
            transformPerspective: 900,
          },
          {
            opacity: 1,
            y: 0,
            scale: 1,
            rotationX: 0,
            duration: 0.55,
            stagger: 0.08,
            ease: 'back.out(1.4)',
            force3D: true,
            clearProps: 'transformPerspective',
            onComplete: () => {
              ScrollTrigger.refresh()
            },
          }
        )
      } else {
        ScrollTrigger.refresh()
      }
    } else {
      setTimeout(() => {
        ScrollTrigger.refresh()
      }, 60)
    }
  }, [showAllCerts])

  const handleOpenCert = (cert: CertificateItem) => {
    setSelectedCert(cert)
    if (certModalRef.current) {
      gsap.to(certModalRef.current, {
        display: 'flex',
        opacity: 1,
        duration: 0.35,
        ease: 'power2.out',
      })
    }
  }

  const handleCloseCert = () => {
    if (certModalRef.current) {
      gsap.to(certModalRef.current, {
        opacity: 0,
        duration: 0.25,
        ease: 'power2.in',
        onComplete: () => {
          if (certModalRef.current) certModalRef.current.style.display = 'none'
          setSelectedCert(null)
        },
      })
    } else {
      setSelectedCert(null)
    }
  }

  // quickTo refs for magnetic tilt — 1 tween per card, reused each mousemove
  const tiltRefs = useRef<Map<Element, { qX: ReturnType<typeof gsap.quickTo>; qY: ReturnType<typeof gsap.quickTo> }>>(new Map())

  const handleMouseMove = useCallback((e: React.MouseEvent<HTMLElement> | MouseEvent) => {
    const el = e.currentTarget as HTMLElement
    let qt = tiltRefs.current.get(el)
    if (!qt) {
      qt = {
        qX: gsap.quickTo(el, 'rotationY', { duration: 0.35, ease: 'power2.out' }),
        qY: gsap.quickTo(el, 'rotationX', { duration: 0.35, ease: 'power2.out' }),
      }
      tiltRefs.current.set(el, qt)
    }
    const rect = el.getBoundingClientRect()
    const dx = (e.clientX - (rect.left + rect.width / 2)) / (rect.width / 2)
    const dy = (e.clientY - (rect.top + rect.height / 2)) / (rect.height / 2)
    qt.qX(dx * 8)
    qt.qY(-dy * 8)
    gsap.to(el, { scale: 1.025, transformPerspective: 700, duration: 0.3, ease: 'power2.out', overwrite: 'auto' })
  }, [])

  const handleMouseLeave = useCallback((e: React.MouseEvent<HTMLElement> | MouseEvent) => {
    const el = e.currentTarget as HTMLElement
    const qt = tiltRefs.current.get(el)
    if (qt) { qt.qX(0); qt.qY(0) }
    gsap.to(el, { scale: 1, duration: 0.55, ease: 'power3.out', overwrite: 'auto' })
  }, [])

  useGSAP(() => {
    if (!sectionRef.current || !headingRef.current) return

    const isMobileOrTouch = window.matchMedia('(max-width: 767px), (pointer: coarse)').matches
    const h3Els = sectionRef.current.querySelectorAll('.edu-section-title')
    const cardTitleEls = sectionRef.current.querySelectorAll('.edu-card-title')
    const skillTags = sectionRef.current.querySelectorAll('.skill-tag')

    const revealThreshold = isMobileOrTouch ? 0.82 : 1.05
    const revealVisibleNow = (el: Element | null) =>
      Boolean(el && el.getBoundingClientRect().top < window.innerHeight * revealThreshold)

    // On mobile/touch: trigger closer to middle of screen with smooth GPU transforms
    if (isMobileOrTouch) {

      const headerEls = [labelRef.current, headingRef.current, subRef.current, tabsRef.current]
      if (revealVisibleNow(sectionRef.current)) {
        gsap.fromTo(
          headerEls,
          { opacity: 0, y: 14 },
          { opacity: 1, y: 0, duration: 0.45, stagger: 0.05, ease: 'power3.out' }
        )
      } else {
        gsap.fromTo(
          headerEls,
          { opacity: 0, y: 14 },
          {
            opacity: 1,
            y: 0,
            duration: 0.45,
            stagger: 0.05,
            ease: 'power3.out',
            scrollTrigger: {
              trigger: sectionRef.current,
              start: 'top 82%',
              once: true,
            },
          }
        )
      }

      h3Els.forEach((el) => {
        if (revealVisibleNow(el)) {
          gsap.fromTo(el, { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.35, ease: 'power3.out' })
        } else {
          gsap.fromTo(
            el,
            { opacity: 0, y: 10 },
            {
              opacity: 1,
              y: 0,
              duration: 0.35,
              ease: 'power3.out',
              scrollTrigger: { trigger: el, start: 'top 84%', once: true },
            }
          )
        }
      })

      gsap.set(cardTitleEls, { opacity: 1 })
      gsap.set(skillTags, { opacity: 0, y: 6, scale: 0.92 })

      const cards = Array.from(sectionRef.current.querySelectorAll('.gsap-cert-card'))
      const animateCardAndTags = (batch: Element[]) => {
        gsap.to(batch, {
          opacity: 1,
          y: 0,
          scale: 1,
          duration: 0.35,
          stagger: 0.05,
          ease: 'power3.out',
          force3D: true,
          overwrite: true,
        })
        batch.forEach((card) => {
          const tags = card.querySelectorAll('.skill-tag')
          if (tags.length) {
            gsap.to(tags, {
              opacity: 1,
              y: 0,
              scale: 1,
              duration: 0.25,
              stagger: 0.015,
              delay: 0.06,
              ease: 'back.out(1.3)',
              force3D: true,
              overwrite: true,
            })
          }
        })
      }

      gsap.set(cards, { opacity: 0, y: 18, scale: 0.97, force3D: true })
      const alreadyVisible = cards.filter((c) => revealVisibleNow(c))
      const pendingCards = cards.filter((c) => !revealVisibleNow(c))

      if (alreadyVisible.length) {
        animateCardAndTags(alreadyVisible)
      }
      if (pendingCards.length) {
        ScrollTrigger.batch(pendingCards, {
          start: 'top 85%',
          once: true,
          onEnter: (batch) => animateCardAndTags(batch),
        })
      }

      ScrollTrigger.refresh()
      return
    }

    // ── Desktop: SPLIT text targets ────────────────────────────────────────
    const headingSplit = SplitText.create(headingRef.current, { type: 'chars' })
    scatterSet(headingSplit.chars)

    const h3Splits = Array.from(h3Els).map(el => {
      const s = SplitText.create(el as HTMLElement, { type: 'chars' })
      scatterSet(s.chars)
      return s
    })

    const cardSplits = Array.from(cardTitleEls).map(el => {
      const s = SplitText.create(el as HTMLElement, { type: 'chars' })
      scatterSet(s.chars)
      return s
    })

    // ── 1. HEADING + label + sub + tabs entrance ───────────────────────────
    const entranceTl = gsap.timeline({
      ...(revealVisibleNow(sectionRef.current)
        ? {}
        : {
            scrollTrigger: {
              trigger: sectionRef.current,
              start: 'top 102%',
              once: true,
            },
          }),
    })

    entranceTl
      .fromTo(
        labelRef.current,
        { opacity: 0, x: -24 },
        { opacity: 1, x: 0, duration: 0.4, ease: 'power3.out' },
        0
      )
      .add(scatterAssemble(headingSplit.chars), 0.05)
      .fromTo(
        subRef.current,
        { opacity: 0, y: 14 },
        { opacity: 1, y: 0, duration: 0.45, ease: 'power3.out' },
        '-=0.5'
      )
      .fromTo(
        tabsRef.current,
        { opacity: 0, y: 10 },
        { opacity: 1, y: 0, duration: 0.4, ease: 'power3.out' },
        '-=0.35'
      )

    // ── 2. Section h3 titles scatter ──────────────────────────────────────
    h3Els.forEach((el, i) => {
      const chars = h3Splits[i]?.chars
      if (!chars?.length) return

      ScrollTrigger.create({
        trigger: el,
        start: 'top 94%',
        once: true,
        onEnter: () => scatterAssemble(chars),
      })
    })

    // ── 3. Card title text scatter ────────────────────────────────────────
    cardTitleEls.forEach((el, i) => {
      const chars = cardSplits[i]?.chars
      if (!chars?.length) return

      ScrollTrigger.create({
        trigger: el,
        start: 'top 95%',
        once: true,
        onEnter: () => scatterAssemble(chars, 0.08),
      })
    })

    // ── 4. SKILL TAGS — particle scatter assemble ─────────────────────────
    gsap.set(skillTags, {
      opacity: 0,
      scale: () => gsap.utils.random(0.4, 0.9),
      x: () => gsap.utils.random(-80, 80),
      y: () => gsap.utils.random(-50, 50),
      rotation: () => gsap.utils.random(-45, 45),
      force3D: true,
    })

    ScrollTrigger.batch(skillTags, {
      start: 'top 96%',
      once: true,
      interval: 0.08,
      batchMax: 10,
      onEnter: (batch) => {
        gsap.to(batch, {
          opacity: 1, scale: 1, x: 0, y: 0, rotation: 0,
          duration: 0.65, ease: 'back.out(2)',
          stagger: { each: 0.035, from: 'random' },
          force3D: true, overwrite: true,
        })
      },
    })

    // ── 5. CARDS — 3D reveal ──────────────────────────────────────────────
    const desktopCards = Array.from(sectionRef.current.querySelectorAll('.gsap-cert-card'))
    gsap.set(desktopCards, {
      opacity: 0, y: 30, scale: 0.95,
      rotationX: -8, transformPerspective: 900, force3D: true,
    })

    const desktopAlreadyVisible = desktopCards.filter((c) => revealVisibleNow(c))
    const desktopPending = desktopCards.filter((c) => !revealVisibleNow(c))

    const revealDesktopCards = (batch: Element[]) => {
      gsap.to(batch, {
        opacity: 1, y: 0, scale: 1, rotationX: 0,
        duration: 0.5, stagger: 0.08,
        ease: 'back.out(1.3)', force3D: true, overwrite: true,
      })
    }

    if (desktopAlreadyVisible.length) {
      revealDesktopCards(desktopAlreadyVisible)
    }
    if (desktopPending.length) {
      ScrollTrigger.batch(desktopPending, {
        start: 'top 102%',
        once: true,
        interval: 0.06,
        batchMax: 4,
        onEnter: (batch) => revealDesktopCards(batch),
      })
    }

    ScrollTrigger.refresh()

    return () => {
      headingSplit.revert()
      h3Splits.forEach(s => s.revert())
      cardSplits.forEach(s => s.revert())
      tiltRefs.current.clear()
    }
  }, { scope: sectionRef, dependencies: [activeTab], revertOnUpdate: true })

  return (
    <section
      id="education-certificates"
      ref={sectionRef}
      className="py-8 sm:py-20 px-4 sm:px-6 overflow-visible"
    >
      <div className="max-w-6xl mx-auto">

        {/* ── Section Header ──────────────────────────────────────────── */}
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-8 sm:mb-14 gap-4">
          <div>
            <span
              ref={labelRef}
              className="opacity-0 inline-flex items-center gap-2 text-[11px] font-mono uppercase tracking-widest text-neutral-500 mb-3"
            >
              <span className="w-6 h-px bg-neutral-600 inline-block" />
              Background
            </span>

            {/* h2: chars scattered by GSAP on mount */}
            <h2
              ref={headingRef}
              className="text-2xl sm:text-4xl md:text-5xl font-extrabold text-white tracking-tight font-display leading-tight"
            >
              Education &amp; Certifications
            </h2>

            <p
              ref={subRef}
              className="opacity-0 text-neutral-400 text-xs sm:text-sm mt-1 sm:mt-2"
            >
              Latar belakang akademis dan lisensi sertifikasi profesional
            </p>
          </div>

          {/* Filter Tabs */}
          <div ref={tabsRef} className="opacity-0 flex flex-wrap gap-2">
            {(
              [
                { id: 'all', label: `Semua (${educationList.length + certificatesList.length})` },
                { id: 'education', icon: <GraduationCap className="w-3.5 h-3.5" />, label: `Education (${educationList.length})` },
                { id: 'certificates', icon: <Award className="w-3.5 h-3.5" />, label: `Certifications (${certificatesList.length})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                onClick={() => {
                  setActiveTab(tab.id)
                  setShowAllCerts(false)
                }}
                className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 ${
                  activeTab === tab.id
                    ? 'bg-white text-black shadow-lg scale-105'
                    : 'bg-white/5 border border-white/10 text-neutral-400 hover:text-white hover:bg-white/10'
                }`}
              >
                {'icon' in tab ? tab.icon : null}
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* ── Content ─────────────────────────────────────────────────── */}
        <div className="space-y-12 sm:space-y-16">

          {/* SECTION 1: EDUCATION */}
          {(activeTab === 'all' || activeTab === 'education') && (
            <div>
              {/* h3 target — class edu-section-title enables per-element scatter */}
              <div className="flex items-center gap-3 mb-6">
                <div className="w-9 h-9 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center text-white shrink-0">
                  <GraduationCap className="w-4 h-4" />
                </div>
                <h3
                  className="edu-section-title text-xl sm:text-2xl font-bold text-white"
                >
                  Pendidikan Akademis
                </h3>
              </div>

              <div className="grid grid-cols-1 gap-6">
                {educationList.map((edu) => (
                  <div
                    key={edu.id}
                    onMouseMove={handleMouseMove}
                    onMouseLeave={handleMouseLeave}
                    className="gsap-cert-card relative bg-neutral-900/70 md:bg-neutral-900/60 border border-white/10 hover:border-white/30 rounded-2xl p-6 sm:p-8 md:backdrop-blur-xl transition-colors duration-300"
                    style={{ transformPerspective: 900 }}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 mb-4">
                      <div>
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-medium bg-white/10 border border-white/15 text-white mb-3">
                          <BadgeCheck className="w-3.5 h-3.5 text-white" />
                          Official Degree
                        </span>
                        {/* edu-card-title → gets per-card scatter animation */}
                        <h4
                          className="edu-card-title text-xl sm:text-2xl font-bold text-white"
                        >
                          {edu.institution}
                        </h4>
                        <p className="text-sm sm:text-base font-medium text-neutral-300 mt-1">{edu.degree}</p>
                      </div>

                      <div className="flex flex-col sm:items-end gap-1.5 text-xs text-neutral-400 shrink-0">
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/5 border border-white/10 text-neutral-300 font-mono">
                          <Calendar className="w-3.5 h-3.5" />
                          {edu.period}
                        </span>
                        {edu.location && (
                          <span className="inline-flex items-center gap-1 text-neutral-400 mt-1">
                            <MapPin className="w-3.5 h-3.5" />
                            {edu.location}
                          </span>
                        )}
                      </div>
                    </div>

                    <p className="text-neutral-400 text-xs sm:text-sm leading-relaxed border-t border-white/10 pt-4 mb-4">
                      {edu.description}
                    </p>

                    {edu.skills && edu.skills.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {edu.skills.map((skill, idx) => (
                          <span
                            key={idx}
                            className="skill-tag px-2 py-0.5 rounded-md text-[10px] bg-violet-500/10 border border-violet-500/20 text-violet-300 font-mono"
                          >
                            {skill}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* SECTION 2: CERTIFICATIONS */}
          {(activeTab === 'all' || activeTab === 'certificates') && (
            <div>
              <div ref={certsHeadingRef} className="flex items-center gap-3 mb-6">
                <div className="w-9 h-9 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center text-white shrink-0">
                  <Award className="w-4 h-4" />
                </div>
                <h3
                  className="edu-section-title text-xl sm:text-2xl font-bold text-white"
                >
                  Sertifikasi &amp; Lisensi
                </h3>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {displayedCerts.map((cert, index) => (
                  <div
                    key={cert.id}
                    onClick={() => handleOpenCert(cert)}
                    onMouseMove={handleMouseMove}
                    onMouseLeave={handleMouseLeave}
                    className={`gsap-cert-card group relative flex flex-col justify-between bg-neutral-900/70 md:bg-neutral-900/60 border border-white/10 hover:border-white/30 rounded-2xl p-6 md:backdrop-blur-xl transition-all duration-300 cursor-pointer hover:shadow-[0_12px_40px_rgba(255,255,255,0.06)] ${
                      index >= INITIAL_CERT_LIMIT ? 'gsap-cert-card-extra' : ''
                    }`}
                    style={{ transformPerspective: 900 }}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-3">
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-white/10 border border-white/15 text-white">
                          {cert.issueDate}
                        </span>
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-white/5 group-hover:bg-white/15 border border-white/10 text-neutral-300 group-hover:text-white transition-all">
                          {cert.pdfUrl || cert.credentialUrl?.endsWith('.pdf') ? (
                            <>
                              <FileText className="w-3.5 h-3.5 text-emerald-400" /> Lihat PDF
                            </>
                          ) : (
                            <>
                              <Eye className="w-3.5 h-3.5 text-emerald-400" /> Lihat Foto
                            </>
                          )}
                        </span>
                      </div>

                      {/* edu-card-title → per-card scatter */}
                      <h4
                        className="edu-card-title text-base sm:text-lg font-bold text-white mb-1.5 group-hover:text-emerald-300 transition-colors"
                      >
                        {cert.title}
                      </h4>
                      <p className="text-xs text-neutral-400 mb-4 font-medium flex items-center gap-1">
                        <BadgeCheck className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0" />
                        <span>{cert.issuer}</span>
                      </p>
                    </div>

                    <div className="pt-4 border-t border-white/10 flex items-center justify-between gap-2">
                      <div className="flex flex-wrap gap-1.5">
                        {cert.skills?.map((skill, idx) => (
                          <span
                            key={idx}
                            className="skill-tag px-2 py-0.5 rounded-md text-[10px] bg-white/5 border border-white/10 text-neutral-300 font-mono"
                          >
                            {skill}
                          </span>
                        ))}
                      </div>

                      {(cert.pdfUrl || cert.credentialUrl) && (
                        <a
                          href={cert.pdfUrl || cert.credentialUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="p-2 rounded-full border border-white/10 hover:border-white/30 text-neutral-400 hover:text-white transition-colors shrink-0 bg-white/5"
                          title="Lihat / Download PDF"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Show More / Show Less Button */}
              {hasMoreCerts && (
                <div className="mt-8 sm:mt-10 flex justify-center">
                  <button
                    type="button"
                    onClick={handleToggleCerts}
                    className="group relative inline-flex items-center gap-2.5 px-6 py-3 rounded-xl bg-neutral-900/80 hover:bg-neutral-800 border border-white/15 hover:border-emerald-500/40 text-xs sm:text-sm font-semibold text-white transition-all duration-300 shadow-[0_4px_20px_rgba(0,0,0,0.5)] hover:shadow-[0_0_25px_rgba(16,185,129,0.2)] active:scale-95 cursor-pointer backdrop-blur-md"
                  >
                    <span>
                      {showAllCerts
                        ? 'Tampilkan Lebih Sedikit'
                        : `Lihat Lainnya (+${certificatesList.length - INITIAL_CERT_LIMIT})`}
                    </span>
                    {showAllCerts ? (
                      <ChevronUp className="w-4 h-4 text-emerald-400 transition-transform duration-300 group-hover:-translate-y-0.5" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-emerald-400 transition-transform duration-300 group-hover:translate-y-0.5" />
                    )}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* ── Certificate Photo & PDF Document Modal Overlay ─────────────────── */}
      <div
        ref={certModalRef}
        className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-6 bg-black/90"
        style={{
          display: 'none',
          opacity: 0,
          WebkitBackdropFilter: 'blur(24px)',
          backdropFilter: 'blur(24px)',
        }}
        onClick={(e) => { if (e.target === certModalRef.current) handleCloseCert() }}
        role="dialog"
        aria-modal="true"
        aria-label="Certificate Document Preview"
      >
        <div className="relative max-w-5xl w-full bg-neutral-900/95 border border-white/15 rounded-3xl overflow-hidden shadow-[0_30px_100px_rgba(0,0,0,0.9)] flex flex-col max-h-[95vh]">
          {/* Close button */}
          <button
            onClick={handleCloseCert}
            className="absolute top-4 right-4 z-20 p-2.5 rounded-full border border-white/20 bg-black/70 text-white hover:bg-white/20 transition-colors shadow-lg"
            aria-label="Close Preview"
          >
            <X className="w-5 h-5" />
          </button>

          {/* Document / Image Container */}
          <div className="relative w-full flex-1 bg-black flex items-center justify-center p-2 sm:p-5 overflow-hidden">
            {selectedCert?.image ? (
              <img
                src={selectedCert.image}
                alt={selectedCert.title}
                className="max-h-[70vh] sm:max-h-[75vh] w-auto max-w-full object-contain rounded-xl shadow-2xl border border-white/10"
              />
            ) : selectedCert && (selectedCert.pdfUrl || selectedCert.credentialUrl?.endsWith('.pdf')) ? (
              <div className="w-full aspect-[1.414/1] max-h-[70vh] sm:max-h-[75vh] rounded-xl overflow-hidden border border-white/10 bg-neutral-950 shadow-2xl">
                <iframe
                  src={`${selectedCert.pdfUrl || selectedCert.credentialUrl}#toolbar=0&navpanes=0&scrollbar=0&view=Fit`}
                  className="w-full h-full border-0 overflow-hidden"
                  title={selectedCert.title}
                />
              </div>
            ) : selectedCert ? (
              <img
                src="/ponpes.webp"
                alt={selectedCert.title || 'Certificate'}
                className="max-h-[65vh] w-auto max-w-full object-contain rounded-xl shadow-2xl"
              />
            ) : null}
          </div>

          {/* Info Details */}
          {selectedCert && (
            <div className="p-5 sm:p-7 bg-neutral-950 border-t border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <span className="text-[11px] font-mono uppercase tracking-widest text-emerald-400 font-semibold mb-1 flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5" />
                  {selectedCert.issuer} — {selectedCert.issueDate}
                </span>
                <h3 className="text-xl sm:text-2xl font-extrabold text-white font-display">
                  {selectedCert.title}
                </h3>
                {selectedCert.skills && selectedCert.skills.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-2.5">
                    {selectedCert.skills.map((s, idx) => (
                      <span key={idx} className="text-[10px] font-mono px-2.5 py-0.5 rounded-md border border-white/15 bg-white/5 text-neutral-300">
                        {s}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {(selectedCert.pdfUrl || selectedCert.credentialUrl) && (
                <a
                  href={selectedCert.pdfUrl || selectedCert.credentialUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 bg-white text-black px-6 py-2.5 rounded-full text-xs font-bold hover:bg-neutral-200 transition-colors shrink-0 shadow-lg"
                >
                  <Download className="w-4 h-4" /> Download / Buka PDF
                </a>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
