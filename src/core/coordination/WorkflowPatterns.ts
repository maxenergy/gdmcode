import { EventEmitter } from "events"
import { ModeCoordinator } from "./ModeCoordinator"
import { TaskChain, ExecutionStrategy } from "./TaskChain"
import { DependencyResolver, DependencyType } from "./DependencyResolver"
import { WorkflowContextManager } from "../lifecycle/WorkflowContextManager"
import { EventManager } from "../lifecycle/EventManager"

export interface WorkflowPattern {
	id: string
	name: string
	description: string
	category: PatternCategory
	phases: WorkflowPhase[]
	defaultStrategy: ExecutionStrategy
	parameters: PatternParameter[]
	constraints: PatternConstraint[]
	metadata: Record<string, any>
}

export interface WorkflowPhase {
	id: string
	name: string
	description: string
	modes: string[]
	dependencies: string[]
	parallel: boolean
	optional: boolean
	retryable: boolean
	timeout?: number
	conditions?: PhaseCondition[]
}

export interface PatternParameter {
	name: string
	type: 'string' | 'number' | 'boolean' | 'array' | 'object'
	required: boolean
	defaultValue?: any
	description: string
	validation?: string
}

export interface PatternConstraint {
	type: 'resource' | 'time' | 'dependency' | 'mode_availability'
	description: string
	condition: string
}

export interface PhaseCondition {
	type: 'pre' | 'post' | 'skip'
	condition: string
	action: string
}

export enum PatternCategory {
	Development = 'development',
	Testing = 'testing',
	Deployment = 'deployment',
	Maintenance = 'maintenance',
	Research = 'research',
	Custom = 'custom'
}

export interface PatternExecution {
	id: string
	patternId: string
	name: string
	status: PatternExecutionStatus
	currentPhase: string
	parameters: Record<string, any>
	context: Record<string, any>
	startTime: Date
	endTime?: Date
	phases: Map<string, PhaseExecution>
	metrics: PatternMetrics
}

export interface PhaseExecution {
	phaseId: string
	status: PhaseExecutionStatus
	startTime?: Date
	endTime?: Date
	tasks: string[]
	outputs: Record<string, any>
	errors: string[]
}

export enum PatternExecutionStatus {
	Created = 'created',
	Running = 'running',
	Paused = 'paused',
	Completed = 'completed',
	Failed = 'failed',
	Cancelled = 'cancelled'
}

export enum PhaseExecutionStatus {
	Pending = 'pending',
	Running = 'running',
	Completed = 'completed',
	Failed = 'failed',
	Skipped = 'skipped'
}

export interface PatternMetrics {
	totalPhases: number
	completedPhases: number
	failedPhases: number
	skippedPhases: number
	totalDuration: number
	averagePhaseDuration: number
	parallelismUtilization: number
}

export class WorkflowPatterns extends EventEmitter {
	private patterns: Map<string, WorkflowPattern> = new Map()
	private executions: Map<string, PatternExecution> = new Map()
	private modeCoordinator: ModeCoordinator
	private taskChain: TaskChain
	private dependencyResolver: DependencyResolver
	private contextManager: WorkflowContextManager
	private eventManager: EventManager

	constructor(
		modeCoordinator: ModeCoordinator,
		taskChain: TaskChain,
		dependencyResolver: DependencyResolver,
		contextManager: WorkflowContextManager,
		eventManager: EventManager
	) {
		super()
		this.modeCoordinator = modeCoordinator
		this.taskChain = taskChain
		this.dependencyResolver = dependencyResolver
		this.contextManager = contextManager
		this.eventManager = eventManager
		
		this.initializeBuiltInPatterns()
	}

	/**
	 * Register a new workflow pattern
	 */
	public registerPattern(pattern: WorkflowPattern): void {
		this.patterns.set(pattern.id, pattern)
		
		this.eventManager.emitLifecycleEvent('pattern:registered', {
			patternId: pattern.id,
			name: pattern.name,
			category: pattern.category
		}, 'workflow_patterns')
	}

	/**
	 * Get available patterns by category
	 */
	public getPatternsByCategory(category?: PatternCategory): WorkflowPattern[] {
		const patterns = Array.from(this.patterns.values())
		return category ? patterns.filter(p => p.category === category) : patterns
	}

