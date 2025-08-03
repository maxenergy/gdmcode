import * as vscode from "vscode"
import * as path from "path"
import * as fs from "fs/promises"
import { EventManager } from "../lifecycle/EventManager"
import { ModeStateManager } from "../lifecycle/ModeStateManager"
import { ErrorClassificationTracking, ModeError, ErrorSeverity, ErrorPriority, ResolutionType } from "./ErrorClassificationTracking"
import { AutomaticRecoveryMechanisms, RecoveryAttempt, RecoveryStatus } from "./AutomaticRecoveryMechanisms"
import { CommonModes } from "../../shared/types"

// Create Mode constants for easier usage
const Mode = CommonModes

export interface EscalationRule {
	id: string
	name: string
	description: string
	triggers: EscalationTrigger[]
	conditions: EscalationCondition[]
	actions: EscalationAction[]
	priority: number
	enabled: boolean
	cooldownMs: number
	lastTriggered?: Date
}

export interface EscalationTrigger {
	id: string
	type: EscalationTriggerType
	parameters: Record<string, any>
	threshold?: number
	timeWindowMs?: number
}

export interface EscalationCondition {
	id: string
	type: 'error_count' | 'recovery_failures' | 'severity' | 'time_elapsed' | 'user_action' | 'custom'
	operator: 'gt' | 'gte' | 'lt' | 'lte' | 'eq' | 'neq' | 'contains' | 'matches'
	value: any
	field?: string
}

export interface EscalationAction {
	id: string
	type: EscalationActionType
	description: string
	parameters: Record<string, any>
	order: number
	required: boolean
	timeout?: number
}

export interface ManualInterventionRequest {
	id: string
	errorId: string
	escalationRuleId?: string
	title: string
	description: string
	severity: InterventionSeverity
	context: InterventionContext
	suggestedActions: SuggestedAction[]
	status: InterventionStatus
	assignedTo?: string
	createdAt: Date
	updatedAt: Date
	resolvedAt?: Date
	resolution?: InterventionResolution
	userFeedback?: UserFeedback[]
	attachments: InterventionAttachment[]
}

export interface InterventionContext {
	errorDetails: ModeError
	recoveryAttempts: RecoveryAttempt[]
	systemState: SystemStateSnapshot
	userActions: UserAction[]
	relatedErrors: string[]
	workflowContext?: WorkflowContext
}

export interface SystemStateSnapshot {
	timestamp: Date
	modes: Record<Mode, any>
	memory: NodeJS.MemoryUsage
	tasks: any[]
	environment: Record<string, any>
	logs: LogEntry[]
}

export interface UserAction {
	id: string
	timestamp: Date
	action: string
	parameters: Record<string, any>
	result?: any
	duration?: number
}

export interface WorkflowContext {
	workflowId: string
	currentStep: string
	completedSteps: string[]
	blockedSteps: string[]
	dependencies: string[]
}

export interface SuggestedAction {
	id: string
	title: string
	description: string
	type: SuggestedActionType
	parameters: Record<string, any>
	confidence: number
	estimatedTime: number
	riskLevel: RiskLevel
	prerequisites: string[]
}

export interface InterventionResolution {
	id: string
	type: ResolutionType
	description: string
	actions: ResolutionAction[]
	effectiveness: number
	timeToResolve: number
	resolvedBy: string
	verified: boolean
	preventionMeasures?: PreventionMeasure[]
}

export interface ResolutionAction {
	id: string
	description: string
	type: string
	parameters: Record<string, any>
	executed: boolean
	result?: any
	timestamp?: Date
}

export interface PreventionMeasure {
	id: string
	description: string
	type: 'configuration' | 'process' | 'monitoring' | 'training'
	implementation: string
	priority: number
}

export interface UserFeedback {
	id: string
	timestamp: Date
	type: 'comment' | 'rating' | 'suggestion' | 'question'
	content: string
	rating?: number
	helpful?: boolean
}

export interface InterventionAttachment {
	id: string
	name: string
	type: 'log' | 'screenshot' | 'config' | 'code' | 'document'
	path: string
	size: number
	createdAt: Date
}

export interface LogEntry {
	timestamp: Date
	level: 'debug' | 'info' | 'warn' | 'error'
	message: string
	source: string
	metadata?: Record<string, any>
}

export interface EscalationMetrics {
	totalEscalations: number
	escalationsByRule: Record<string, number>
	escalationsBySeverity: Record<InterventionSeverity, number>
	averageResolutionTime: number
	resolutionRate: number
	userSatisfaction: number
	preventionEffectiveness: number
}

