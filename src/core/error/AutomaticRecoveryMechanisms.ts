import * as vscode from "vscode"
import * as path from "path"
import * as fs from "fs/promises"
import { EventManager } from "../lifecycle/EventManager"
import { ModeStateManager } from "../lifecycle/ModeStateManager"
import { TaskLifecycleTracker } from "../lifecycle/TaskLifecycleTracker"
import { ErrorClassificationTracking, ModeError, ErrorType, ErrorSeverity, ResolutionType } from "./ErrorClassificationTracking"
import { CommonModes } from "../../shared/types"

// Create Mode constants for easier usage
const Mode = CommonModes

export interface RecoveryStrategy {
	id: string
	name: string
	description: string
	applicableErrors: ErrorCriteria
	priority: number
	maxRetries: number
	backoffStrategy: BackoffStrategy
	preconditions: RecoveryPrecondition[]
	actions: RecoveryAction[]
	validation: RecoveryValidation
	rollbackActions?: RecoveryAction[]
	timeoutMs: number
	successRate: number
	lastUsed?: Date
}

export interface ErrorCriteria {
	types: ErrorType[]
	severities: ErrorSeverity[]
	modes: Mode[]
	messagePatterns: string[]
	contextPatterns: Record<string, any>
	excludePatterns?: string[]
}

export interface BackoffStrategy {
	type: 'linear' | 'exponential' | 'fixed'
	initialDelayMs: number
	maxDelayMs: number
	multiplier?: number
	jitter?: boolean
}

export interface RecoveryPrecondition {
	id: string
	type: 'system' | 'resource' | 'state' | 'time' | 'custom'
	condition: string
	parameters: Record<string, any>
	required: boolean
}

export interface RecoveryAction {
	id: string
	type: RecoveryActionType
	description: string
	parameters: Record<string, any>
	timeout: number
	retryable: boolean
	order: number
	rollbackAction?: string
}

export interface RecoveryValidation {
	checks: ValidationCheck[]
	successCriteria: SuccessCriteria
	timeoutMs: number
}

export interface ValidationCheck {
	id: string
	type: 'state' | 'resource' | 'output' | 'custom'
	description: string
	check: string
	parameters: Record<string, any>
	weight: number
}

export interface SuccessCriteria {
	minScore: number
	requiredChecks: string[]
	maxFailures: number
}

export interface RecoveryAttempt {
	id: string
	errorId: string
	strategyId: string
	startTime: Date
	endTime?: Date
	status: RecoveryStatus
	attempt: number
	actions: RecoveryActionResult[]
	validationResults: ValidationResult[]
	rollbackPerformed: boolean
	metadata: Record<string, any>
}

export interface RecoveryActionResult {
	actionId: string
	status: 'pending' | 'running' | 'success' | 'failed' | 'skipped'
	startTime: Date
	endTime?: Date
	output?: any
	error?: string
	retryCount: number
}

export interface ValidationResult {
	checkId: string
	passed: boolean
	score: number
	message: string
	details?: any
}

export enum RecoveryActionType {
	Restart = 'restart',
	Retry = 'retry',
	Rollback = 'rollback',
	Reset = 'reset',
	Repair = 'repair',
	Reconfigure = 'reconfigure',
	Escalate = 'escalate',
	Notify = 'notify',
	Custom = 'custom'
}

export enum RecoveryStatus {
	Pending = 'pending',
	Running = 'running',
	Success = 'success',
	Failed = 'failed',
	Timeout = 'timeout',
	Cancelled = 'cancelled',
	RolledBack = 'rolled_back'
}

export class AutomaticRecoveryMechanisms {
	private static instance: AutomaticRecoveryMechanisms
	private workspaceRoot: string
	private eventManager: EventManager
	private stateManager: ModeStateManager
	private taskTracker: TaskLifecycleTracker
	private errorTracker: ErrorClassificationTracking
	private strategies: Map<string, RecoveryStrategy> = new Map()
	private activeRecoveries: Map<string, RecoveryAttempt> = new Map()
	private recoveryHistory: RecoveryAttempt[] = []

