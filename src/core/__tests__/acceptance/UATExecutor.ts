/**
 * User Acceptance Test Executor
 * Orchestrates the execution of UAT scenarios and collects metrics
 */

import { EventEmitter } from 'events'
import {
	WorkflowScenario,
	UserPersona,
	TestExecution,
	TestResult,
	UserFeedback,
	PerformanceMetrics,
	TestArtifact,
	UATConfiguration,
	ValidationPoint,
	WorkflowStep
} from './types'

export class UATExecutor extends EventEmitter {
	private executions: Map<string, TestExecution> = new Map()
	private configuration: UATConfiguration
	private isRunning: boolean = false

	constructor(configuration: UATConfiguration) {
		super()
		this.configuration = configuration
	}

	/**
	 * Execute a single UAT scenario for a specific persona
	 */
	async executeScenario(
		scenario: WorkflowScenario,
		persona: UserPersona,
		options: {
			mode?: 'automated' | 'interactive' | 'hybrid'
			collectMetrics?: boolean
			timeout?: number
		} = {}
	): Promise<TestExecution> {
		const executionId = `${scenario.id}-${persona.id}-${Date.now()}`
		const execution: TestExecution = {
			id: executionId,
			scenarioId: scenario.id,
			personaId: persona.id,
			startTime: new Date(),
			status: 'running',
			results: [],
			metrics: this.initializeMetrics(),
			feedback: this.initializeFeedback(),
			artifacts: []
		}

		this.executions.set(executionId, execution)
		this.emit('execution:started', execution)

		try {
			// Execute each step in the scenario
			for (const step of scenario.steps) {
				await this.executeStep(execution, step, persona, options)
				
				// Check if execution was cancelled
				if (execution.status === 'cancelled') {
					break
				}
			}

			// Collect final metrics and feedback
			if (options.collectMetrics !== false) {
				await this.collectFinalMetrics(execution, scenario, persona)
			}

			// Validate expected outcomes
			await this.validateOutcomes(execution, scenario)

			execution.status = execution.results.every(r => r.passed) ? 'completed' : 'failed'
			execution.endTime = new Date()

			this.emit('execution:completed', execution)
			return execution

		} catch (error) {
			execution.status = 'failed'
			execution.endTime = new Date()
			this.emit('execution:failed', execution, error)
			throw error
		}
	}

	/**
	 * Execute multiple scenarios in batch
	 */
	async executeBatch(
		scenarios: WorkflowScenario[],
		personas: UserPersona[],
		options: {
			parallel?: boolean
			maxConcurrency?: number
			collectMetrics?: boolean
		} = {}
	): Promise<TestExecution[]> {
		this.isRunning = true
		const executions: TestExecution[] = []

		try {
			if (options.parallel) {
				// Execute scenarios in parallel with concurrency limit
				const maxConcurrency = options.maxConcurrency || 3
				const batches = this.createBatches(scenarios, personas, maxConcurrency)

				for (const batch of batches) {
					const batchPromises = batch.map(({ scenario, persona }) =>
						this.executeScenario(scenario, persona, options)
					)
					const batchResults = await Promise.all(batchPromises)
					executions.push(...batchResults)
				}
			} else {
				// Execute scenarios sequentially
				for (const scenario of scenarios) {
					for (const persona of personas) {
						const execution = await this.executeScenario(scenario, persona, options)
						executions.push(execution)
					}
				}
			}

			this.emit('batch:completed', executions)
			return executions

		} finally {
			this.isRunning = false
		}
	}

	/**
	 * Execute a single step within a scenario
	 */
	private async executeStep(
		execution: TestExecution,
		step: WorkflowStep,
		persona: UserPersona,
		options: any
	): Promise<void> {
		const stepStartTime = Date.now()
		this.emit('step:started', execution, step)

		try {
			// Simulate user actions based on persona preferences
			await this.simulateUserActions(execution, step, persona, options)

			// Execute system actions
			await this.executeSystemActions(execution, step)

			// Validate step results
			await this.validateStep(execution, step)

			const stepDuration = Date.now() - stepStartTime
			this.updateMetrics(execution, step, stepDuration)

			this.emit('step:completed', execution, step)

		} catch (error) {
			this.emit('step:failed', execution, step, error)
			throw error
		}
	}

	/**
	 * Simulate user actions based on persona characteristics
	 */
	private async simulateUserActions(
		execution: TestExecution,
		step: WorkflowStep,
		persona: UserPersona,
		options: any
	): Promise<void> {
		for (const action of step.userActions) {
			// Adjust action execution based on persona preferences
			const adjustedAction = this.adjustActionForPersona(action, persona)
			
			// Simulate action execution time based on persona experience
			const actionTime = this.calculateActionTime(adjustedAction, persona)
			await this.delay(actionTime)

			// Record user interaction
			this.recordUserInteraction(execution, step, adjustedAction)
		}
	}