export enum EscalationTriggerType {
	RecoveryFailure = 'recovery_failure',
	ErrorFrequency = 'error_frequency',
	CriticalError = 'critical_error',
	UserRequest = 'user_request',
	SystemThreshold = 'system_threshold',
	TimeElapsed = 'time_elapsed',
	Custom = 'custom'
}

export enum EscalationActionType {
	CreateIntervention = 'create_intervention',
	NotifyUser = 'notify_user',
	NotifyAdmin = 'notify_admin',
	CreateTicket = 'create_ticket',
	PauseWorkflow = 'pause_workflow',
	CollectDiagnostics = 'collect_diagnostics',
	Custom = 'custom'
}

export enum InterventionSeverity {
	Low = 'low',
	Medium = 'medium',
	High = 'high',
	Critical = 'critical',
	Urgent = 'urgent'
}

export enum InterventionStatus {
	Open = 'open',
	InProgress = 'in_progress',
	WaitingForUser = 'waiting_for_user',
	Resolved = 'resolved',
	Closed = 'closed',
	Cancelled = 'cancelled'
}

export enum SuggestedActionType {
	Restart = 'restart',
	Reconfigure = 'reconfigure',
	Update = 'update',
	Repair = 'repair',
	Investigate = 'investigate',
	Contact = 'contact',
	Custom = 'custom'
}

export enum RiskLevel {
	Low = 'low',
	Medium = 'medium',
	High = 'high',
	Critical = 'critical'
}

export class ErrorEscalationManualIntervention {
	private static instance: ErrorEscalationManualIntervention
	private workspaceRoot: string
	private eventManager: EventManager
	private stateManager: ModeStateManager
	private errorTracker: ErrorClassificationTracking
	private recoveryMechanisms: AutomaticRecoveryMechanisms
	private escalationRules: Map<string, EscalationRule> = new Map()
	private interventionRequests: Map<string, ManualInterventionRequest> = new Map()
	private userActions: UserAction[] = []

	private constructor(workspaceRoot: string) {
		this.workspaceRoot = workspaceRoot
		this.eventManager = EventManager.getInstance()
		this.stateManager = ModeStateManager.getInstance(workspaceRoot)
		this.errorTracker = ErrorClassificationTracking.getInstance(workspaceRoot)
		this.recoveryMechanisms = AutomaticRecoveryMechanisms.getInstance(workspaceRoot)
		this.initializeDefaultRules()
		this.setupEventListeners()
	}

	public static getInstance(workspaceRoot: string): ErrorEscalationManualIntervention {
		if (!ErrorEscalationManualIntervention.instance) {
			ErrorEscalationManualIntervention.instance = new ErrorEscalationManualIntervention(workspaceRoot)
		}
		return ErrorEscalationManualIntervention.instance
	}

	/**
	 * Evaluate escalation rules for an error
	 */
	public async evaluateEscalation(error: ModeError, recoveryAttempts: RecoveryAttempt[] = []): Promise<void> {
		const applicableRules = Array.from(this.escalationRules.values())
			.filter(rule => rule.enabled && this.isRuleApplicable(rule, error, recoveryAttempts))
			.sort((a, b) => b.priority - a.priority)

		for (const rule of applicableRules) {
			// Check cooldown
			if (rule.lastTriggered && rule.cooldownMs > 0) {
				const timeSinceLastTrigger = Date.now() - rule.lastTriggered.getTime()
				if (timeSinceLastTrigger < rule.cooldownMs) {
					continue
				}
			}

			// Check conditions
			const conditionsMet = await this.evaluateConditions(rule.conditions, error, recoveryAttempts)
			if (!conditionsMet) {
				continue
			}

			// Execute escalation actions
			await this.executeEscalationActions(rule, error, recoveryAttempts)
			rule.lastTriggered = new Date()

			this.eventManager.emitLifecycleEvent('escalation:triggered', {
				ruleId: rule.id,
				errorId: error.id,
				ruleName: rule.name
			}, 'error_escalation')

			break // Execute only the highest priority applicable rule
		}
	}

