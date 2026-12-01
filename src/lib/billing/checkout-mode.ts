'use client'
import { useEffect, useReducer } from 'react'
import { usePathname } from 'next/navigation'
// "Came to pay" mode: a person who arrives from "Suscribirme" sees only the
// payment on the Billing page — the setup wizard, the guided tour and the
// setup offer wait. It lasts while they stay on Settings (a reload too) and
// ends when the payment is done and acknowledged; going to another page of
// the panel lets the wizard open as usual.

const KEY = 'whasalia:checkout'
const EVENT = 'whasalia:checkout-change'

function read(): boolean {
  try {
    return sessionStorage.getItem(KEY) === '1'
  } catch {
    return false
  }
}

/** True while the person is paying (only on the Settings page). */
export function inCheckout(pathname: string | null | undefined): boolean {
  if (typeof window === 'undefined' || !pathname?.startsWith('/settings')) return false
  return read() || new URLSearchParams(window.location.search).get('subscribe') === '1'
}

export function startCheckout() {
  try {
    sessionStorage.setItem(KEY, '1')
  } catch {
    // private mode: the URL flag still covers the first load
  }
  window.dispatchEvent(new Event(EVENT))
}

export function endCheckout() {
  try {
    sessionStorage.removeItem(KEY)
  } catch {
    // nothing stored
  }
  window.dispatchEvent(new Event(EVENT))
}

/** Calls `fn` whenever the mode starts or ends. */
export function onCheckoutChange(fn: () => void): () => void {
  window.addEventListener(EVENT, fn)
  return () => window.removeEventListener(EVENT, fn)
}

/** React: whether the person is paying right now (re-renders when it starts or ends). */
export function useInCheckout(): boolean {
  const pathname = usePathname()
  const [, bump] = useReducer((n: number) => n + 1, 0)
  useEffect(() => onCheckoutChange(bump), [])
  return inCheckout(pathname)
}