	/**
	 * Execute system actions (mocked for UAT)
	 */
	private async executeSystemActions(
		execution: TestExecution,
		step: WorkflowStep
	): Promise<void> {
		for (const action of step.systemActions) {
			// Simulate system processing time
			await this.delay(Math.min(action.expectedDuration, 5000)) // Cap at 5 seconds for testing

			// Create mock artifacts based on action type
			const artifacts = this.createMockArtifacts(action, step)
			execution.artifacts.push(...artifacts)

			// Simulate success/failure based on configuration
			const success = Math.random() > 0.1 // 90% success rate for testing
			if (!success) {
				throw new Error(`System action failed: ${action.description}`)
			}
		}
	}

	/**
	 * Validate step execution against validation points
	 */
	private async validateStep(
		execution: TestExecution,
		step: WorkflowStep
	): Promise<void> {
		for (const validationPoint of step.validationPoints) {
			const result = await this.executeValidation(execution, step, validationPoint)
			execution.results.push(result)
		}
	}

	/**
	 * Execute a specific validation point
	 */
	private async executeValidation(
		execution: TestExecution,
		step: WorkflowStep,
		validation: ValidationPoint
	): Promise<TestResult> {
		const result: TestResult = {
			stepId: step.id,
			validationId: validation.id,
			passed: false,
			actualValue: null,
			expectedValue: validation.criteria,
			message: '',
			timestamp: new Date()
		}

		try {
			// Simulate validation logic based on type
			switch (validation.type) {
				case 'functional':
					result.passed = this.validateFunctional(execution, validation)
					break
				case 'performance':
					result.passed = this.validatePerformance(execution, validation)
					break
				case 'quality':
					result.passed = this.validateQuality(execution, validation)
					break
				case 'usability':
					result.passed = this.validateUsability(execution, validation)
					break
			}

			result.message = result.passed ? 'Validation passed' : 'Validation failed'
			return result

		} catch (error) {
			result.passed = false
			result.message = `Validation error: ${error.message}`
			return result
		}
	}

	/**
	 * Validate expected outcomes for the entire scenario
	 */
	private async validateOutcomes(
		execution: TestExecution,
		scenario: WorkflowScenario
	): Promise<void> {
		for (const outcome of scenario.expectedOutcomes) {
			const result: TestResult = {
				stepId: 'scenario-outcome',
				validationId: outcome.id,
				passed: this.validateOutcome(execution, outcome),
				actualValue: execution.artifacts,
				expectedValue: outcome.criteria,
				message: `Outcome validation: ${outcome.description}`,
				timestamp: new Date()
			}
			execution.results.push(result)
		}
	}

	/**
	 * Collect final metrics and user feedback
	 */
	private async collectFinalMetrics(
		execution: TestExecution,
		scenario: WorkflowScenario,
		persona: UserPersona
	): Promise<void> {
		// Calculate final timing metrics
		const totalDuration = execution.endTime 
			? execution.endTime.getTime() - execution.startTime.getTime()
			: Date.now() - execution.startTime.getTime()

		execution.metrics.timing.totalDuration = totalDuration

		// Simulate user feedback based on persona and execution results
		execution.feedback = this.generatePersonaFeedback(execution, persona, scenario)

		// Calculate quality metrics based on artifacts
		execution.metrics.quality = this.calculateQualityMetrics(execution)

		// Calculate productivity metrics
		execution.metrics.productivity = this.calculateProductivityMetrics(execution, scenario)
	}

	/**
	 * Helper methods for validation
	 */
	private validateFunctional(execution: TestExecution, validation: ValidationPoint): boolean {
		const criteria = validation.criteria.functional
		if (!criteria) return true

		// Simulate functional validation
		return criteria.outputExists && criteria.outputCorrect && criteria.noErrors
	}

	private validatePerformance(execution: TestExecution, validation: ValidationPoint): boolean {
		const criteria = validation.criteria.performance
		if (!criteria) return true

		// Simulate performance validation
		const duration = execution.metrics.timing.totalDuration
		return duration <= criteria.maxDurationMs
	}

	private validateQuality(execution: TestExecution, validation: ValidationPoint): boolean {
		const criteria = validation.criteria.quality
		if (!criteria) return true

		// Simulate quality validation
		return execution.metrics.quality.codeQuality >= criteria.codeQualityScore
	}