	/**
	 * Create a manual intervention request
	 */
	public async createInterventionRequest(
		error: ModeError,
		options: {
			title?: string
			description?: string
			severity?: InterventionSeverity
			suggestedActions?: SuggestedAction[]
			escalationRuleId?: string
		} = {}
	): Promise<ManualInterventionRequest> {
		const recoveryAttempts = this.getRecoveryAttemptsForError(error.id)
		const systemState = await this.captureSystemState()
		
		const request: ManualInterventionRequest = {
			id: this.generateInterventionId(),
			errorId: error.id,
			escalationRuleId: options.escalationRuleId,
			title: options.title || `Manual intervention required for ${error.type} error`,
			description: options.description || this.generateInterventionDescription(error, recoveryAttempts),
			severity: options.severity || this.determineSeverity(error),
			context: {
				errorDetails: error,
				recoveryAttempts,
				systemState,
				userActions: this.getUserActionsForError(error.id),
				relatedErrors: this.findRelatedErrors(error),
				workflowContext: await this.getWorkflowContext(error)
			},
			suggestedActions: options.suggestedActions || await this.generateSuggestedActions(error, recoveryAttempts),
			status: InterventionStatus.Open,
			createdAt: new Date(),
			updatedAt: new Date(),
			userFeedback: [],
			attachments: await this.collectDiagnosticAttachments(error)
		}

		this.interventionRequests.set(request.id, request)
		await this.persistInterventionRequest(request)

		this.eventManager.emitLifecycleEvent('intervention:created', {
			requestId: request.id,
			errorId: error.id,
			severity: request.severity,
			title: request.title
		}, 'manual_intervention')

		return request
	}

	/**
	 * Update intervention request status
	 */
	public async updateInterventionStatus(
		requestId: string,
		status: InterventionStatus,
		assignedTo?: string
	): Promise<boolean> {
		const request = this.interventionRequests.get(requestId)
		if (!request) {
			return false
		}

		request.status = status
		request.updatedAt = new Date()
		if (assignedTo) {
			request.assignedTo = assignedTo
		}

		await this.persistInterventionRequest(request)

		this.eventManager.emitLifecycleEvent('intervention:status_updated', {
			requestId,
			status,
			assignedTo
		}, 'manual_intervention')

		return true
	}

	/**
	 * Resolve intervention request
	 */
	public async resolveInterventionRequest(
		requestId: string,
		resolution: Omit<InterventionResolution, 'id'>
	): Promise<boolean> {
		const request = this.interventionRequests.get(requestId)
		if (!request) {
			return false
		}

		const interventionResolution: InterventionResolution = {
			...resolution,
			id: this.generateResolutionId()
		}

		request.resolution = interventionResolution
		request.status = InterventionStatus.Resolved
		request.resolvedAt = new Date()
		request.updatedAt = new Date()

		await this.persistInterventionRequest(request)

		// Mark the original error as resolved
		await this.errorTracker.resolveError(request.errorId, {
			type: resolution.type,
			description: resolution.description,
			steps: resolution.actions.map(action => ({
				id: action.id,
				description: action.description,
				action: action.type,
				parameters: action.parameters,
				automated: false,
				order: 0
			})),
			effectiveness: resolution.effectiveness,
			timeToResolve: resolution.timeToResolve,
			resolvedBy: resolution.resolvedBy,
			verified: resolution.verified
		})

		// Implement prevention measures
		if (resolution.preventionMeasures) {
			await this.implementPreventionMeasures(resolution.preventionMeasures)
		}

		this.eventManager.emitLifecycleEvent('intervention:resolved', {
			requestId,
			errorId: request.errorId,
			resolutionType: resolution.type,
			effectiveness: resolution.effectiveness
		}, 'manual_intervention')

		return true
	}

	/**
	 * Add user feedback to intervention request
	 */
	public async addUserFeedback(
		requestId: string,
		feedback: Omit<UserFeedback, 'id' | 'timestamp'>
	): Promise<boolean> {
		const request = this.interventionRequests.get(requestId)
		if (!request) {
			return false
		}

		const userFeedback: UserFeedback = {
			...feedback,
			id: this.generateFeedbackId(),
			timestamp: new Date()
		}

		request.userFeedback.push(userFeedback)
		request.updatedAt = new Date()

		await this.persistInterventionRequest(request)

		this.eventManager.emitLifecycleEvent('intervention:feedback_added', {
			requestId,
			feedbackType: feedback.type,
			rating: feedback.rating
		}, 'manual_intervention')

		return true
	}

	/**
	 * Get intervention requests by criteria
	 */
	public getInterventionRequests(criteria: {
		status?: InterventionStatus
		severity?: InterventionSeverity
		assignedTo?: string
		errorId?: string
		timeRange?: { start: Date; end: Date }
	} = {}): ManualInterventionRequest[] {
		return Array.from(this.interventionRequests.values()).filter(request => {
			if (criteria.status && request.status !== criteria.status) return false
			if (criteria.severity && request.severity !== criteria.severity) return false
			if (criteria.assignedTo && request.assignedTo !== criteria.assignedTo) return false
			if (criteria.errorId && request.errorId !== criteria.errorId) return false
			if (criteria.timeRange) {
				if (request.createdAt < criteria.timeRange.start || request.createdAt > criteria.timeRange.end) {
					return false
				}
			}
			return true
		})
	}

