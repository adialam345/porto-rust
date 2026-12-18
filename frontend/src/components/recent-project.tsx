import { useRef } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useGSAP } from '@gsap/react'
import { Safari } from "@/components/ui/safari"
import { ShineBorder } from "./ui/shine-border"
import { usePortfolioData, type ProjectItem } from "@/lib/portfolio-store"

if (typeof window !== 'undefined') {
  gsap.registerPlugin(ScrollTrigger, useGSAP)
}

export function SafariDemo({ initialProjects }: { initialProjects?: ProjectItem[] }) {
  const { projectsList } = usePortfolioData(initialProjects ? { projectsList: initialProjects } : undefined)
  const visibleProjects = projectsList.filter(p => p.isActive !== false)
  const featuredProject = visibleProjects.find(p => p.isFeatured) || visibleProjects[0] || {
    title: 'PONPES MIFTAHUL HUDA | WEBSITE',
    description: 'Sebuah sistem informasi berbasis web menggunakan Laravel untuk manajemen lembaga pendidikan.',
    image: '/ponpes.webp',
    link: 'https://miftahulhudadoho.or.id/'
  }

  const containerRef = useRef<HTMLDivElement>(null)
  const cardRef = useRef<HTMLDivElement>(null)

  useGSAP(() => {
    if (!containerRef.current || !cardRef.current) return

    const isMobileOrTouch = window.matchMedia('(max-width: 767px), (pointer: coarse)').matches
    const triggerPct = isMobileOrTouch ? 0.72 : 0.92
    // Animate in with gsap.from() only if still below the viewport so SSR content is never stuck hidden
    const alreadyVisible = containerRef.current.getBoundingClientRect().top < window.innerHeight * triggerPct
    if (!alreadyVisible) {
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: containerRef.current,
          start: isMobileOrTouch ? 'top 72%' : 'top 88%',
          once: true,
        },
        defaults: { ease: 'power3.out' }
      })

      tl.from('.safari-heading', { opacity: 0, y: 20, duration: 0.4 }, 0)
        .from('.safari-sub', { opacity: 0, y: 14, duration: 0.4 }, 0.05)
        .from(cardRef.current, { opacity: 0, y: 18, scale: 0.96, duration: 0.45 }, 0.08)
    }

    // 3D Magnetic tilt on hover
    const el = cardRef.current
    const handleMove = (e: MouseEvent) => {
      const rect = el.getBoundingClientRect()
      const cx = rect.left + rect.width / 2
      const cy = rect.top + rect.height / 2
      const dx = (e.clientX - cx) / (rect.width / 2)
      const dy = (e.clientY - cy) / (rect.height / 2)
      gsap.to(el, {
        rotationY: dx * 7,
        rotationX: -dy * 7,
        transformPerspective: 800,
        scale: 1.02,
        duration: 0.4,
        ease: 'power2.out',
        overwrite: 'auto',
      })
    }
    const handleLeave = () => {
      gsap.to(el, {
        rotationY: 0,
        rotationX: 0,
        scale: 1,
        duration: 0.6,
        ease: 'power3.out',
        overwrite: 'auto',
      })
    }

    el.addEventListener('mousemove', handleMove)
    el.addEventListener('mouseleave', handleLeave)
  }, { scope: containerRef })

  return (
    <div ref={containerRef} className="w-full py-4 sm:py-12 my-2 sm:my-6">
      <h2 className="safari-heading text-xl sm:text-3xl md:text-4xl lg:text-5xl font-extrabold tracking-tight font-display mb-3 flex justify-center items-center px-4 text-center text-white break-words leading-snug">
        {featuredProject.title || "Latest Projects"}
      </h2>
      <p className="safari-sub mt-6 text-sm sm:text-base md:text-lg lg:text-xl text-center text-neutral-300 max-w-2xl mb-10 mx-auto px-4 leading-relaxed text-balance">
        {featuredProject.description}
      </p>
      <div 
        ref={cardRef}
        className="relative w-full flex items-center justify-center px-3 sm:px-8"
      >
        <ShineBorder
          borderWidth={2}
          className="relative flex flex-col items-center justify-center overflow-hidden rounded-lg border bg-background md:shadow-xl w-full max-w-4xl lg:w-3/5"
          color={["#d9e9f6", "#2b6684", "#7caac2"]}
        >
          <Safari
            url={featuredProject.link || "https://miftahulhudadoho.or.id/"}
            className="w-full h-auto"
            imageSrc={featuredProject.image || "/ponpes.webp"}
          />
        </ShineBorder>
      </div>
    </div>
  )
}