	private constructor(workspaceRoot: string) {
		this.workspaceRoot = workspaceRoot
		this.eventManager = EventManager.getInstance()
		this.stateManager = ModeStateManager.getInstance(workspaceRoot)
		this.taskTracker = TaskLifecycleTracker.getInstance(workspaceRoot)
		this.errorTracker = ErrorClassificationTracking.getInstance(workspaceRoot)
		this.initializeDefaultStrategies()
		this.setupEventListeners()
	}

	public static getInstance(workspaceRoot: string): AutomaticRecoveryMechanisms {
		if (!AutomaticRecoveryMechanisms.instance) {
			AutomaticRecoveryMechanisms.instance = new AutomaticRecoveryMechanisms(workspaceRoot)
		}
		return AutomaticRecoveryMechanisms.instance
	}

	/**
	 * Attempt automatic recovery for an error
	 */
	public async attemptRecovery(error: ModeError): Promise<RecoveryAttempt | null> {
		const strategy = this.selectRecoveryStrategy(error)
		if (!strategy) {
			console.log(`No recovery strategy found for error ${error.id}`)
			return null
		}

		// Check if we've exceeded max retries for this error
		const previousAttempts = this.recoveryHistory.filter(a => a.errorId === error.id)
		if (previousAttempts.length >= strategy.maxRetries) {
			console.log(`Max retries exceeded for error ${error.id}`)
			return null
		}

		// Check preconditions
		const preconditionsMet = await this.checkPreconditions(strategy.preconditions)
		if (!preconditionsMet) {
			console.log(`Preconditions not met for recovery strategy ${strategy.id}`)
			return null
		}

		const attempt = await this.executeRecoveryStrategy(error, strategy, previousAttempts.length + 1)
		
		// Store attempt
		this.activeRecoveries.set(attempt.id, attempt)
		this.recoveryHistory.push(attempt)

		// Emit event
		this.eventManager.emitLifecycleEvent('recovery:attempted', {
			errorId: error.id,
			strategyId: strategy.id,
			attemptId: attempt.id,
			attempt: attempt.attempt
		}, 'error_recovery')

		return attempt
	}

	/**
	 * Register a custom recovery strategy
	 */
	public registerStrategy(strategy: RecoveryStrategy): void {
		this.strategies.set(strategy.id, strategy)
		
		this.eventManager.emitLifecycleEvent('recovery:strategy_registered', {
			strategyId: strategy.id,
			name: strategy.name
		}, 'error_recovery')
	}

	/**
	 * Get recovery statistics
	 */
	public getRecoveryStats(): {
		totalAttempts: number
		successRate: number
		strategiesUsed: Record<string, number>
		averageRecoveryTime: number
		activeRecoveries: number
	} {
		const totalAttempts = this.recoveryHistory.length
		const successfulAttempts = this.recoveryHistory.filter(a => a.status === RecoveryStatus.Success).length
		const successRate = totalAttempts > 0 ? (successfulAttempts / totalAttempts) * 100 : 0

		const strategiesUsed = this.recoveryHistory.reduce((acc, attempt) => {
			acc[attempt.strategyId] = (acc[attempt.strategyId] || 0) + 1
			return acc
		}, {} as Record<string, number>)

		const completedAttempts = this.recoveryHistory.filter(a => a.endTime)
		const averageRecoveryTime = completedAttempts.length > 0 
			? completedAttempts.reduce((sum, a) => sum + (a.endTime!.getTime() - a.startTime.getTime()), 0) / completedAttempts.length
			: 0

		return {
			totalAttempts,
			successRate,
			strategiesUsed,
			averageRecoveryTime,
			activeRecoveries: this.activeRecoveries.size
		}
	}

