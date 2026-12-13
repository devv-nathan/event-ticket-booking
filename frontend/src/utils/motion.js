import { useGSAP } from '@gsap/react'
import { gsap } from 'gsap'
import { Flip } from 'gsap/Flip'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { SplitText } from 'gsap/SplitText'

if (typeof window !== 'undefined') {
  gsap.registerPlugin(useGSAP, ScrollTrigger, SplitText, Flip)
}

export { gsap, useGSAP, ScrollTrigger, SplitText, Flip }

export function prefersReducedMotion() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return true
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export function shouldAnimate() {
  if (typeof window === 'undefined') return false
  if (import.meta.env?.MODE === 'test') return false
  if (typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent || '')) {
    return false
  }
  return !prefersReducedMotion()
}

export function supportsDesktopPointer() {
  if (!shouldAnimate()) return false
  return Boolean(window.matchMedia?.('(hover: hover) and (pointer: fine)').matches)
}

export function splitHeadlineReveal(headingEl, delay = 0) {
  if (!headingEl || !shouldAnimate()) return null
  return SplitText.create(headingEl, {
    type: 'words, chars',
    aria: 'auto',
    onSplit(self) {
      return gsap.from(self.chars, {
        y: 22,
        opacity: 0,
        rotateX: -24,
        duration: 0.55,
        stagger: 0.024,
        delay,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
      })
    },
  })
}

export function useMagneticPrimaryButtons(scopeRef, dependencies = []) {
  useGSAP(
    (_context, contextSafe) => {
      if (!scopeRef?.current || !supportsDesktopPointer()) return undefined
      const buttons = Array.from(scopeRef.current.querySelectorAll('.btn-primary'))
      if (!buttons.length) return undefined

      const cleanups = buttons.map((btn) => {
        const moveX = gsap.quickTo(btn, 'x', { duration: 0.24, ease: 'power3.out' })
        const moveY = gsap.quickTo(btn, 'y', { duration: 0.24, ease: 'power3.out' })

        const onMove = contextSafe((e) => {
          if (btn.disabled) return
          const rect = btn.getBoundingClientRect()
          const relX = (e.clientX - (rect.left + rect.width / 2)) / (rect.width / 2)
          const relY = (e.clientY - (rect.top + rect.height / 2)) / (rect.height / 2)
          moveX(Math.max(-6, Math.min(6, relX * 6)))
          moveY(Math.max(-5, Math.min(5, relY * 5)))
        })

        const onLeave = contextSafe(() => {
          gsap.to(btn, {
            x: 0,
            y: 0,
            duration: 0.4,
            ease: 'elastic.out(1, 0.45)',
            clearProps: 'transform',
          })
        })

        btn.addEventListener('pointermove', onMove)
        btn.addEventListener('pointerleave', onLeave)
        return () => {
          btn.removeEventListener('pointermove', onMove)
          btn.removeEventListener('pointerleave', onLeave)
        }
      })

      return () => {
        cleanups.forEach((fn) => fn())
      }
    },
    { scope: scopeRef, dependencies, revertOnUpdate: true },
  )
}

export function pressButtonFeedback(buttonEl, isDown) {
  if (!buttonEl || buttonEl.disabled || !shouldAnimate()) return
  if (isDown) {
    gsap.to(buttonEl, { scale: 0.97, duration: 0.09, ease: 'power2.out', overwrite: 'auto' })
  } else {
    gsap.to(buttonEl, {
      scale: 1,
      duration: 0.24,
      ease: 'back.out(2.2)',
      overwrite: 'auto',
      clearProps: 'transform',
    })
  }
}

function formatAnimatedSeatLabel(count) {
  if (count <= 0) return 'Sold out'
  if (count <= 5) return `Only ${count} left`
  return `${count} seats left`
}

export function animateSeatCounter(badgeEl, fromSeats, toSeats) {
  if (!badgeEl || fromSeats === toSeats || !shouldAnimate()) return () => {}

  const counter = { value: fromSeats }
  const tl = gsap.timeline()

  tl.fromTo(
    badgeEl,
    { scale: 1.18 },
    { scale: 1, duration: 0.45, ease: 'back.out(2.4)', clearProps: 'transform' },
    0,
  ).to(
    counter,
    {
      value: toSeats,
      duration: 0.38,
      ease: 'power2.out',
      onUpdate: () => {
        if (badgeEl) {
          badgeEl.textContent = formatAnimatedSeatLabel(Math.round(counter.value))
        }
      },
      onComplete: () => {
        if (badgeEl) {
          badgeEl.textContent = formatAnimatedSeatLabel(toSeats)
        }
      },
    },
    0,
  )

  return () => {
    tl.kill()
    if (badgeEl) {
      badgeEl.textContent = formatAnimatedSeatLabel(toSeats)
    }
  }
}

export function animateModalClose(backdropEl, panelEl, onDone) {
  if (!backdropEl || !panelEl || !shouldAnimate()) {
    onDone()
    return
  }

  const tl = gsap.timeline({ onComplete: onDone })
  tl.to(panelEl, { opacity: 0, y: 14, scale: 0.97, duration: 0.19, ease: 'power2.in' }, 0).to(
    backdropEl,
    { opacity: 0, duration: 0.19, ease: 'power2.in' },
    0,
  )
}