	/**
	 * Get escalation metrics
	 */
	public getEscalationMetrics(): EscalationMetrics {
		const requests = Array.from(this.interventionRequests.values())
		const resolvedRequests = requests.filter(r => r.status === InterventionStatus.Resolved)

		const escalationsByRule = requests.reduce((acc, request) => {
			if (request.escalationRuleId) {
				acc[request.escalationRuleId] = (acc[request.escalationRuleId] || 0) + 1
			}
			return acc
		}, {} as Record<string, number>)

		const escalationsBySeverity = requests.reduce((acc, request) => {
			acc[request.severity] = (acc[request.severity] || 0) + 1
			return acc
		}, {} as Record<InterventionSeverity, number>)

		const averageResolutionTime = resolvedRequests.length > 0
			? resolvedRequests.reduce((sum, request) => {
				if (request.resolvedAt && request.resolution) {
					return sum + request.resolution.timeToResolve
				}
				return sum
			}, 0) / resolvedRequests.length
			: 0

		const resolutionRate = requests.length > 0 ? (resolvedRequests.length / requests.length) * 100 : 0

		const userSatisfaction = this.calculateUserSatisfaction(requests)
		const preventionEffectiveness = this.calculatePreventionEffectiveness(resolvedRequests)

		return {
			totalEscalations: requests.length,
			escalationsByRule,
			escalationsBySeverity,
			averageResolutionTime,
			resolutionRate,
			userSatisfaction,
			preventionEffectiveness
		}
	}

	/**
	 * Register escalation rule
	 */
	public registerEscalationRule(rule: EscalationRule): void {
		this.escalationRules.set(rule.id, rule)
		
		this.eventManager.emitLifecycleEvent('escalation:rule_registered', {
			ruleId: rule.id,
			name: rule.name
		}, 'error_escalation')
	}

	/**
	 * Track user action
	 */
	public trackUserAction(action: Omit<UserAction, 'id' | 'timestamp'>): void {
		const userAction: UserAction = {
			...action,
			id: this.generateActionId(),
			timestamp: new Date()
		}

		this.userActions.push(userAction)

		// Keep only recent actions (last 1000)
		if (this.userActions.length > 1000) {
			this.userActions = this.userActions.slice(-1000)
		}

		this.eventManager.emitLifecycleEvent('user:action_tracked', {
			actionId: userAction.id,
			action: userAction.action
		}, 'user_tracking')
	}

	private isRuleApplicable(rule: EscalationRule, error: ModeError, recoveryAttempts: RecoveryAttempt[]): boolean {
		return rule.triggers.some(trigger => this.evaluateTrigger(trigger, error, recoveryAttempts))
	}

	private evaluateTrigger(trigger: EscalationTrigger, error: ModeError, recoveryAttempts: RecoveryAttempt[]): boolean {
		switch (trigger.type) {
			case EscalationTriggerType.RecoveryFailure:
				const failedAttempts = recoveryAttempts.filter(a => a.status === RecoveryStatus.Failed).length
				return failedAttempts >= (trigger.threshold || 1)

			case EscalationTriggerType.ErrorFrequency:
				const recentErrors = this.errorTracker.searchErrors({
					type: error.type,
					mode: error.mode,
					timeRange: {
						start: new Date(Date.now() - (trigger.timeWindowMs || 3600000)),
						end: new Date()
					}
				})
				return recentErrors.length >= (trigger.threshold || 3)

			case EscalationTriggerType.CriticalError:
				return error.severity === ErrorSeverity.Critical || error.priority === ErrorPriority.P1

			case EscalationTriggerType.UserRequest:
				return this.hasRecentUserRequest(error.id, trigger.timeWindowMs || 3600000)

			case EscalationTriggerType.SystemThreshold:
				return this.checkSystemThreshold(trigger.parameters)

			case EscalationTriggerType.TimeElapsed:
				const timeElapsed = Date.now() - error.createdAt.getTime()
				return timeElapsed >= (trigger.threshold || 1800000) // 30 minutes default

			default:
				return false
		}
	}

	private async evaluateConditions(
		conditions: EscalationCondition[],
		error: ModeError,
		recoveryAttempts: RecoveryAttempt[]
	): Promise<boolean> {
		for (const condition of conditions) {
			const result = await this.evaluateCondition(condition, error, recoveryAttempts)
			if (!result) {
				return false
			}
		}
		return true
	}

	private async evaluateCondition(
		condition: EscalationCondition,
		error: ModeError,
		recoveryAttempts: RecoveryAttempt[]
	): Promise<boolean> {
		let actualValue: any

		switch (condition.type) {
			case 'error_count':
				actualValue = error.metadata.frequency
				break
			case 'recovery_failures':
				actualValue = recoveryAttempts.filter(a => a.status === RecoveryStatus.Failed).length
				break
			case 'severity':
				actualValue = error.severity
				break
			case 'time_elapsed':
				actualValue = Date.now() - error.createdAt.getTime()
				break
			case 'user_action':
				actualValue = this.hasRecentUserAction(condition.value, 3600000)
				break
			default:
				return true
		}

		return this.compareValues(actualValue, condition.operator, condition.value)
	}