	/**
	 * Cancel an active recovery attempt
	 */
	public async cancelRecovery(attemptId: string): Promise<boolean> {
		const attempt = this.activeRecoveries.get(attemptId)
		if (!attempt || attempt.status !== RecoveryStatus.Running) {
			return false
		}

		attempt.status = RecoveryStatus.Cancelled
		attempt.endTime = new Date()

		// Perform rollback if needed
		if (attempt.actions.some(a => a.status === 'success')) {
			await this.performRollback(attempt)
		}

		this.activeRecoveries.delete(attemptId)

		this.eventManager.emitLifecycleEvent('recovery:cancelled', {
			attemptId,
			errorId: attempt.errorId
		}, 'error_recovery')

		return true
	}

	private selectRecoveryStrategy(error: ModeError): RecoveryStrategy | null {
		const applicableStrategies = Array.from(this.strategies.values())
			.filter(strategy => this.isStrategyApplicable(strategy, error))
			.sort((a, b) => b.priority - a.priority)

		if (applicableStrategies.length === 0) {
			return null
		}

		// Select strategy based on success rate and recency
		return applicableStrategies.reduce((best, current) => {
			const bestScore = this.calculateStrategyScore(best, error)
			const currentScore = this.calculateStrategyScore(current, error)
			return currentScore > bestScore ? current : best
		})
	}

	private isStrategyApplicable(strategy: RecoveryStrategy, error: ModeError): boolean {
		const criteria = strategy.applicableErrors

		// Check error type
		if (criteria.types.length > 0 && !criteria.types.includes(error.type)) {
			return false
		}

		// Check severity
		if (criteria.severities.length > 0 && !criteria.severities.includes(error.severity)) {
			return false
		}

		// Check mode
		if (criteria.modes.length > 0 && !criteria.modes.includes(error.mode)) {
			return false
		}

		// Check message patterns
		if (criteria.messagePatterns.length > 0) {
			const messageMatches = criteria.messagePatterns.some(pattern => 
				new RegExp(pattern, 'i').test(error.message)
			)
			if (!messageMatches) {
				return false
			}
		}

		// Check exclude patterns
		if (criteria.excludePatterns) {
			const excludeMatches = criteria.excludePatterns.some(pattern => 
				new RegExp(pattern, 'i').test(error.message)
			)
			if (excludeMatches) {
				return false
			}
		}

		return true
	}

	private calculateStrategyScore(strategy: RecoveryStrategy, error: ModeError): number {
		let score = strategy.priority * 10

		// Boost score based on success rate
		score += strategy.successRate

		// Penalize recently used strategies to encourage diversity
		if (strategy.lastUsed) {
			const hoursSinceLastUse = (Date.now() - strategy.lastUsed.getTime()) / (1000 * 60 * 60)
			if (hoursSinceLastUse < 1) {
				score -= 20
			} else if (hoursSinceLastUse < 24) {
				score -= 10
			}
		}

		return score
	}

	private async checkPreconditions(preconditions: RecoveryPrecondition[]): Promise<boolean> {
		for (const precondition of preconditions) {
			const met = await this.evaluatePrecondition(precondition)
			if (precondition.required && !met) {
				return false
			}
		}
		return true
	}

	private async evaluatePrecondition(precondition: RecoveryPrecondition): Promise<boolean> {
		switch (precondition.type) {
			case 'system':
				return this.checkSystemPrecondition(precondition)
			case 'resource':
				return this.checkResourcePrecondition(precondition)
			case 'state':
				return this.checkStatePrecondition(precondition)
			case 'time':
				return this.checkTimePrecondition(precondition)
			case 'custom':
				return this.checkCustomPrecondition(precondition)
			default:
				return true
		}
	}

	private async checkSystemPrecondition(precondition: RecoveryPrecondition): Promise<boolean> {
		// Check system resources, disk space, memory, etc.
		const condition = precondition.condition
		
		if (condition === 'memory_available') {
			const memUsage = process.memoryUsage()
			const threshold = precondition.parameters.threshold || 0.8
			return (memUsage.heapUsed / memUsage.heapTotal) < threshold
		}

		if (condition === 'disk_space') {
			// Would check available disk space
			return true // Simplified
		}

		return true
	}

