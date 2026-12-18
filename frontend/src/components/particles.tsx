'use client'

import { useEffect, useRef } from 'react'

export function ParticleBackground() {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const ctx = canvas.getContext('2d', { alpha: true })
    if (!ctx) return

    if (typeof window === 'undefined') return

    canvas.width = window.innerWidth
    canvas.height = window.innerHeight

    const isMobile = window.innerWidth < 768 || window.matchMedia('(pointer: coarse)').matches
    const count = isMobile ? 18 : 65

    const particles: Array<{
      x: number
      y: number
      size: number
      speedX: number
      speedY: number
    }> = []

    const stepScale = isMobile ? 1.8 : 1
    for (let i = 0; i < count; i++) {
      particles.push({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        size: Math.random() * 1.8 + 0.5,
        speedX: (Math.random() - 0.5) * 0.4 * stepScale,
        speedY: (Math.random() - 0.5) * 0.4 * stepScale
      })
    }

    let animationId: number
    let isVisible = true
    let isSphereDragging = false
    let lastTime = 0
    const minInterval = isMobile ? 42 : 0

    function animate(now = 0) {
      if (!ctx || !canvas || !isVisible || isSphereDragging) return
      animationId = requestAnimationFrame(animate)
      if (minInterval && now - lastTime < minInterval) return
      lastTime = now

      ctx.clearRect(0, 0, canvas.width, canvas.height)
      
      ctx.fillStyle = 'rgba(255, 255, 255, 0.4)'
      particles.forEach(particle => {
        particle.x += particle.speedX
        particle.y += particle.speedY

        if (particle.x > canvas.width) particle.x = 0
        if (particle.x < 0) particle.x = canvas.width
        if (particle.y > canvas.height) particle.y = 0
        if (particle.y < 0) particle.y = canvas.height

        ctx.beginPath()
        ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2)
        ctx.fill()
      })
    }

    animate()

    const handleResize = () => {
      if (typeof window === 'undefined' || !canvas) return
      if (window.innerWidth !== canvas.width || Math.abs(window.innerHeight - canvas.height) > 80) {
        canvas.width = window.innerWidth
        canvas.height = window.innerHeight
      }
    }

    const handleVisibilityChange = () => {
      if (document.hidden) {
        isVisible = false
        cancelAnimationFrame(animationId)
      } else {
        isVisible = true
        animate()
      }
    }

    const handleSphereDrag = (e: Event) => {
      const dragging = Boolean((e as CustomEvent<boolean>).detail)
      isSphereDragging = dragging
      if (dragging) {
        cancelAnimationFrame(animationId)
      } else if (isVisible && !document.hidden) {
        animate()
      }
    }

    window.addEventListener('resize', handleResize)
    document.addEventListener('visibilitychange', handleVisibilityChange)
    window.addEventListener('portfolio:sphere-drag', handleSphereDrag)

    return () => {
      cancelAnimationFrame(animationId)
      window.removeEventListener('resize', handleResize)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      window.removeEventListener('portfolio:sphere-drag', handleSphereDrag)
    }
  }, [])

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 pointer-events-none z-0"
    />
  )
}