	/**
	 * Execute a workflow pattern
	 */
	public async executePattern(
		patternId: string,
		name: string,
		parameters: Record<string, any> = {},
		context: Record<string, any> = {}
	): Promise<PatternExecution> {
		const pattern = this.patterns.get(patternId)
		if (!pattern) {
			throw new Error(`Pattern ${patternId} not found`)
		}

		// Validate parameters
		this.validateParameters(pattern, parameters)

		// Create execution
		const execution: PatternExecution = {
			id: this.generateExecutionId(),
			patternId,
			name,
			status: PatternExecutionStatus.Created,
			currentPhase: pattern.phases[0]?.id || '',
			parameters,
			context,
			startTime: new Date(),
			phases: new Map(),
			metrics: this.initializeMetrics(pattern)
		}

		// Initialize phase executions
		pattern.phases.forEach(phase => {
			const phaseExecution: PhaseExecution = {
				phaseId: phase.id,
				status: PhaseExecutionStatus.Pending,
				tasks: [],
				outputs: {},
				errors: []
			}
			execution.phases.set(phase.id, phaseExecution)
		})

		this.executions.set(execution.id, execution)

		// Start execution
		execution.status = PatternExecutionStatus.Running
		await this.executePhases(execution, pattern)

		return execution
	}

	/**
	 * Pause pattern execution
	 */
	public async pauseExecution(executionId: string): Promise<void> {
		const execution = this.executions.get(executionId)
		if (!execution) {
			throw new Error(`Execution ${executionId} not found`)
		}

		execution.status = PatternExecutionStatus.Paused
		
		this.eventManager.emitLifecycleEvent('pattern:execution_paused', {
			executionId,
			currentPhase: execution.currentPhase
		}, 'workflow_patterns')
	}

	/**
	 * Resume pattern execution
	 */
	public async resumeExecution(executionId: string): Promise<void> {
		const execution = this.executions.get(executionId)
		if (!execution || execution.status !== PatternExecutionStatus.Paused) {
			throw new Error(`Cannot resume execution ${executionId}`)
		}

		execution.status = PatternExecutionStatus.Running
		
		const pattern = this.patterns.get(execution.patternId)
		if (pattern) {
			await this.executePhases(execution, pattern)
		}
	}

	/**
	 * Cancel pattern execution
	 */
	public async cancelExecution(executionId: string): Promise<void> {
		const execution = this.executions.get(executionId)
		if (!execution) {
			throw new Error(`Execution ${executionId} not found`)
		}

		execution.status = PatternExecutionStatus.Cancelled
		execution.endTime = new Date()
		
		this.eventManager.emitLifecycleEvent('pattern:execution_cancelled', {
			executionId,
			currentPhase: execution.currentPhase
		}, 'workflow_patterns')
	}

	/**
	 * Get execution status
	 */
	public getExecutionStatus(executionId: string): PatternExecution | undefined {
		return this.executions.get(executionId)
	}

	/**
	 * Generate pattern execution report
	 */
	public generateExecutionReport(executionId: string): string {
		const execution = this.executions.get(executionId)
		if (!execution) {
			return `Execution ${executionId} not found`
		}

		const pattern = this.patterns.get(execution.patternId)
		const duration = execution.endTime 
			? execution.endTime.getTime() - execution.startTime.getTime()
			: Date.now() - execution.startTime.getTime()

		let report = `**Pattern Execution Report: ${execution.name}**\n\n`
		report += `- **Pattern:** ${pattern?.name || execution.patternId}\n`
		report += `- **Status:** ${execution.status}\n`
		report += `- **Current Phase:** ${execution.currentPhase}\n`
		report += `- **Duration:** ${this.formatDuration(duration)}\n`
		report += `- **Progress:** ${execution.metrics.completedPhases}/${execution.metrics.totalPhases} phases\n\n`

		report += `**Phase Status:**\n`
		Array.from(execution.phases.values()).forEach((phase, index) => {
			const statusIcon = this.getPhaseStatusIcon(phase.status)
			const phaseDuration = phase.startTime && phase.endTime 
				? this.formatDuration(phase.endTime.getTime() - phase.startTime.getTime())
				: 'N/A'
			
			report += `${index + 1}. ${statusIcon} **${phase.phaseId}** - ${phaseDuration}\n`
			
			if (phase.tasks.length > 0) {
				report += `   - Tasks: ${phase.tasks.join(', ')}\n`
			}
			
			if (phase.errors.length > 0) {
				report += `   - Errors: ${phase.errors.length}\n`
			}
		})

		if (Object.keys(execution.parameters).length > 0) {
			report += `\n**Parameters:**\n`
			Object.entries(execution.parameters).forEach(([key, value]) => {
				report += `- ${key}: ${JSON.stringify(value)}\n`
			})
		}

		return report
	}

