import * as vscode from "vscode"
import * as path from "path"
import * as fs from "fs/promises"
import { fileExistsAtPath } from "../../utils/fs"
import { EventManager } from "../lifecycle/EventManager"
import { CommonModes } from "../../shared/types"

// Create Mode constants for easier usage
const Mode = CommonModes

export interface ModeError {
	id: string
	type: ErrorType
	category: ErrorCategory
	severity: ErrorSeverity
	mode: Mode
	source: string
	message: string
	stack?: string
	context: ErrorContext
	metadata: ErrorMetadata
	resolution: ErrorResolution | null
	occurrences: ErrorOccurrence[]
	pattern: ErrorPattern | null
	createdAt: Date
	updatedAt: Date
}

export interface ErrorContext {
	operation: string
	phase: string
	task?: string
	parameters: Record<string, any>
	environment: EnvironmentInfo
	userAction?: string
	systemState: Record<string, any>
}

export interface EnvironmentInfo {
	platform: string
	version: string
	memory: number
	cpu: string
	workspace: string
	extensions: string[]
}

export interface ErrorMetadata {
	frequency: number
	firstSeen: Date
	lastSeen: Date
	affectedUsers: string[]
	relatedErrors: string[]
	tags: string[]
	priority: ErrorPriority
}

export interface ErrorResolution {
	id: string
	type: ResolutionType
	description: string
	steps: ResolutionStep[]
	effectiveness: number // 0-100
	timeToResolve: number
	resolvedBy: string
	resolvedAt: Date
	verified: boolean
}

export interface ResolutionStep {
	id: string
	description: string
	action: string
	parameters: Record<string, any>
	automated: boolean
	order: number
}

export interface ErrorOccurrence {
	id: string
	timestamp: Date
	context: ErrorContext
	resolved: boolean
	resolutionId?: string
	duration?: number
}

export interface ErrorPattern {
	id: string
	name: string
	description: string
	signature: PatternSignature
	frequency: number
	confidence: number // 0-100
	examples: string[]
	commonCauses: string[]
	suggestedFixes: string[]
}

export interface PatternSignature {
	errorTypes: ErrorType[]
	messagePatterns: string[]
	contextPatterns: Record<string, any>
	environmentFactors: string[]
}

export interface ErrorAnalytics {
	totalErrors: number
	errorsByType: Record<ErrorType, number>
	errorsByCategory: Record<ErrorCategory, number>
	errorsBySeverity: Record<ErrorSeverity, number>
	errorsByMode: Record<Mode, number>
	topErrors: ModeError[]
	trends: ErrorTrend[]
	patterns: ErrorPattern[]
	resolutionStats: ResolutionStats
}

export interface ErrorTrend {
	period: string
	errorCount: number
	change: number
	trend: 'increasing' | 'decreasing' | 'stable'
}

export interface ResolutionStats {
	totalResolved: number
	averageResolutionTime: number
	resolutionRate: number
	automatedResolutions: number
	manualResolutions: number
}

export enum ErrorType {
	System = 'system',
	Runtime = 'runtime',
	Validation = 'validation',
	Network = 'network',
	FileSystem = 'filesystem',
	Permission = 'permission',
	Timeout = 'timeout',
	Memory = 'memory',
	Configuration = 'configuration',
	Integration = 'integration',
	User = 'user',
	Unknown = 'unknown'
}

export enum ErrorCategory {
	Critical = 'critical',
	Functional = 'functional',
	Performance = 'performance',
	Security = 'security',
	Usability = 'usability',
	Compatibility = 'compatibility',
	Data = 'data',
	Infrastructure = 'infrastructure'
}

export enum ErrorSeverity {
	Low = 'low',
	Medium = 'medium',
	High = 'high',
	Critical = 'critical'
}

export enum ErrorPriority {
	P1 = 'p1', // Critical - immediate fix required
	P2 = 'p2', // High - fix in current sprint
	P3 = 'p3', // Medium - fix in next sprint
	P4 = 'p4'  // Low - fix when convenient
}

export enum ResolutionType {
	Fix = 'fix',
	Workaround = 'workaround',
	Configuration = 'configuration',
	Retry = 'retry',
	Escalation = 'escalation',
	Ignore = 'ignore'
}

export class ErrorClassificationTracking {
	private static instance: ErrorClassificationTracking
	private workspaceRoot: string
	private eventManager: EventManager
	private errors: Map<string, ModeError> = new Map()
	private patterns: Map<string, ErrorPattern> = new Map()

	private constructor(workspaceRoot: string) {
		this.workspaceRoot = workspaceRoot
		this.eventManager = EventManager.getInstance()
		this.setupEventListeners()
	}