	private validateUsability(execution: TestExecution, validation: ValidationPoint): boolean {
		const criteria = validation.criteria.usability
		if (!criteria) return true

		// Simulate usability validation
		return execution.feedback.satisfaction.overall >= criteria.userSatisfaction
	}

	private validateOutcome(execution: TestExecution, outcome: any): boolean {
		// Simulate outcome validation based on priority and type
		if (outcome.priority === 'must-have') {
			return Math.random() > 0.05 // 95% success for must-have outcomes
		} else if (outcome.priority === 'should-have') {
			return Math.random() > 0.15 // 85% success for should-have outcomes
		} else {
			return Math.random() > 0.3 // 70% success for nice-to-have outcomes
		}
	}

	/**
	 * Helper methods for persona-based adjustments
	 */
	private adjustActionForPersona(action: any, persona: UserPersona): any {
		// Adjust action based on persona preferences
		const adjusted = { ...action }

		if (persona.preferences.workflowStyle === 'guided' && action.alternatives) {
			// Junior developers prefer guided approaches
			adjusted.value = action.alternatives.find(alt => alt.type === 'guided')?.value || action.value
		}

		return adjusted
	}

	private calculateActionTime(action: any, persona: UserPersona): number {
		// Base time for action
		let baseTime = 1000 // 1 second

		// Adjust based on persona experience
		switch (persona.experience) {
			case 'junior':
				baseTime *= 2.0 // Junior developers take longer
				break
			case 'mid':
				baseTime *= 1.5
				break
			case 'senior':
				baseTime *= 1.0
				break
			case 'lead':
				baseTime *= 0.8 // Team leads are efficient
				break
		}

		// Add some randomness
		return baseTime * (0.8 + Math.random() * 0.4)
	}

	/**
	 * Helper methods for metrics and feedback
	 */
	private initializeMetrics(): PerformanceMetrics {
		return {
			timing: {
				totalDuration: 0,
				phaseBreakdown: {},
				waitTime: 0,
				activeTime: 0
			},
			quality: {
				codeQuality: 0,
				testCoverage: 0,
				documentationScore: 0,
				errorRate: 0
			},
			usability: {
				userSatisfaction: 0,
				easeOfUse: 0,
				learnability: 0,
				efficiency: 0
			},
			productivity: {
				tasksCompleted: 0,
				linesOfCode: 0,
				bugsFixed: 0,
				featuresDelivered: 0
			}
		}
	}

	private initializeFeedback(): UserFeedback {
		return {
			satisfaction: {
				overall: 0,
				workflow: 0,
				guidance: 0,
				efficiency: 0
			},
			ratings: {
				easeOfUse: 0,
				intuitiveness: 0,
				helpfulness: 0,
				reliability: 0
			},
			openFeedback: {
				likes: [],
				dislikes: [],
				suggestions: [],
				painPoints: []
			},
			nps: 0
		}
	}

	private generatePersonaFeedback(
		execution: TestExecution,
		persona: UserPersona,
		scenario: WorkflowScenario
	): UserFeedback {
		const successRate = execution.results.filter(r => r.passed).length / execution.results.length
		const baseScore = Math.round(successRate * 10)

		// Adjust feedback based on persona characteristics
		let satisfactionAdjustment = 0
		if (persona.experience === 'junior' && scenario.complexity === 'simple') {
			satisfactionAdjustment = 1 // Junior developers appreciate simple workflows
		} else if (persona.experience === 'senior' && scenario.complexity === 'complex') {
			satisfactionAdjustment = 1 // Senior developers appreciate complex, efficient workflows
		}

		const overallSatisfaction = Math.min(10, Math.max(1, baseScore + satisfactionAdjustment))

		return {
			satisfaction: {
				overall: overallSatisfaction,
				workflow: overallSatisfaction,
				guidance: persona.preferences.feedbackLevel === 'detailed' ? overallSatisfaction + 1 : overallSatisfaction,
				efficiency: persona.preferences.workflowStyle === 'efficient' ? overallSatisfaction + 1 : overallSatisfaction
			},
			ratings: {
				easeOfUse: overallSatisfaction,
				intuitiveness: overallSatisfaction,
				helpfulness: overallSatisfaction,
				reliability: Math.round(successRate * 10)
			},
			openFeedback: {
				likes: this.generatePersonaLikes(persona, scenario, successRate),
				dislikes: this.generatePersonaDislikes(persona, scenario, successRate),
				suggestions: this.generatePersonaSuggestions(persona, scenario),
				painPoints: successRate < 0.8 ? ['Some steps were confusing', 'Process took longer than expected'] : []
			},
			nps: Math.round((overallSatisfaction - 5) * 20) // Convert 1-10 to -100 to 100
		}
	}