	private compareValues(actual: any, operator: string, expected: any): boolean {
		switch (operator) {
			case 'gt': return actual > expected
			case 'gte': return actual >= expected
			case 'lt': return actual < expected
			case 'lte': return actual <= expected
			case 'eq': return actual === expected
			case 'neq': return actual !== expected
			case 'contains': return String(actual).includes(String(expected))
			case 'matches': return new RegExp(expected).test(String(actual))
			default: return false
		}
	}

	private async executeEscalationActions(
		rule: EscalationRule,
		error: ModeError,
		recoveryAttempts: RecoveryAttempt[]
	): Promise<void> {
		const sortedActions = rule.actions.sort((a, b) => a.order - b.order)

		for (const action of sortedActions) {
			try {
				await this.executeEscalationAction(action, error, recoveryAttempts, rule.id)
			} catch (err) {
				console.error(`Failed to execute escalation action ${action.id}:`, err)
				if (action.required) {
					throw err
				}
			}
		}
	}

	private async executeEscalationAction(
		action: EscalationAction,
		error: ModeError,
		recoveryAttempts: RecoveryAttempt[],
		ruleId: string
	): Promise<void> {
		switch (action.type) {
			case EscalationActionType.CreateIntervention:
				await this.createInterventionRequest(error, {
					escalationRuleId: ruleId,
					...action.parameters
				})
				break

			case EscalationActionType.NotifyUser:
				await this.notifyUser(action.parameters.message || `Error requires attention: ${error.message}`, error)
				break

			case EscalationActionType.NotifyAdmin:
				await this.notifyAdmin(action.parameters.message || `Critical error escalated: ${error.message}`, error)
				break

			case EscalationActionType.CreateTicket:
				await this.createSupportTicket(error, action.parameters)
				break

			case EscalationActionType.PauseWorkflow:
				await this.pauseWorkflow(error, action.parameters)
				break

			case EscalationActionType.CollectDiagnostics:
				await this.collectDiagnostics(error, action.parameters)
				break

			default:
				console.warn(`Unknown escalation action type: ${action.type}`)
		}
	}

	private async notifyUser(message: string, error: ModeError): Promise<void> {
		// Show VS Code notification
		const action = await vscode.window.showErrorMessage(
			message,
			'View Details',
			'Dismiss'
		)

		if (action === 'View Details') {
			// Open intervention request or error details
			this.eventManager.emitLifecycleEvent('user:notification_clicked', {
				errorId: error.id,
				action: 'view_details'
			}, 'user_interaction')
		}
	}

	private async notifyAdmin(message: string, error: ModeError): Promise<void> {
		// Send admin notification (could be email, Slack, etc.)
		this.eventManager.emitLifecycleEvent('admin:notification_sent', {
			errorId: error.id,
			message
		}, 'admin_notification')
	}

	private async createSupportTicket(error: ModeError, parameters: Record<string, any>): Promise<void> {
		// Create support ticket in external system
		const ticket = {
			title: `Kilocode Error: ${error.type} in ${error.mode}`,
			description: error.message,
			priority: this.mapPriorityToTicket(error.priority),
			metadata: {
				errorId: error.id,
				mode: error.mode,
				source: error.source,
				...parameters
			}
		}

		this.eventManager.emitLifecycleEvent('support:ticket_created', {
			errorId: error.id,
			ticket
		}, 'support_integration')
	}

	private async pauseWorkflow(error: ModeError, parameters: Record<string, any>): Promise<void> {
		// Pause the current workflow
		const workflowId = parameters.workflowId || error.context.task
		if (workflowId) {
			this.eventManager.emitLifecycleEvent('workflow:paused', {
				workflowId,
				reason: `Error escalation: ${error.message}`,
				errorId: error.id
			}, 'workflow_control')
		}
	}

	private async collectDiagnostics(error: ModeError, parameters: Record<string, any>): Promise<void> {
		// Collect additional diagnostic information
		const diagnostics = {
			timestamp: new Date(),
			errorId: error.id,
			systemState: await this.captureSystemState(),
			logs: await this.collectRecentLogs(parameters.logLines || 100),
			configuration: await this.collectConfiguration(),
			environment: process.env
		}

		const diagnosticsPath = path.join(
			this.workspaceRoot,
			'.kiro',
			'diagnostics',
			`${error.id}_${Date.now()}.json`
		)

		await this.ensureDirectoryExists(path.dirname(diagnosticsPath))
		await fs.writeFile(diagnosticsPath, JSON.stringify(diagnostics, null, 2), 'utf-8')

		this.eventManager.emitLifecycleEvent('diagnostics:collected', {
			errorId: error.id,
			path: diagnosticsPath
		}, 'diagnostics')
	}

