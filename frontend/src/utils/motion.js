import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

let pluginRegistered = false

function ensureScrollTrigger() {
  if (!pluginRegistered && typeof window !== 'undefined') {
    gsap.registerPlugin(ScrollTrigger)
    pluginRegistered = true
  }
}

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

export function animateHeroEntrance(scopeEl, selector = '[data-hero-animate]') {
  if (!scopeEl || !shouldAnimate()) return () => {}
  const targets = scopeEl.querySelectorAll(selector)
  if (!targets.length) return () => {}

  const ctx = gsap.context(() => {
    gsap.from(targets, {
      y: 22,
      opacity: 0,
      duration: 0.62,
      stagger: 0.08,
      ease: 'power3.out',
      clearProps: 'transform,opacity',
    })
  }, scopeEl)

  return () => ctx.revert()
}

export function animatePageEnter(pageEl) {
  if (!pageEl || !shouldAnimate()) return () => {}

  const ctx = gsap.context(() => {
    gsap.fromTo(
      pageEl,
      { opacity: 0, y: 12 },
      {
        opacity: 1,
        y: 0,
        duration: 0.34,
        ease: 'power2.out',
        clearProps: 'transform,opacity',
      },
    )
  }, pageEl)

  return () => ctx.revert()
}

export function animateCardsOnScroll(containerEl, selector = '[data-ticket-card]') {
  if (!containerEl || !shouldAnimate()) return () => {}
  const cards = Array.from(containerEl.querySelectorAll(selector))
  if (!cards.length) return () => {}

  ensureScrollTrigger()

  const ctx = gsap.context(() => {
    gsap.set(cards, { opacity: 0, y: 26, scale: 0.975 })
    ScrollTrigger.batch(cards, {
      start: 'top 95%',
      once: true,
      batchMax: 6,
      onEnter: (batch) => {
        gsap.to(batch, {
          opacity: 1,
          y: 0,
          scale: 1,
          duration: 0.5,
          stagger: 0.08,
          ease: 'power3.out',
          overwrite: 'auto',
          clearProps: 'transform,opacity',
        })
      },
    })
    ScrollTrigger.refresh()
  }, containerEl)

  return () => ctx.revert()
}

export function bindTicketInteraction(cardEl) {
  if (!cardEl || !shouldAnimate()) return () => {}
  const canHover = window.matchMedia?.('(hover: hover)').matches

  function onEnter() {
    if (!canHover) return
    gsap.to(cardEl, { y: -4, duration: 0.22, ease: 'power2.out', overwrite: 'auto' })
  }

  function onLeave() {
    gsap.to(cardEl, {
      y: 0,
      scale: 1,
      duration: 0.26,
      ease: 'power2.out',
      overwrite: 'auto',
      clearProps: 'transform',
    })
  }

  function onPointerDown(e) {
    if (e.target.closest('button, a, input, select')) return
    gsap.to(cardEl, { scale: 0.988, duration: 0.1, ease: 'power2.out', overwrite: 'auto' })
  }

  function onPointerUp() {
    gsap.to(cardEl, {
      scale: 1,
      duration: 0.24,
      ease: 'back.out(2)',
      overwrite: 'auto',
    })
  }

  cardEl.addEventListener('mouseenter', onEnter)
  cardEl.addEventListener('mouseleave', onLeave)
  cardEl.addEventListener('pointerdown', onPointerDown)
  cardEl.addEventListener('pointerup', onPointerUp)

  return () => {
    cardEl.removeEventListener('mouseenter', onEnter)
    cardEl.removeEventListener('mouseleave', onLeave)
    cardEl.removeEventListener('pointerdown', onPointerDown)
    cardEl.removeEventListener('pointerup', onPointerUp)
    gsap.killTweensOf(cardEl)
  }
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

export function animateModalOpen(backdropEl, panelEl) {
  if (!backdropEl || !panelEl || !shouldAnimate()) return () => {}

  const tl = gsap.timeline()
  tl.fromTo(
    backdropEl,
    { opacity: 0 },
    { opacity: 1, duration: 0.22, ease: 'power2.out', clearProps: 'opacity' },
    0,
  ).fromTo(
    panelEl,
    { opacity: 0, y: 24, scale: 0.96 },
    {
      opacity: 1,
      y: 0,
      scale: 1,
      duration: 0.34,
      ease: 'power3.out',
      clearProps: 'transform,opacity',
    },
    0.02,
  )

  return () => tl.kill()
}

export function animateModalClose(backdropEl, panelEl, onDone) {
  if (!backdropEl || !panelEl || !shouldAnimate()) {
    onDone()
    return
  }

  const tl = gsap.timeline({ onComplete: onDone })
  tl.to(
    panelEl,
    { opacity: 0, y: 14, scale: 0.97, duration: 0.19, ease: 'power2.in' },
    0,
  ).to(
    backdropEl,
    { opacity: 0, duration: 0.19, ease: 'power2.in' },
    0,
  )
}