	public static getInstance(workspaceRoot: string): ErrorClassificationTracking {
		if (!ErrorClassificationTracking.instance) {
			ErrorClassificationTracking.instance = new ErrorClassificationTracking(workspaceRoot)
		}
		return ErrorClassificationTracking.instance
	}

	/**
	 * Track a new error occurrence
	 */
	public async trackError(
		error: Error,
		mode: Mode,
		source: string,
		context: Partial<ErrorContext> = {}
	): Promise<ModeError> {
		const errorSignature = this.generateErrorSignature(error, mode, source)
		let modeError = this.findExistingError(errorSignature)

		if (modeError) {
			// Update existing error
			modeError = await this.updateExistingError(modeError, error, context)
		} else {
			// Create new error
			modeError = await this.createNewError(error, mode, source, context)
		}

		// Check for patterns
		await this.analyzeErrorPatterns(modeError)

		// Emit event
		this.eventManager.emitLifecycleEvent('error:tracked', {
			errorId: modeError.id,
			type: modeError.type,
			severity: modeError.severity,
			mode: modeError.mode,
			isNew: modeError.occurrences.length === 1
		}, 'error_tracking')

		return modeError
	}

	/**
	 * Classify error type and severity
	 */
	public classifyError(error: Error, context: Partial<ErrorContext> = {}): {
		type: ErrorType
		category: ErrorCategory
		severity: ErrorSeverity
		priority: ErrorPriority
	} {
		const message = error.message.toLowerCase()
		const stack = error.stack?.toLowerCase() || ''

		// Classify type
		let type = ErrorType.Unknown
		if (message.includes('network') || message.includes('fetch') || message.includes('connection')) {
			type = ErrorType.Network
		} else if (message.includes('timeout')) {
			type = ErrorType.Timeout
		} else if (message.includes('permission') || message.includes('access denied')) {
			type = ErrorType.Permission
		} else if (message.includes('file') || message.includes('directory')) {
			type = ErrorType.FileSystem
		} else if (message.includes('memory') || message.includes('heap')) {
			type = ErrorType.Memory
		} else if (message.includes('config') || message.includes('setting')) {
			type = ErrorType.Configuration
		} else if (message.includes('validation') || message.includes('invalid')) {
			type = ErrorType.Validation
		} else if (stack.includes('runtime')) {
			type = ErrorType.Runtime
		} else {
			type = ErrorType.System
		}

		// Classify category
		let category = ErrorCategory.Functional
		if (type === ErrorType.Security || type === ErrorType.Permission) {
			category = ErrorCategory.Security
		} else if (type === ErrorType.Memory || type === ErrorType.Timeout) {
			category = ErrorCategory.Performance
		} else if (type === ErrorType.Configuration || type === ErrorType.Integration) {
			category = ErrorCategory.Infrastructure
		} else if (type === ErrorType.Validation || type === ErrorType.User) {
			category = ErrorCategory.Data
		}

		// Classify severity
		let severity = ErrorSeverity.Medium
		if (message.includes('critical') || message.includes('fatal') || type === ErrorType.Memory) {
			severity = ErrorSeverity.Critical
		} else if (message.includes('error') || type === ErrorType.System) {
			severity = ErrorSeverity.High
		} else if (message.includes('warning') || type === ErrorType.Validation) {
			severity = ErrorSeverity.Medium
		} else {
			severity = ErrorSeverity.Low
		}

		// Determine priority
		let priority = ErrorPriority.P3
		if (severity === ErrorSeverity.Critical) {
			priority = ErrorPriority.P1
		} else if (severity === ErrorSeverity.High) {
			priority = ErrorPriority.P2
		} else if (severity === ErrorSeverity.Medium) {
			priority = ErrorPriority.P3
		} else {
			priority = ErrorPriority.P4
		}

		return { type, category, severity, priority }
	}

	/**
	 * Get error analytics
	 */
	public getErrorAnalytics(timeRange?: { start: Date; end: Date }): ErrorAnalytics {
		const errors = Array.from(this.errors.values())
		const filteredErrors = timeRange 
			? errors.filter(e => e.createdAt >= timeRange.start && e.createdAt <= timeRange.end)
			: errors

		const totalErrors = filteredErrors.length
		const errorsByType = this.groupBy(filteredErrors, 'type')
		const errorsByCategory = this.groupBy(filteredErrors, 'category')
		const errorsBySeverity = this.groupBy(filteredErrors, 'severity')
		const errorsByMode = this.groupBy(filteredErrors, 'mode')

		const topErrors = filteredErrors
			.sort((a, b) => b.metadata.frequency - a.metadata.frequency)
			.slice(0, 10)

		const resolvedErrors = filteredErrors.filter(e => e.resolution !== null)
		const resolutionStats: ResolutionStats = {
			totalResolved: resolvedErrors.length,
			averageResolutionTime: this.calculateAverageResolutionTime(resolvedErrors),
			resolutionRate: totalErrors > 0 ? (resolvedErrors.length / totalErrors) * 100 : 0,
			automatedResolutions: resolvedErrors.filter(e => 
				e.resolution?.steps.every(s => s.automated)
			).length,
			manualResolutions: resolvedErrors.filter(e => 
				e.resolution?.steps.some(s => !s.automated)
			).length
		}

		return {
			totalErrors,
			errorsByType,
			errorsByCategory,
			errorsBySeverity,
			errorsByMode,
			topErrors,
			trends: this.calculateErrorTrends(filteredErrors),
			patterns: Array.from(this.patterns.values()),
			resolutionStats
		}
	}