	private determineSeverity(error: ModeError): InterventionSeverity {
		switch (error.severity) {
			case ErrorSeverity.Critical:
				return InterventionSeverity.Critical
			case ErrorSeverity.High:
				return InterventionSeverity.High
			case ErrorSeverity.Medium:
				return InterventionSeverity.Medium
			default:
				return InterventionSeverity.Low
		}
	}

	private generateInterventionDescription(error: ModeError, recoveryAttempts: RecoveryAttempt[]): string {
		let description = `A ${error.severity} ${error.type} error occurred in ${error.mode} mode: ${error.message}\n\n`
		
		if (recoveryAttempts.length > 0) {
			description += `Automatic recovery attempts (${recoveryAttempts.length}):\n`
			recoveryAttempts.forEach((attempt, index) => {
				description += `${index + 1}. ${attempt.strategyId} - ${attempt.status}\n`
			})
			description += '\n'
		}

		description += 'Manual intervention is required to resolve this issue.'
		return description
	}

	private async generateSuggestedActions(
		error: ModeError,
		recoveryAttempts: RecoveryAttempt[]
	): Promise<SuggestedAction[]> {
		const actions: SuggestedAction[] = []

		// Add common suggested actions based on error type
		switch (error.type) {
			case 'network':
				actions.push({
					id: 'check_connection',
					title: 'Check Network Connection',
					description: 'Verify internet connectivity and network settings',
					type: SuggestedActionType.Investigate,
					parameters: { target: 'network' },
					confidence: 90,
					estimatedTime: 5,
					riskLevel: RiskLevel.Low,
					prerequisites: []
				})
				break

			case 'filesystem':
				actions.push({
					id: 'check_permissions',
					title: 'Check File Permissions',
					description: 'Verify file and directory permissions',
					type: SuggestedActionType.Investigate,
					parameters: { target: 'filesystem' },
					confidence: 85,
					estimatedTime: 10,
					riskLevel: RiskLevel.Low,
					prerequisites: []
				})
				break

			case 'memory':
				actions.push({
					id: 'restart_application',
					title: 'Restart Application',
					description: 'Restart the application to free up memory',
					type: SuggestedActionType.Restart,
					parameters: { target: 'application' },
					confidence: 80,
					estimatedTime: 2,
					riskLevel: RiskLevel.Medium,
					prerequisites: ['save_work']
				})
				break
		}

		// Add generic actions
		actions.push({
			id: 'contact_support',
			title: 'Contact Support',
			description: 'Contact technical support for assistance',
			type: SuggestedActionType.Contact,
			parameters: { contact: 'support' },
			confidence: 100,
			estimatedTime: 30,
			riskLevel: RiskLevel.Low,
			prerequisites: []
		})

		return actions
	}

	private async captureSystemState(): Promise<SystemStateSnapshot> {
		const modes: Record<Mode, any> = {} as Record<Mode, any>
		
		// Capture state for each mode
		for (const mode of Object.values(Mode)) {
			try {
				modes[mode] = await this.stateManager.getModeState(mode)
			} catch {
				modes[mode] = null
			}
		}

		return {
			timestamp: new Date(),
			modes,
			memory: process.memoryUsage(),
			tasks: [], // Would get from task tracker
			environment: {
				platform: process.platform,
				version: process.version,
				arch: process.arch
			},
			logs: await this.collectRecentLogs(50)
		}
	}

	private async collectRecentLogs(lines: number): Promise<LogEntry[]> {
		// This would collect recent log entries
		// For now, return empty array
		return []
	}

	private async collectConfiguration(): Promise<Record<string, any>> {
		// Collect relevant configuration
		return {
			workspace: this.workspaceRoot,
			timestamp: new Date()
		}
	}

	private async collectDiagnosticAttachments(error: ModeError): Promise<InterventionAttachment[]> {
		const attachments: InterventionAttachment[] = []

		// Collect error log
		try {
			const logPath = path.join(this.workspaceRoot, '.kiro', 'logs', 'error.log')
			const stats = await fs.stat(logPath)
			attachments.push({
				id: this.generateAttachmentId(),
				name: 'error.log',
				type: 'log',
				path: logPath,
				size: stats.size,
				createdAt: new Date()
			})
		} catch {
			// Log file doesn't exist
		}

		return attachments
	}