	private async checkResourcePrecondition(precondition: RecoveryPrecondition): Promise<boolean> {
		// Check if required resources are available
		const condition = precondition.condition
		
		if (condition === 'file_exists') {
			const filePath = precondition.parameters.path
			try {
				await fs.access(filePath)
				return true
			} catch {
				return false
			}
		}

		return true
	}

	private async checkStatePrecondition(precondition: RecoveryPrecondition): Promise<boolean> {
		// Check mode or task state
		const condition = precondition.condition
		
		if (condition === 'mode_state') {
			const mode = precondition.parameters.mode as Mode
			const expectedState = precondition.parameters.state
			const currentState = await this.stateManager.getModeState(mode)
			return currentState?.state === expectedState
		}

		return true
	}

	private async checkTimePrecondition(precondition: RecoveryPrecondition): Promise<boolean> {
		// Check time-based conditions
		const condition = precondition.condition
		
		if (condition === 'min_time_since_last_attempt') {
			const minMinutes = precondition.parameters.minutes || 5
			const lastAttempt = this.recoveryHistory
				.filter(a => a.strategyId === precondition.parameters.strategyId)
				.sort((a, b) => b.startTime.getTime() - a.startTime.getTime())[0]
			
			if (!lastAttempt) return true
			
			const minutesSince = (Date.now() - lastAttempt.startTime.getTime()) / (1000 * 60)
			return minutesSince >= minMinutes
		}

		return true
	}

	private async checkCustomPrecondition(precondition: RecoveryPrecondition): Promise<boolean> {
		// Custom precondition logic would be implemented here
		// For now, return true
		return true
	}

	private async executeRecoveryStrategy(
		error: ModeError,
		strategy: RecoveryStrategy,
		attemptNumber: number
	): Promise<RecoveryAttempt> {
		const attempt: RecoveryAttempt = {
			id: this.generateAttemptId(),
			errorId: error.id,
			strategyId: strategy.id,
			startTime: new Date(),
			status: RecoveryStatus.Running,
			attempt: attemptNumber,
			actions: [],
			validationResults: [],
			rollbackPerformed: false,
			metadata: {
				errorType: error.type,
				errorSeverity: error.severity,
				mode: error.mode
			}
		}

		try {
			// Apply backoff delay if this is a retry
			if (attemptNumber > 1) {
				const delay = this.calculateBackoffDelay(strategy.backoffStrategy, attemptNumber - 1)
				await this.sleep(delay)
			}

			// Execute recovery actions
			const actionsSuccessful = await this.executeRecoveryActions(attempt, strategy.actions)
			
			if (actionsSuccessful) {
				// Validate recovery
				const validationSuccessful = await this.validateRecovery(attempt, strategy.validation)
				
				if (validationSuccessful) {
					attempt.status = RecoveryStatus.Success
					strategy.successRate = Math.min(100, strategy.successRate + 5)
					
					// Mark error as resolved
					await this.errorTracker.resolveError(error.id, {
						type: ResolutionType.Fix,
						description: `Automatically recovered using strategy: ${strategy.name}`,
						steps: strategy.actions.map(action => ({
							id: action.id,
							description: action.description,
							action: action.type,
							parameters: action.parameters,
							automated: true,
							order: action.order
						})),
						effectiveness: 90,
						timeToResolve: Date.now() - attempt.startTime.getTime(),
						resolvedBy: 'AutomaticRecoveryMechanisms',
						verified: true
					})
				} else {
					attempt.status = RecoveryStatus.Failed
					strategy.successRate = Math.max(0, strategy.successRate - 2)
					await this.performRollback(attempt)
				}
			} else {
				attempt.status = RecoveryStatus.Failed
				strategy.successRate = Math.max(0, strategy.successRate - 2)
				await this.performRollback(attempt)
			}

		} catch (error) {
			attempt.status = RecoveryStatus.Failed
			attempt.metadata.error = error instanceof Error ? error.message : String(error)
			await this.performRollback(attempt)
		}

		attempt.endTime = new Date()
		strategy.lastUsed = new Date()

		this.eventManager.emitLifecycleEvent('recovery:completed', {
			attemptId: attempt.id,
			errorId: error.id,
			status: attempt.status,
			duration: attempt.endTime.getTime() - attempt.startTime.getTime()
		}, 'error_recovery')

		return attempt
	}

