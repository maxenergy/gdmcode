/**
 * Scenario index - exports all available UAT scenarios
 */

export { getFeatureDevelopmentScenarios, getFeatureDevelopmentScenarioById } from './FeatureDevelopmentScenarios'
export { getBugResolutionScenarios, getBugResolutionScenarioById } from './BugResolutionScenarios'

import { WorkflowScenario } from '../types'
import { getFeatureDevelopmentScenarios } from './FeatureDevelopmentScenarios'
import { getBugResolutionScenarios } from './BugResolutionScenarios'

/**
 * Get all available UAT scenarios
 */
export function getAllScenarios(): WorkflowScenario[] {
	return [
		...getFeatureDevelopmentScenarios(),
		...getBugResolutionScenarios()
	]
}

/**
 * Get scenario by ID from all available scenarios
 */
export function getScenarioById(id: string): WorkflowScenario | undefined {
	return getAllScenarios().find(scenario => scenario.id === id)
}

/**
 * Get scenarios by category
 */
export function getScenariosByCategory(category: string): WorkflowScenario[] {
	return getAllScenarios().filter(scenario => scenario.category === category)
}

/**
 * Get scenarios by complexity
 */
export function getScenariosByComplexity(complexity: 'simple' | 'moderate' | 'complex'): WorkflowScenario[] {
	return getAllScenarios().filter(scenario => scenario.complexity === complexity)
}