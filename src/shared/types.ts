// Re-export commonly used types for easier importing
export type { Mode } from './modes'
export type { ModeConfig } from './modes'

// Common mode constants for testing and integration
export const CommonModes = {
	Code: 'code',
	Debug: 'debug',
	Architect: 'architect',
	Ask: 'ask',
	Orchestrator: 'orchestrator'
} as const

export type CommonMode = typeof CommonModes[keyof typeof CommonModes]