	/**
	 * Get pattern recommendations based on context
	 */
	public getPatternRecommendations(context: {
		projectType?: string
		requirements?: string[]
		constraints?: string[]
		preferences?: Record<string, any>
	}): WorkflowPattern[] {
		const patterns = Array.from(this.patterns.values())
		
		// Simple recommendation logic - can be enhanced with ML
		return patterns.filter(pattern => {
			if (context.projectType) {
				const projectTypeMatch = pattern.metadata.projectTypes?.includes(context.projectType)
				if (projectTypeMatch !== undefined && !projectTypeMatch) {
					return false
				}
			}
			
			return true
		}).sort((a, b) => {
			// Sort by relevance score (simplified)
			const scoreA = this.calculateRelevanceScore(a, context)
			const scoreB = this.calculateRelevanceScore(b, context)
			return scoreB - scoreA
		})
	}

	private async executePhases(execution: PatternExecution, pattern: WorkflowPattern): Promise<void> {
		try {
			for (const phase of pattern.phases) {
				if (execution.status !== PatternExecutionStatus.Running) {
					break // Execution was paused or cancelled
				}

				await this.executePhase(execution, pattern, phase)
			}

			if (execution.status === PatternExecutionStatus.Running) {
				execution.status = PatternExecutionStatus.Completed
				execution.endTime = new Date()
				execution.metrics = this.calculateFinalMetrics(execution)
			}

		} catch (error) {
			execution.status = PatternExecutionStatus.Failed
			execution.endTime = new Date()
			
			this.eventManager.emitLifecycleEvent('pattern:execution_failed', {
				executionId: execution.id,
				error: error.message,
				currentPhase: execution.currentPhase
			}, 'workflow_patterns')
		}
	}

	private async executePhase(
		execution: PatternExecution,
		pattern: WorkflowPattern,
		phase: WorkflowPhase
	): Promise<void> {
		const phaseExecution = execution.phases.get(phase.id)
		if (!phaseExecution) {
			throw new Error(`Phase execution ${phase.id} not found`)
		}

		execution.currentPhase = phase.id

		// Check pre-conditions
		if (phase.conditions) {
			const preConditions = phase.conditions.filter(c => c.type === 'pre')
			for (const condition of preConditions) {
				if (!this.evaluateCondition(condition.condition, execution.context)) {
					if (phase.optional) {
						phaseExecution.status = PhaseExecutionStatus.Skipped
						return
					} else {
						throw new Error(`Pre-condition failed for phase ${phase.id}: ${condition.condition}`)
					}
				}
			}
		}

		phaseExecution.status = PhaseExecutionStatus.Running
		phaseExecution.startTime = new Date()

		this.eventManager.emitLifecycleEvent('pattern:phase_started', {
			executionId: execution.id,
			phaseId: phase.id,
			modes: phase.modes
		}, 'workflow_patterns')

		try {
			// Execute phase based on its configuration
			if (phase.parallel) {
				await this.executePhaseParallel(execution, phase, phaseExecution)
			} else {
				await this.executePhaseSequential(execution, phase, phaseExecution)
			}

			phaseExecution.status = PhaseExecutionStatus.Completed
			phaseExecution.endTime = new Date()
			execution.metrics.completedPhases++

			// Check post-conditions
			if (phase.conditions) {
				const postConditions = phase.conditions.filter(c => c.type === 'post')
				for (const condition of postConditions) {
					if (!this.evaluateCondition(condition.condition, execution.context)) {
						throw new Error(`Post-condition failed for phase ${phase.id}: ${condition.condition}`)
					}
				}
			}

		} catch (error) {
			phaseExecution.status = PhaseExecutionStatus.Failed
			phaseExecution.endTime = new Date()
			phaseExecution.errors.push(error.message)
			execution.metrics.failedPhases++

			if (!phase.retryable) {
				throw error
			}

			// Implement retry logic here if needed
		}
	}

	private async executePhaseSequential(
		execution: PatternExecution,
		phase: WorkflowPhase,
		phaseExecution: PhaseExecution
	): Promise<void> {
		for (const modeSlug of phase.modes) {
			const taskId = await this.delegateToMode(execution, phase, modeSlug)
			phaseExecution.tasks.push(taskId)
			
			// Wait for task completion (simplified)
			await this.waitForTaskCompletion(taskId)
		}
	}