	private getRecoveryAttemptsForError(errorId: string): RecoveryAttempt[] {
		// This would get recovery attempts from the recovery mechanisms
		// For now, return empty array
		return []
	}

	private getUserActionsForError(errorId: string): UserAction[] {
		// Filter user actions related to this error
		return this.userActions.filter(action => 
			action.parameters.errorId === errorId ||
			action.parameters.relatedTo === errorId
		)
	}

	private findRelatedErrors(error: ModeError): string[] {
		// Find errors with similar patterns or in the same context
		const relatedErrors = this.errorTracker.searchErrors({
			type: error.type,
			mode: error.mode,
			timeRange: {
				start: new Date(Date.now() - 3600000), // Last hour
				end: new Date()
			}
		})

		return relatedErrors
			.filter(e => e.id !== error.id)
			.map(e => e.id)
			.slice(0, 5) // Limit to 5 related errors
	}

	private async getWorkflowContext(error: ModeError): Promise<WorkflowContext | undefined> {
		// Get workflow context if available
		if (error.context.task) {
			return {
				workflowId: error.context.task,
				currentStep: error.context.phase,
				completedSteps: [],
				blockedSteps: [],
				dependencies: []
			}
		}
		return undefined
	}

	private hasRecentUserRequest(errorId: string, timeWindowMs: number): boolean {
		const cutoff = Date.now() - timeWindowMs
		return this.userActions.some(action => 
			action.timestamp.getTime() > cutoff &&
			action.action === 'request_help' &&
			action.parameters.errorId === errorId
		)
	}

	private checkSystemThreshold(parameters: Record<string, any>): boolean {
		// Check various system thresholds
		const thresholdType = parameters.type
		
		switch (thresholdType) {
			case 'memory':
				const memUsage = process.memoryUsage()
				const threshold = parameters.threshold || 0.8
				return (memUsage.heapUsed / memUsage.heapTotal) > threshold
			
			case 'error_rate':
				// Check error rate threshold
				return false // Simplified
			
			default:
				return false
		}
	}

	private hasRecentUserAction(actionType: string, timeWindowMs: number): boolean {
		const cutoff = Date.now() - timeWindowMs
		return this.userActions.some(action => 
			action.timestamp.getTime() > cutoff &&
			action.action === actionType
		)
	}

	private mapPriorityToTicket(priority: ErrorPriority): string {
		switch (priority) {
			case ErrorPriority.P1: return 'Critical'
			case ErrorPriority.P2: return 'High'
			case ErrorPriority.P3: return 'Medium'
			case ErrorPriority.P4: return 'Low'
			default: return 'Medium'
		}
	}

	private calculateUserSatisfaction(requests: ManualInterventionRequest[]): number {
		const ratingsCount = requests.reduce((count, request) => {
			return count + request.userFeedback.filter(f => f.rating !== undefined).length
		}, 0)

		if (ratingsCount === 0) return 0

		const totalRating = requests.reduce((sum, request) => {
			return sum + request.userFeedback.reduce((feedbackSum, feedback) => {
				return feedbackSum + (feedback.rating || 0)
			}, 0)
		}, 0)

		return (totalRating / ratingsCount) * 20 // Convert to 0-100 scale
	}

	private calculatePreventionEffectiveness(resolvedRequests: ManualInterventionRequest[]): number {
		const requestsWithPrevention = resolvedRequests.filter(r => 
			r.resolution?.preventionMeasures && r.resolution.preventionMeasures.length > 0
		)

		if (requestsWithPrevention.length === 0) return 0

		// This would track if similar errors occurred after prevention measures
		// For now, return a placeholder value
		return 75
	}

	private async implementPreventionMeasures(measures: PreventionMeasure[]): Promise<void> {
		for (const measure of measures) {
			try {
				await this.implementPreventionMeasure(measure)
			} catch (error) {
				console.error(`Failed to implement prevention measure ${measure.id}:`, error)
			}
		}
	}

	private async implementPreventionMeasure(measure: PreventionMeasure): Promise<void> {
		switch (measure.type) {
			case 'configuration':
				// Update configuration to prevent similar errors
				break
			case 'process':
				// Update processes or workflows
				break
			case 'monitoring':
				// Add monitoring or alerts
				break
			case 'training':
				// Create training materials or documentation
				break
		}

		this.eventManager.emitLifecycleEvent('prevention:measure_implemented', {
			measureId: measure.id,
			type: measure.type,
			description: measure.description
		}, 'prevention')
	}