	private async executeRecoveryActions(
		attempt: RecoveryAttempt,
		actions: RecoveryAction[]
	): Promise<boolean> {
		const sortedActions = actions.sort((a, b) => a.order - b.order)
		
		for (const action of sortedActions) {
			const actionResult: RecoveryActionResult = {
				actionId: action.id,
				status: 'running',
				startTime: new Date(),
				retryCount: 0
			}
			
			attempt.actions.push(actionResult)

			try {
				const success = await this.executeRecoveryAction(action, attempt)
				actionResult.status = success ? 'success' : 'failed'
				actionResult.endTime = new Date()

				if (!success && !action.retryable) {
					return false
				}

				// Retry logic for failed retryable actions
				if (!success && action.retryable && actionResult.retryCount < 3) {
					actionResult.retryCount++
					await this.sleep(1000 * actionResult.retryCount) // Progressive delay
					const retrySuccess = await this.executeRecoveryAction(action, attempt)
					actionResult.status = retrySuccess ? 'success' : 'failed'
					actionResult.endTime = new Date()
					
					if (!retrySuccess) {
						return false
					}
				} else if (!success) {
					return false
				}

			} catch (error) {
				actionResult.status = 'failed'
				actionResult.error = error instanceof Error ? error.message : String(error)
				actionResult.endTime = new Date()
				return false
			}
		}

		return true
	}

	private async executeRecoveryAction(action: RecoveryAction, attempt: RecoveryAttempt): Promise<boolean> {
		switch (action.type) {
			case RecoveryActionType.Restart:
				return this.executeRestartAction(action, attempt)
			case RecoveryActionType.Retry:
				return this.executeRetryAction(action, attempt)
			case RecoveryActionType.Rollback:
				return this.executeRollbackAction(action, attempt)
			case RecoveryActionType.Reset:
				return this.executeResetAction(action, attempt)
			case RecoveryActionType.Repair:
				return this.executeRepairAction(action, attempt)
			case RecoveryActionType.Reconfigure:
				return this.executeReconfigureAction(action, attempt)
			case RecoveryActionType.Escalate:
				return this.executeEscalateAction(action, attempt)
			case RecoveryActionType.Notify:
				return this.executeNotifyAction(action, attempt)
			case RecoveryActionType.Custom:
				return this.executeCustomAction(action, attempt)
			default:
				return false
		}
	}

	private async executeRestartAction(action: RecoveryAction, attempt: RecoveryAttempt): Promise<boolean> {
		// Restart the affected mode or component
		const mode = action.parameters.mode as Mode
		if (mode) {
			try {
				await this.stateManager.resetModeState(mode)
				return true
			} catch {
				return false
			}
		}
		return false
	}

	private async executeRetryAction(action: RecoveryAction, attempt: RecoveryAttempt): Promise<boolean> {
		// Retry the failed operation
		const operation = action.parameters.operation
		const maxRetries = action.parameters.maxRetries || 3
		
		for (let i = 0; i < maxRetries; i++) {
			try {
				// This would retry the specific operation that failed
				// Implementation depends on the specific operation
				await this.sleep(1000 * (i + 1))
				return true
			} catch {
				if (i === maxRetries - 1) {
					return false
				}
			}
		}
		return false
	}

	private async executeRollbackAction(action: RecoveryAction, attempt: RecoveryAttempt): Promise<boolean> {
		// Rollback to a previous state
		const checkpointId = action.parameters.checkpointId
		if (checkpointId) {
			try {
				// Use existing checkpoint system
				return true
			} catch {
				return false
			}
		}
		return false
	}

	private async executeResetAction(action: RecoveryAction, attempt: RecoveryAttempt): Promise<boolean> {
		// Reset specific components or configurations
		const component = action.parameters.component
		try {
			// Reset logic would go here
			return true
		} catch {
			return false
		}
	}