	private generatePersonaLikes(persona: UserPersona, scenario: WorkflowScenario, successRate: number): string[] {
		const likes = []
		
		if (successRate > 0.8) {
			likes.push('Workflow completed successfully')
		}
		
		if (persona.preferences.workflowStyle === 'guided') {
			likes.push('Clear step-by-step guidance')
		}
		
		if (persona.preferences.automationPreference === 'high') {
			likes.push('Good automation of repetitive tasks')
		}

		return likes
	}

	private generatePersonaDislikes(persona: UserPersona, scenario: WorkflowScenario, successRate: number): string[] {
		const dislikes = []
		
		if (successRate < 0.7) {
			dislikes.push('Some steps failed or were unclear')
		}
		
		if (persona.experience === 'senior' && scenario.complexity === 'simple') {
			dislikes.push('Too much hand-holding for experienced developers')
		}

		return dislikes
	}

	private generatePersonaSuggestions(persona: UserPersona, scenario: WorkflowScenario): string[] {
		const suggestions = []
		
		if (persona.preferences.feedbackLevel === 'minimal') {
			suggestions.push('Provide option to skip detailed explanations')
		}
		
		if (persona.experience === 'junior') {
			suggestions.push('Add more examples and explanations')
		}

		return suggestions
	}

	/**
	 * Utility methods
	 */
	private delay(ms: number): Promise<void> {
		return new Promise(resolve => setTimeout(resolve, ms))
	}

	private createBatches(scenarios: WorkflowScenario[], personas: UserPersona[], batchSize: number): Array<{scenario: WorkflowScenario, persona: UserPersona}[]> {
		const combinations = scenarios.flatMap(scenario => 
			personas.map(persona => ({ scenario, persona }))
		)

		const batches = []
		for (let i = 0; i < combinations.length; i += batchSize) {
			batches.push(combinations.slice(i, i + batchSize))
		}

		return batches
	}

	private updateMetrics(execution: TestExecution, step: WorkflowStep, duration: number): void {
		execution.metrics.timing.phaseBreakdown[step.id] = duration
		execution.metrics.timing.activeTime += duration
	}

	private recordUserInteraction(execution: TestExecution, step: WorkflowStep, action: any): void {
		// Record user interaction for analysis
		this.emit('user:interaction', execution, step, action)
	}

	private createMockArtifacts(action: any, step: WorkflowStep): TestArtifact[] {
		// Create mock artifacts based on action type
		const artifacts: TestArtifact[] = []

		if (action.type === 'generation') {
			artifacts.push({
				id: `artifact-${Date.now()}`,
				type: 'code',
				name: `${step.id}-generated-code`,
				path: `/mock/path/${step.id}.ts`,
				content: '// Mock generated code',
				metadata: { generatedBy: action.description },
				createdAt: new Date()
			})
		}

		return artifacts
	}

	private calculateQualityMetrics(execution: TestExecution): any {
		// Calculate quality metrics based on execution results
		const successRate = execution.results.filter(r => r.passed).length / execution.results.length
		
		return {
			codeQuality: Math.round(successRate * 10),
			testCoverage: Math.round(successRate * 100),
			documentationScore: Math.round(successRate * 10),
			errorRate: Math.round((1 - successRate) * 100)
		}
	}

	private calculateProductivityMetrics(execution: TestExecution, scenario: WorkflowScenario): any {
		// Calculate productivity metrics based on scenario type and success
		const successRate = execution.results.filter(r => r.passed).length / execution.results.length
		
		return {
			tasksCompleted: successRate > 0.8 ? 1 : 0,
			linesOfCode: scenario.category === 'feature-development' ? Math.round(successRate * 500) : 0,
			bugsFixed: scenario.category === 'bug-resolution' ? Math.round(successRate * 3) : 0,
			featuresDelivered: scenario.category === 'feature-development' ? Math.round(successRate * 1) : 0
		}
	}

	/**
	 * Public methods for execution control
	 */
	public cancelExecution(executionId: string): void {
		const execution = this.executions.get(executionId)
		if (execution && execution.status === 'running') {
			execution.status = 'cancelled'
			execution.endTime = new Date()
			this.emit('execution:cancelled', execution)
		}
	}

	public getExecution(executionId: string): TestExecution | undefined {
		return this.executions.get(executionId)
	}

	public getAllExecutions(): TestExecution[] {
		return Array.from(this.executions.values())
	}

	public isExecutionRunning(): boolean {
		return this.isRunning
	}
}