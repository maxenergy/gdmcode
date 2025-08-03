/**
 * User Acceptance Testing Framework - Main Export
 */

// Core classes
export { UATExecutor } from './UATExecutor'
export { UATReporter } from './UATReporter'
export { UATRunner } from './run-uat'

// Types
export * from './types'

// Personas
export * from './personas'

// Scenarios
export * from './scenarios'

// Utilities
export { getAllScenarios, getScenarioById, getScenariosByCategory, getScenariosByComplexity } from './scenarios'
export { getAllPersonas, getPersonaById, getPersonasByExperience, getPersonasByWorkflowStyle } from './personas'