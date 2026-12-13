import { useRef } from 'react'
import { gsap, supportsDesktopPointer, useGSAP } from '../utils/motion'

export function CustomCursor() {
  const scopeRef = useRef(null)
  const ringRef = useRef(null)
  const dotRef = useRef(null)

  useGSAP(
    (_context, contextSafe) => {
      if (!supportsDesktopPointer() || !ringRef.current || !dotRef.current) return undefined

      const ring = ringRef.current
      const dot = dotRef.current
      let visible = false

      const ringX = gsap.quickTo(ring, 'x', { duration: 0.2, ease: 'power3.out' })
      const ringY = gsap.quickTo(ring, 'y', { duration: 0.2, ease: 'power3.out' })
      const dotX = gsap.quickTo(dot, 'x', { duration: 0.05, ease: 'none' })
      const dotY = gsap.quickTo(dot, 'y', { duration: 0.05, ease: 'none' })

      const onMove = contextSafe((e) => {
        if (!visible) {
          visible = true
          gsap.to([ring, dot], { opacity: 1, duration: 0.18, overwrite: 'auto' })
        }
        ringX(e.clientX)
        ringY(e.clientY)
        dotX(e.clientX)
        dotY(e.clientY)

        const interactive = e.target?.closest?.(
          'a, button, [data-ticket-card], input, select, textarea',
        )
        gsap.to(ring, {
          scale: interactive ? 1.5 : 1,
          duration: 0.18,
          ease: 'power2.out',
          overwrite: 'auto',
        })
      })

      const onDown = contextSafe(() => {
        gsap.to(ring, { scale: 0.82, duration: 0.1, overwrite: 'auto' })
      })

      const onUp = contextSafe(() => {
        gsap.to(ring, { scale: 1, duration: 0.18, overwrite: 'auto' })
      })

      const onLeave = contextSafe(() => {
        visible = false
        gsap.to([ring, dot], { opacity: 0, duration: 0.16, overwrite: 'auto' })
      })

      window.addEventListener('pointermove', onMove)
      window.addEventListener('pointerdown', onDown)
      window.addEventListener('pointerup', onUp)
      document.addEventListener('mouseleave', onLeave)

      return () => {
        window.removeEventListener('pointermove', onMove)
        window.removeEventListener('pointerdown', onDown)
        window.removeEventListener('pointerup', onUp)
        document.removeEventListener('mouseleave', onLeave)
      }
    },
    { scope: scopeRef },
  )

  return (
    <div ref={scopeRef} aria-hidden="true" className="custom-cursor">
      <div ref={ringRef} className="custom-cursor-ring" />
      <div ref={dotRef} className="custom-cursor-dot" />
    </div>
  )
}