	private setupEventListeners(): void {
		// Listen for recovery failures to trigger escalation
		this.eventManager.on('recovery:completed', async (data) => {
			if (data.status === RecoveryStatus.Failed) {
				const error = this.errorTracker.getError(data.errorId)
				if (error) {
					await this.evaluateEscalation(error, [])
				}
			}
		})

		// Listen for critical errors
		this.eventManager.on('error:tracked', async (data) => {
			if (data.severity === ErrorSeverity.Critical) {
				const error = this.errorTracker.getError(data.errorId)
				if (error) {
					await this.evaluateEscalation(error, [])
				}
			}
		})
	}

	private initializeDefaultRules(): void {
		// Critical error immediate escalation
		this.registerEscalationRule({
			id: 'critical_error_immediate',
			name: 'Critical Error Immediate Escalation',
			description: 'Immediately escalate critical errors',
			triggers: [
				{
					id: 'critical_error',
					type: EscalationTriggerType.CriticalError,
					parameters: {}
				}
			],
			conditions: [],
			actions: [
				{
					id: 'create_intervention',
					type: EscalationActionType.CreateIntervention,
					description: 'Create manual intervention request',
					parameters: {
						severity: InterventionSeverity.Critical,
						title: 'Critical Error Requires Immediate Attention'
					},
					order: 1,
					required: true
				},
				{
					id: 'notify_user',
					type: EscalationActionType.NotifyUser,
					description: 'Notify user of critical error',
					parameters: {
						message: 'A critical error has occurred and requires immediate attention.'
					},
					order: 2,
					required: false
				}
			],
			priority: 100,
			enabled: true,
			cooldownMs: 0
		})

		// Recovery failure escalation
		this.registerEscalationRule({
			id: 'recovery_failure_escalation',
			name: 'Recovery Failure Escalation',
			description: 'Escalate after multiple recovery failures',
			triggers: [
				{
					id: 'recovery_failures',
					type: EscalationTriggerType.RecoveryFailure,
					parameters: {},
					threshold: 2
				}
			],
			conditions: [
				{
					id: 'recovery_failures_count',
					type: 'recovery_failures',
					operator: 'gte',
					value: 2
				}
			],
			actions: [
				{
					id: 'create_intervention',
					type: EscalationActionType.CreateIntervention,
					description: 'Create manual intervention request',
					parameters: {
						title: 'Multiple Recovery Attempts Failed'
					},
					order: 1,
					required: true
				},
				{
					id: 'collect_diagnostics',
					type: EscalationActionType.CollectDiagnostics,
					description: 'Collect diagnostic information',
					parameters: { logLines: 200 },
					order: 2,
					required: false
				}
			],
			priority: 80,
			enabled: true,
			cooldownMs: 300000 // 5 minutes
		})

		// High frequency error escalation
		this.registerEscalationRule({
			id: 'high_frequency_escalation',
			name: 'High Frequency Error Escalation',
			description: 'Escalate when errors occur frequently',
			triggers: [
				{
					id: 'error_frequency',
					type: EscalationTriggerType.ErrorFrequency,
					parameters: {},
					threshold: 5,
					timeWindowMs: 1800000 // 30 minutes
				}
			],
			conditions: [
				{
					id: 'error_count',
					type: 'error_count',
					operator: 'gte',
					value: 5
				}
			],
			actions: [
				{
					id: 'create_intervention',
					type: EscalationActionType.CreateIntervention,
					description: 'Create manual intervention request',
					parameters: {
						title: 'High Frequency Error Pattern Detected',
						severity: InterventionSeverity.High
					},
					order: 1,
					required: true
				},
				{
					id: 'pause_workflow',
					type: EscalationActionType.PauseWorkflow,
					description: 'Pause workflow to prevent further errors',
					parameters: {},
					order: 2,
					required: false
				}
			],
			priority: 70,
			enabled: true,
			cooldownMs: 1800000 // 30 minutes
		})
	}

	private async persistInterventionRequest(request: ManualInterventionRequest): Promise<void> {
		try {
			const requestPath = path.join(
				this.workspaceRoot,
				'.kiro',
				'interventions',
				`${request.id}.json`
			)

			await this.ensureDirectoryExists(path.dirname(requestPath))
			await fs.writeFile(requestPath, JSON.stringify(request, null, 2), 'utf-8')
		} catch (error) {
			console.error(`Failed to persist intervention request ${request.id}:`, error)
		}
	}

	private async ensureDirectoryExists(dirPath: string): Promise<void> {
		try {
			await fs.mkdir(dirPath, { recursive: true })
		} catch {
			// Directory might already exist
		}
	}

	private generateInterventionId(): string {
		return `int_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
	}

	private generateResolutionId(): string {
		return `res_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
	}

	private generateFeedbackId(): string {
		return `fb_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
	}

	private generateActionId(): string {
		return `act_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
	}

	private generateAttachmentId(): string {
		return `att_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
	}
}