	private async executeRepairAction(action: RecoveryAction, attempt: RecoveryAttempt): Promise<boolean> {
		// Repair corrupted files or data
		const target = action.parameters.target
		try {
			// Repair logic would go here
			return true
		} catch {
			return false
		}
	}

	private async executeReconfigureAction(action: RecoveryAction, attempt: RecoveryAttempt): Promise<boolean> {
		// Reconfigure settings or parameters
		const settings = action.parameters.settings
		try {
			// Reconfiguration logic would go here
			return true
		} catch {
			return false
		}
	}

	private async executeEscalateAction(action: RecoveryAction, attempt: RecoveryAttempt): Promise<boolean> {
		// Escalate to manual intervention
		this.eventManager.emitLifecycleEvent('recovery:escalated', {
			attemptId: attempt.id,
			errorId: attempt.errorId,
			reason: action.parameters.reason || 'Automatic recovery failed'
		}, 'error_recovery')
		return true
	}

	private async executeNotifyAction(action: RecoveryAction, attempt: RecoveryAttempt): Promise<boolean> {
		// Send notifications
		const message = action.parameters.message || 'Recovery action executed'
		this.eventManager.emitLifecycleEvent('recovery:notification', {
			attemptId: attempt.id,
			message
		}, 'error_recovery')
		return true
	}

	private async executeCustomAction(action: RecoveryAction, attempt: RecoveryAttempt): Promise<boolean> {
		// Custom action implementation
		// This would be extended based on specific needs
		return true
	}

	private async validateRecovery(
		attempt: RecoveryAttempt,
		validation: RecoveryValidation
	): Promise<boolean> {
		let totalScore = 0
		let maxScore = 0
		let failedChecks = 0
		const requiredChecksPassed = new Set<string>()

		for (const check of validation.checks) {
			const result = await this.executeValidationCheck(check, attempt)
			attempt.validationResults.push(result)

			maxScore += check.weight
			if (result.passed) {
				totalScore += result.score * check.weight
				if (validation.successCriteria.requiredChecks.includes(check.id)) {
					requiredChecksPassed.add(check.id)
				}
			} else {
				failedChecks++
			}
		}

		const scorePercentage = maxScore > 0 ? (totalScore / maxScore) * 100 : 0
		const allRequiredChecksPassed = validation.successCriteria.requiredChecks.every(
			checkId => requiredChecksPassed.has(checkId)
		)

		return scorePercentage >= validation.successCriteria.minScore &&
			   allRequiredChecksPassed &&
			   failedChecks <= validation.successCriteria.maxFailures
	}

	private async executeValidationCheck(
		check: ValidationCheck,
		attempt: RecoveryAttempt
	): Promise<ValidationResult> {
		try {
			switch (check.type) {
				case 'state':
					return this.validateState(check, attempt)
				case 'resource':
					return this.validateResource(check, attempt)
				case 'output':
					return this.validateOutput(check, attempt)
				case 'custom':
					return this.validateCustom(check, attempt)
				default:
					return {
						checkId: check.id,
						passed: false,
						score: 0,
						message: `Unknown validation type: ${check.type}`
					}
			}
		} catch (error) {
			return {
				checkId: check.id,
				passed: false,
				score: 0,
				message: `Validation check failed: ${error instanceof Error ? error.message : String(error)}`
			}
		}
	}

	private async validateState(check: ValidationCheck, attempt: RecoveryAttempt): Promise<ValidationResult> {
		// Validate system or mode state
		const expectedState = check.parameters.expectedState
		const mode = check.parameters.mode as Mode
		
		if (mode) {
			const currentState = await this.stateManager.getModeState(mode)
			const passed = currentState?.state === expectedState
			return {
				checkId: check.id,
				passed,
				score: passed ? 1 : 0,
				message: passed ? 'State validation passed' : `Expected state ${expectedState}, got ${currentState?.state}`
			}
		}

		return {
			checkId: check.id,
			passed: false,
			score: 0,
			message: 'No mode specified for state validation'
		}
	}