	private async executePhaseParallel(
		execution: PatternExecution,
		phase: WorkflowPhase,
		phaseExecution: PhaseExecution
	): Promise<void> {
		const taskPromises = phase.modes.map(async (modeSlug) => {
			const taskId = await this.delegateToMode(execution, phase, modeSlug)
			phaseExecution.tasks.push(taskId)
			return this.waitForTaskCompletion(taskId)
		})

		await Promise.all(taskPromises)
	}

	private async delegateToMode(
		execution: PatternExecution,
		phase: WorkflowPhase,
		modeSlug: string
	): Promise<string> {
		// This would integrate with the actual task delegation system
		const taskId = `task_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
		
		// Create task chain node for this delegation
		const chainExecution = this.taskChain.createExecution(
			`${execution.name} - ${phase.name}`,
			`Phase execution for ${phase.name}`,
			ExecutionStrategy.Sequential
		)

		this.taskChain.addNode(
			chainExecution.id,
			taskId,
			modeSlug,
			[],
			execution.context
		)

		return taskId
	}

	private async waitForTaskCompletion(taskId: string): Promise<void> {
		// Simplified task completion waiting
		return new Promise((resolve) => {
			setTimeout(resolve, 1000) // Mock completion
		})
	}

	private validateParameters(pattern: WorkflowPattern, parameters: Record<string, any>): void {
		for (const param of pattern.parameters) {
			if (param.required && !(param.name in parameters)) {
				throw new Error(`Required parameter '${param.name}' is missing`)
			}

			if (param.name in parameters) {
				const value = parameters[param.name]
				if (!this.validateParameterType(value, param.type)) {
					throw new Error(`Parameter '${param.name}' has invalid type. Expected ${param.type}`)
				}

				if (param.validation && !this.validateParameterValue(value, param.validation)) {
					throw new Error(`Parameter '${param.name}' failed validation: ${param.validation}`)
				}
			}
		}
	}

	private validateParameterType(value: any, expectedType: string): boolean {
		switch (expectedType) {
			case 'string': return typeof value === 'string'
			case 'number': return typeof value === 'number'
			case 'boolean': return typeof value === 'boolean'
			case 'array': return Array.isArray(value)
			case 'object': return typeof value === 'object' && !Array.isArray(value)
			default: return true
		}
	}

	private validateParameterValue(value: any, validation: string): boolean {
		try {
			return eval(`(function(value) { return ${validation}; })`)(value)
		} catch (error) {
			return false
		}
	}

	private evaluateCondition(condition: string, context: Record<string, any>): boolean {
		try {
			return eval(condition.replace(/\bcontext\./g, 'context.'))
		} catch (error) {
			return false
		}
	}

	private calculateRelevanceScore(pattern: WorkflowPattern, context: any): number {
		let score = 0

		// Simple scoring logic
		if (context.projectType && pattern.metadata.projectTypes?.includes(context.projectType)) {
			score += 10
		}

		if (context.requirements) {
			const matchingRequirements = context.requirements.filter((req: string) =>
				pattern.description.toLowerCase().includes(req.toLowerCase())
			)
			score += matchingRequirements.length * 2
		}

		return score
	}

	private initializeMetrics(pattern: WorkflowPattern): PatternMetrics {
		return {
			totalPhases: pattern.phases.length,
			completedPhases: 0,
			failedPhases: 0,
			skippedPhases: 0,
			totalDuration: 0,
			averagePhaseDuration: 0,
			parallelismUtilization: 0
		}
	}

	private calculateFinalMetrics(execution: PatternExecution): PatternMetrics {
		const phases = Array.from(execution.phases.values())
		const completedPhases = phases.filter(p => p.status === PhaseExecutionStatus.Completed)
		const failedPhases = phases.filter(p => p.status === PhaseExecutionStatus.Failed)
		const skippedPhases = phases.filter(p => p.status === PhaseExecutionStatus.Skipped)

		const totalDuration = execution.endTime 
			? execution.endTime.getTime() - execution.startTime.getTime()
			: 0

		const averagePhaseDuration = completedPhases.length > 0
			? completedPhases.reduce((sum, phase) => {
				const duration = phase.startTime && phase.endTime 
					? phase.endTime.getTime() - phase.startTime.getTime()
					: 0
				return sum + duration
			}, 0) / completedPhases.length
			: 0

		return {
			totalPhases: phases.length,
			completedPhases: completedPhases.length,
			failedPhases: failedPhases.length,
			skippedPhases: skippedPhases.length,
			totalDuration,
			averagePhaseDuration,
			parallelismUtilization: this.calculateParallelismUtilization(execution)
		}
	}

	private calculateParallelismUtilization(execution: PatternExecution): number {
		// Simplified calculation
		const pattern = this.patterns.get(execution.patternId)
		if (!pattern) return 0

		const parallelPhases = pattern.phases.filter(p => p.parallel).length
		return parallelPhases / pattern.phases.length
	}

	private initializeBuiltInPatterns(): void {
		// Feature Development Pattern
		this.registerPattern({
			id: 'feature-development',
			name: 'Feature Development',
			description: 'Complete feature development workflow from requirements to deployment',
			category: PatternCategory.Development,
			phases: [
				{
					id: 'requirements',
					name: 'Requirements Analysis',
					description: 'Gather and analyze requirements',
					modes: ['orchestrator'],
					dependencies: [],
					parallel: false,
					optional: false,
					retryable: true
				},
				{
					id: 'design',
					name: 'Architecture Design',
					description: 'Create technical design and architecture',
					modes: ['architect'],
					dependencies: ['requirements'],
					parallel: false,
					optional: false,
					retryable: true
				},
				{
					id: 'implementation',
					name: 'Code Implementation',
					description: 'Implement the feature code',
					modes: ['code'],
					dependencies: ['design'],
					parallel: false,
					optional: false,
					retryable: true
				},
				{
					id: 'testing',
					name: 'Testing & Validation',
					description: 'Test and validate the implementation',
					modes: ['debug'],
					dependencies: ['implementation'],
					parallel: false,
					optional: false,
					retryable: true
				}
			],
			defaultStrategy: ExecutionStrategy.Sequential,
			parameters: [
				{
					name: 'feature_name',
					type: 'string',
					required: true,
					description: 'Name of the feature to develop'
				},
				{
					name: 'priority',
					type: 'string',
					required: false,
					defaultValue: 'medium',
					description: 'Priority level (high, medium, low)'
				}
			],
			constraints: [],
			metadata: {
				projectTypes: ['web', 'api', 'mobile'],
				estimatedDuration: 3600000 // 1 hour
			}
		})

		// Bug Fix Pattern
		this.registerPattern({
			id: 'bug-fix',
			name: 'Bug Fix Workflow',
			description: 'Systematic bug investigation and resolution',
			category: PatternCategory.Development,
			phases: [
				{
					id: 'investigation',
					name: 'Bug Investigation',
					description: 'Investigate and diagnose the bug',
					modes: ['debug'],
					dependencies: [],
					parallel: false,
					optional: false,
					retryable: true
				},
				{
					id: 'fix',
					name: 'Implement Fix',
					description: 'Implement the bug fix',
					modes: ['code'],
					dependencies: ['investigation'],
					parallel: false,
					optional: false,
					retryable: true
				},
				{
					id: 'validation',
					name: 'Fix Validation',
					description: 'Validate that the fix works',
					modes: ['debug'],
					dependencies: ['fix'],
					parallel: false,
					optional: false,
					retryable: true
				}
			],
			defaultStrategy: ExecutionStrategy.Sequential,
			parameters: [
				{
					name: 'bug_description',
					type: 'string',
					required: true,
					description: 'Description of the bug to fix'
				},
				{
					name: 'severity',
					type: 'string',
					required: false,
					defaultValue: 'medium',
					description: 'Bug severity (critical, high, medium, low)'
				}
			],
			constraints: [],
			metadata: {
				projectTypes: ['web', 'api', 'mobile', 'desktop'],
				estimatedDuration: 1800000 // 30 minutes
			}
		})
	}

	private getPhaseStatusIcon(status: PhaseExecutionStatus): string {
		switch (status) {
			case PhaseExecutionStatus.Pending: return '⏳'
			case PhaseExecutionStatus.Running: return '🔄'
			case PhaseExecutionStatus.Completed: return '✅'
			case PhaseExecutionStatus.Failed: return '❌'
			case PhaseExecutionStatus.Skipped: return '⏭️'
			default: return '❓'
		}
	}

	private formatDuration(milliseconds: number): string {
		const seconds = Math.floor(milliseconds / 1000)
		const minutes = Math.floor(seconds / 60)
		const hours = Math.floor(minutes / 60)

		if (hours > 0) {
			return `${hours}h ${minutes % 60}m`
		} else if (minutes > 0) {
			return `${minutes}m ${seconds % 60}s`
		} else {
			return `${seconds}s`
		}
	}

	private generateExecutionId(): string {
		return `pattern_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
	}
}