	/**
	 * Search errors by criteria
	 */
	public searchErrors(criteria: {
		type?: ErrorType
		category?: ErrorCategory
		severity?: ErrorSeverity
		mode?: Mode
		message?: string
		timeRange?: { start: Date; end: Date }
	}): ModeError[] {
		return Array.from(this.errors.values()).filter(error => {
			if (criteria.type && error.type !== criteria.type) return false
			if (criteria.category && error.category !== criteria.category) return false
			if (criteria.severity && error.severity !== criteria.severity) return false
			if (criteria.mode && error.mode !== criteria.mode) return false
			if (criteria.message && !error.message.toLowerCase().includes(criteria.message.toLowerCase())) return false
			if (criteria.timeRange) {
				if (error.createdAt < criteria.timeRange.start || error.createdAt > criteria.timeRange.end) return false
			}
			return true
		})
	}

	/**
	 * Get error by ID
	 */
	public getError(errorId: string): ModeError | undefined {
		return this.errors.get(errorId)
	}

	/**
	 * Mark error as resolved
	 */
	public async resolveError(
		errorId: string,
		resolution: Omit<ErrorResolution, 'id' | 'resolvedAt'>
	): Promise<void> {
		const error = this.errors.get(errorId)
		if (!error) return

		const errorResolution: ErrorResolution = {
			...resolution,
			id: this.generateResolutionId(),
			resolvedAt: new Date()
		}

		error.resolution = errorResolution
		error.updatedAt = new Date()

		await this.persistError(error)

		this.eventManager.emitLifecycleEvent('error:resolved', {
			errorId,
			resolutionType: resolution.type,
			effectiveness: resolution.effectiveness
		}, 'error_tracking')
	}

	private generateErrorSignature(error: Error, mode: Mode, source: string): string {
		// Create a signature based on error type, message pattern, and source
		const messageHash = this.hashString(error.message)
		const stackHash = error.stack ? this.hashString(error.stack.split('\n')[0]) : ''
		return `${mode}_${source}_${messageHash}_${stackHash}`
	}

	private findExistingError(signature: string): ModeError | undefined {
		return Array.from(this.errors.values()).find(error => 
			this.generateErrorSignature(
				{ message: error.message, stack: error.stack } as Error,
				error.mode,
				error.source
			) === signature
		)
	}

	private async createNewError(
		error: Error,
		mode: Mode,
		source: string,
		context: Partial<ErrorContext>
	): Promise<ModeError> {
		const classification = this.classifyError(error, context)
		
		const modeError: ModeError = {
			id: this.generateErrorId(),
			...classification,
			mode,
			source,
			message: error.message,
			stack: error.stack,
			context: {
				operation: context.operation || 'unknown',
				phase: context.phase || 'unknown',
				task: context.task,
				parameters: context.parameters || {},
				environment: context.environment || await this.getEnvironmentInfo(),
				userAction: context.userAction,
				systemState: context.systemState || {}
			},
			metadata: {
				frequency: 1,
				firstSeen: new Date(),
				lastSeen: new Date(),
				affectedUsers: [],
				relatedErrors: [],
				tags: [],
				priority: classification.priority
			},
			resolution: null,
			occurrences: [{
				id: this.generateOccurrenceId(),
				timestamp: new Date(),
				context: context as ErrorContext,
				resolved: false
			}],
			pattern: null,
			createdAt: new Date(),
			updatedAt: new Date()
		}

		this.errors.set(modeError.id, modeError)
		await this.persistError(modeError)

		return modeError
	}

	private async updateExistingError(
		modeError: ModeError,
		error: Error,
		context: Partial<ErrorContext>
	): Promise<ModeError> {
		modeError.metadata.frequency++
		modeError.metadata.lastSeen = new Date()
		modeError.updatedAt = new Date()

		modeError.occurrences.push({
			id: this.generateOccurrenceId(),
			timestamp: new Date(),
			context: context as ErrorContext,
			resolved: false
		})

		await this.persistError(modeError)
		return modeError
	}