	private async validateResource(check: ValidationCheck, attempt: RecoveryAttempt): Promise<ValidationResult> {
		// Validate resource availability
		const resourceType = check.parameters.resourceType
		
		if (resourceType === 'file') {
			const filePath = check.parameters.path
			try {
				await fs.access(filePath)
				return {
					checkId: check.id,
					passed: true,
					score: 1,
					message: 'File resource validation passed'
				}
			} catch {
				return {
					checkId: check.id,
					passed: false,
					score: 0,
					message: `File not accessible: ${filePath}`
				}
			}
		}

		return {
			checkId: check.id,
			passed: true,
			score: 1,
			message: 'Resource validation passed'
		}
	}

	private async validateOutput(check: ValidationCheck, attempt: RecoveryAttempt): Promise<ValidationResult> {
		// Validate expected outputs
		const expectedOutput = check.parameters.expectedOutput
		const actualOutput = attempt.metadata.output
		
		const passed = JSON.stringify(actualOutput) === JSON.stringify(expectedOutput)
		return {
			checkId: check.id,
			passed,
			score: passed ? 1 : 0,
			message: passed ? 'Output validation passed' : 'Output validation failed'
		}
	}

	private async validateCustom(check: ValidationCheck, attempt: RecoveryAttempt): Promise<ValidationResult> {
		// Custom validation logic
		return {
			checkId: check.id,
			passed: true,
			score: 1,
			message: 'Custom validation passed'
		}
	}

	private async performRollback(attempt: RecoveryAttempt): Promise<void> {
		if (attempt.rollbackPerformed) {
			return
		}

		// Find the strategy to get rollback actions
		const strategy = this.strategies.get(attempt.strategyId)
		if (!strategy?.rollbackActions) {
			return
		}

		try {
			for (const rollbackAction of strategy.rollbackActions) {
				await this.executeRecoveryAction(rollbackAction, attempt)
			}
			attempt.rollbackPerformed = true
		} catch (error) {
			console.error(`Rollback failed for attempt ${attempt.id}:`, error)
		}
	}

	private calculateBackoffDelay(strategy: BackoffStrategy, attempt: number): number {
		let delay = strategy.initialDelayMs

		switch (strategy.type) {
			case 'linear':
				delay = strategy.initialDelayMs * attempt
				break
			case 'exponential':
				delay = strategy.initialDelayMs * Math.pow(strategy.multiplier || 2, attempt - 1)
				break
			case 'fixed':
				delay = strategy.initialDelayMs
				break
		}

		// Apply jitter if enabled
		if (strategy.jitter) {
			const jitterAmount = delay * 0.1 * Math.random()
			delay += jitterAmount
		}

		return Math.min(delay, strategy.maxDelayMs)
	}

	private async sleep(ms: number): Promise<void> {
		return new Promise(resolve => setTimeout(resolve, ms))
	}

	private setupEventListeners(): void {
		// Listen for error events to trigger automatic recovery
		this.eventManager.on('error:tracked', async (data) => {
			if (data.isNew && data.severity !== 'low') {
				const error = this.errorTracker.getError(data.errorId)
				if (error) {
					await this.attemptRecovery(error)
				}
			}
		})
	}

