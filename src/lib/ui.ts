import type { Condition, WaterColour } from '../types'

export const CONDITION_COLOUR: Record<Condition, string> = {
  Good: '#22c55e',
  Fair: '#f59e0b',
  Poor: '#ef4444',
}

export const CONDITION_HINT: Record<Condition, string> = {
  Good: 'Healthy: water is steady, little algae, mostly clear',
  Fair: 'Needs watching: some algae or cloudiness',
  Poor: 'Under stress: shrinking, lots of algae, or murky',
}

export const WATER_SWATCH: Record<WaterColour, string> = {
  Blue: '#2f7fc1',
  'Greenish Blue': '#2a9d8f',
  Green: '#5b9b3c',
  'Olive/Brown': '#8a7a3a',
}

export const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