	private async analyzeErrorPatterns(error: ModeError): Promise<void> {
		// Simple pattern detection - in practice, this would be more sophisticated
		if (error.metadata.frequency >= 3) {
			const patternId = `pattern_${error.type}_${error.mode}`
			let pattern = this.patterns.get(patternId)

			if (!pattern) {
				pattern = {
					id: patternId,
					name: `${error.type} in ${error.mode}`,
					description: `Recurring ${error.type} errors in ${error.mode} mode`,
					signature: {
						errorTypes: [error.type],
						messagePatterns: [error.message],
						contextPatterns: {},
						environmentFactors: []
					},
					frequency: 1,
					confidence: 70,
					examples: [error.id],
					commonCauses: [],
					suggestedFixes: []
				}
				this.patterns.set(patternId, pattern)
			} else {
				pattern.frequency++
				pattern.confidence = Math.min(95, pattern.confidence + 5)
				if (!pattern.examples.includes(error.id)) {
					pattern.examples.push(error.id)
				}
			}

			error.pattern = pattern
		}
	}

	private setupEventListeners(): void {
		// Listen for unhandled errors
		process.on('uncaughtException', (error) => {
			this.trackError(error, Mode.Debug, 'process', {
				operation: 'uncaught_exception',
				phase: 'runtime'
			})
		})

		process.on('unhandledRejection', (reason) => {
			const error = reason instanceof Error ? reason : new Error(String(reason))
			this.trackError(error, Mode.Debug, 'process', {
				operation: 'unhandled_rejection',
				phase: 'runtime'
			})
		})
	}

	private async getEnvironmentInfo(): Promise<EnvironmentInfo> {
		return {
			platform: process.platform,
			version: process.version,
			memory: process.memoryUsage().heapUsed,
			cpu: process.arch,
			workspace: this.workspaceRoot,
			extensions: [] // Would get from VS Code API
		}
	}

	private groupBy<T>(array: T[], key: keyof T): Record<string, number> {
		return array.reduce((acc, item) => {
			const value = String(item[key])
			acc[value] = (acc[value] || 0) + 1
			return acc
		}, {} as Record<string, number>)
	}

	private calculateAverageResolutionTime(resolvedErrors: ModeError[]): number {
		if (resolvedErrors.length === 0) return 0
		
		const totalTime = resolvedErrors.reduce((sum, error) => {
			if (error.resolution) {
				return sum + error.resolution.timeToResolve
			}
			return sum
		}, 0)

		return totalTime / resolvedErrors.length
	}

	private calculateErrorTrends(errors: ModeError[]): ErrorTrend[] {
		// Simple trend calculation - group by day and calculate changes
		const trends: ErrorTrend[] = []
		const now = new Date()
		
		for (let i = 6; i >= 0; i--) {
			const date = new Date(now)
			date.setDate(date.getDate() - i)
			date.setHours(0, 0, 0, 0)
			
			const nextDate = new Date(date)
			nextDate.setDate(nextDate.getDate() + 1)
			
			const dayErrors = errors.filter(e => 
				e.createdAt >= date && e.createdAt < nextDate
			).length

			const prevDate = new Date(date)
			prevDate.setDate(prevDate.getDate() - 1)
			const prevNextDate = new Date(prevDate)
			prevNextDate.setDate(prevNextDate.getDate() + 1)
			
			const prevDayErrors = errors.filter(e => 
				e.createdAt >= prevDate && e.createdAt < prevNextDate
			).length

			const change = dayErrors - prevDayErrors
			let trend: 'increasing' | 'decreasing' | 'stable' = 'stable'
			if (change > 0) trend = 'increasing'
			else if (change < 0) trend = 'decreasing'

			trends.push({
				period: date.toISOString().split('T')[0],
				errorCount: dayErrors,
				change,
				trend
			})
		}

		return trends
	}

	private hashString(str: string): string {
		let hash = 0
		for (let i = 0; i < str.length; i++) {
			const char = str.charCodeAt(i)
			hash = ((hash << 5) - hash) + char
			hash = hash & hash // Convert to 32-bit integer
		}
		return hash.toString(36)
	}

	private async persistError(error: ModeError): Promise<void> {
		try {
			const errorPath = path.join(
				this.workspaceRoot,
				'.kiro',
				'errors',
				`${error.id}.json`
			)

			await this.ensureDirectoryExists(path.dirname(errorPath))
			await fs.writeFile(errorPath, JSON.stringify(error, null, 2), 'utf-8')
		} catch (err) {
			console.error(`Failed to persist error ${error.id}:`, err)
		}
	}

	private async ensureDirectoryExists(dirPath: string): Promise<void> {
		try {
			await fs.mkdir(dirPath, { recursive: true })
		} catch (error) {
			// Directory might already exist
		}
	}

	private generateErrorId(): string {
		return `err_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
	}

	private generateOccurrenceId(): string {
		return `occ_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
	}

	private generateResolutionId(): string {
		return `res_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
	}
}