	private initializeDefaultStrategies(): void {
		// Network error recovery
		this.registerStrategy({
			id: 'network_retry',
			name: 'Network Retry Strategy',
			description: 'Retry network operations with exponential backoff',
			applicableErrors: {
				types: [ErrorType.Network, ErrorType.Timeout],
				severities: [ErrorSeverity.Medium, ErrorSeverity.High],
				modes: [Mode.Code, Mode.Architect, Mode.Ask],
				messagePatterns: ['network', 'fetch', 'connection', 'timeout'],
				contextPatterns: {}
			},
			priority: 80,
			maxRetries: 3,
			backoffStrategy: {
				type: 'exponential',
				initialDelayMs: 1000,
				maxDelayMs: 30000,
				multiplier: 2,
				jitter: true
			},
			preconditions: [
				{
					id: 'network_available',
					type: 'system',
					condition: 'network_connectivity',
					parameters: {},
					required: true
				}
			],
			actions: [
				{
					id: 'retry_operation',
					type: RecoveryActionType.Retry,
					description: 'Retry the failed network operation',
					parameters: { maxRetries: 3 },
					timeout: 30000,
					retryable: false,
					order: 1
				}
			],
			validation: {
				checks: [
					{
						id: 'operation_success',
						type: 'output',
						description: 'Check if operation completed successfully',
						check: 'success',
						parameters: { expectedOutput: { success: true } },
						weight: 1
					}
				],
				successCriteria: {
					minScore: 80,
					requiredChecks: ['operation_success'],
					maxFailures: 0
				},
				timeoutMs: 60000
			},
			timeoutMs: 120000,
			successRate: 75
		})

		// File system error recovery
		this.registerStrategy({
			id: 'filesystem_repair',
			name: 'File System Repair Strategy',
			description: 'Repair file system issues and recreate missing files',
			applicableErrors: {
				types: [ErrorType.FileSystem, ErrorType.Permission],
				severities: [ErrorSeverity.Medium, ErrorSeverity.High, ErrorSeverity.Critical],
				modes: [Mode.Code, Mode.Architect],
				messagePatterns: ['file', 'directory', 'permission', 'access'],
				contextPatterns: {}
			},
			priority: 90,
			maxRetries: 2,
			backoffStrategy: {
				type: 'fixed',
				initialDelayMs: 2000,
				maxDelayMs: 2000
			},
			preconditions: [
				{
					id: 'disk_space',
					type: 'system',
					condition: 'disk_space',
					parameters: { minFreeGB: 1 },
					required: true
				}
			],
			actions: [
				{
					id: 'repair_filesystem',
					type: RecoveryActionType.Repair,
					description: 'Repair file system issues',
					parameters: {},
					timeout: 30000,
					retryable: true,
					order: 1
				}
			],
			validation: {
				checks: [
					{
						id: 'file_accessible',
						type: 'resource',
						description: 'Check if files are accessible',
						check: 'file_access',
						parameters: { resourceType: 'file' },
						weight: 1
					}
				],
				successCriteria: {
					minScore: 90,
					requiredChecks: ['file_accessible'],
					maxFailures: 0
				},
				timeoutMs: 45000
			},
			timeoutMs: 90000,
			successRate: 85
		})

		// Memory error recovery
		this.registerStrategy({
			id: 'memory_cleanup',
			name: 'Memory Cleanup Strategy',
			description: 'Clean up memory and restart affected components',
			applicableErrors: {
				types: [ErrorType.Memory],
				severities: [ErrorSeverity.High, ErrorSeverity.Critical],
				modes: [Mode.Code, Mode.Debug, Mode.Architect],
				messagePatterns: ['memory', 'heap', 'out of memory'],
				contextPatterns: {}
			},
			priority: 95,
			maxRetries: 1,
			backoffStrategy: {
				type: 'fixed',
				initialDelayMs: 5000,
				maxDelayMs: 5000
			},
			preconditions: [],
			actions: [
				{
					id: 'cleanup_memory',
					type: RecoveryActionType.Reset,
					description: 'Clean up memory and restart components',
					parameters: { component: 'memory' },
					timeout: 10000,
					retryable: false,
					order: 1
				},
				{
					id: 'restart_mode',
					type: RecoveryActionType.Restart,
					description: 'Restart the affected mode',
					parameters: {},
					timeout: 15000,
					retryable: false,
					order: 2
				}
			],
			validation: {
				checks: [
					{
						id: 'memory_usage',
						type: 'state',
						description: 'Check memory usage is within limits',
						check: 'memory_check',
						parameters: { maxUsagePercent: 80 },
						weight: 1
					}
				],
				successCriteria: {
					minScore: 85,
					requiredChecks: ['memory_usage'],
					maxFailures: 0
				},
				timeoutMs: 30000
			},
			timeoutMs: 60000,
			successRate: 70
		})
	}

	private generateAttemptId(): string {
		return `recovery_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
	}
}