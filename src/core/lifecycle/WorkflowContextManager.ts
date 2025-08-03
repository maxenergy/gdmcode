import * as vscode from "vscode"
import * as path from "path"
import * as fs from "fs/promises"
import { fileExistsAtPath } from "../../utils/fs"

export interface WorkflowContext {
	id: string
	name: string
	description: string
	rootTaskId: string
	currentMode: string
	modes: WorkflowModeContext[]
	globalContext: Record<string, any>
	sharedData: Record<string, any>
	status: WorkflowStatus
	metadata: WorkflowMetadata
	createdAt: Date
	updatedAt: Date
}

export interface WorkflowModeContext {
	modeSlug: string
	taskId: string
	status: 'pending' | 'active' | 'completed' | 'failed' | 'skipped'
	inputs: Record<string, any>
	outputs: Record<string, any>
	context: Record<string, any>
	dependencies: string[]
	startTime?: Date
	endTime?: Date
}

export interface WorkflowMetadata {
	projectName?: string
	requirementsSessionId?: string
	epicIds: string[]
	totalTasks: number
	completedTasks: number
	estimatedDuration?: number
	actualDuration?: number
	priority: 'high' | 'medium' | 'low'
	tags: string[]
}

export enum WorkflowStatus {
	Created = 'created',
	Planning = 'planning',
	InProgress = 'in_progress',
	Paused = 'paused',
	Completed = 'completed',
	Failed = 'failed',
	Cancelled = 'cancelled'
}

export interface ContextSchema {
	version: string
	fields: Record<string, ContextFieldSchema>
	validationRules: ValidationRule[]
}

export interface ContextFieldSchema {
	type: 'string' | 'number' | 'boolean' | 'object' | 'array'
	required: boolean
	description: string
	defaultValue?: any
	validation?: {
		pattern?: string
		min?: number
		max?: number
		enum?: any[]
	}
}

export interface ValidationRule {
	field: string
	rule: string
	message: string
}

export interface ContextMigration {
	fromVersion: string
	toVersion: string
	migrate: (context: WorkflowContext) => WorkflowContext
}

export class WorkflowContextManager {
	private static instance: WorkflowContextManager
	private contexts: Map<string, WorkflowContext> = new Map()
	private schemas: Map<string, ContextSchema> = new Map()
	private migrations: ContextMigration[] = []
	private workspaceRoot: string
	private context: vscode.ExtensionContext

	private constructor(context: vscode.ExtensionContext, workspaceRoot: string) {
		this.context = context
		this.workspaceRoot = workspaceRoot
		this.initializeDefaultSchemas()
	}

	public static getInstance(context: vscode.ExtensionContext, workspaceRoot: string): WorkflowContextManager {
		if (!WorkflowContextManager.instance) {
			WorkflowContextManager.instance = new WorkflowContextManager(context, workspaceRoot)
		}
		return WorkflowContextManager.instance
	}

	/**
	 * Create a new workflow context
	 */
	public async createWorkflowContext(
		name: string,
		description: string,
		rootTaskId: string,
		initialMode: string,
		metadata: Partial<WorkflowMetadata> = {}
	): Promise<WorkflowContext> {
		const workflowContext: WorkflowContext = {
			id: this.generateContextId(),
			name,
			description,
			rootTaskId,
			currentMode: initialMode,
			modes: [],
			globalContext: {},
			sharedData: {},
			status: WorkflowStatus.Created,
			metadata: {
				epicIds: [],
				totalTasks: 0,
				completedTasks: 0,
				priority: 'medium',
				tags: [],
				...metadata
			},
			createdAt: new Date(),
			updatedAt: new Date()
		}

		this.contexts.set(workflowContext.id, workflowContext)
		await this.persistContext(workflowContext)

		return workflowContext
	}

	/**
	 * Get workflow context by ID
	 */
	public async getWorkflowContext(contextId: string): Promise<WorkflowContext | undefined> {
		if (this.contexts.has(contextId)) {
			return this.contexts.get(contextId)
		}

		// Try to load from disk
		const context = await this.loadContext(contextId)
		if (context) {
			this.contexts.set(contextId, context)
		}
		return context
	}

	/**
	 * Update workflow context
	 */
	public async updateWorkflowContext(
		contextId: string,
		updates: Partial<WorkflowContext>
	): Promise<WorkflowContext> {
		const context = await this.getWorkflowContext(contextId)
		if (!context) {
			throw new Error(`Workflow context ${contextId} not found`)
		}

		// Apply updates
		Object.assign(context, updates, { updatedAt: new Date() })

		// Validate updated context
		await this.validateContext(context)

		// Persist changes
		await this.persistContext(context)

		return context
	}

	/**
	 * Add mode to workflow
	 */
	public async addModeToWorkflow(
		contextId: string,
		modeSlug: string,
		taskId: string,
		inputs: Record<string, any> = {},
		dependencies: string[] = []
	): Promise<WorkflowModeContext> {
		const context = await this.getWorkflowContext(contextId)
		if (!context) {
			throw new Error(`Workflow context ${contextId} not found`)
		}

		const modeContext: WorkflowModeContext = {
			modeSlug,
			taskId,
			status: 'pending',
			inputs,
			outputs: {},
			context: {},
			dependencies,
			startTime: undefined,
			endTime: undefined
		}

		context.modes.push(modeContext)
		context.metadata.totalTasks++
		context.updatedAt = new Date()

		await this.persistContext(context)
		return modeContext
	}

	/**
	 * Update mode status in workflow
	 */
	public async updateModeStatus(
		contextId: string,
		taskId: string,
		status: WorkflowModeContext['status'],
		outputs: Record<string, any> = {}
	): Promise<void> {
		const context = await this.getWorkflowContext(contextId)
		if (!context) {
			throw new Error(`Workflow context ${contextId} not found`)
		}

		const modeContext = context.modes.find(m => m.taskId === taskId)
		if (!modeContext) {
			throw new Error(`Mode with task ID ${taskId} not found in workflow ${contextId}`)
		}

		const previousStatus = modeContext.status
		modeContext.status = status
		modeContext.outputs = { ...modeContext.outputs, ...outputs }

		// Update timestamps
		if (status === 'active' && !modeContext.startTime) {
			modeContext.startTime = new Date()
		}
		if ((status === 'completed' || status === 'failed') && !modeContext.endTime) {
			modeContext.endTime = new Date()
		}

		// Update workflow metadata
		if (previousStatus !== 'completed' && status === 'completed') {
			context.metadata.completedTasks++
		}

		// Update workflow status based on mode statuses
		await this.updateWorkflowStatus(context)

		context.updatedAt = new Date()
		await this.persistContext(context)
	}

	/**
	 * Set shared data in workflow context
	 */
	public async setSharedData(
		contextId: string,
		key: string,
		value: any
	): Promise<void> {
		const context = await this.getWorkflowContext(contextId)
		if (!context) {
			throw new Error(`Workflow context ${contextId} not found`)
		}

		context.sharedData[key] = value
		context.updatedAt = new Date()
		await this.persistContext(context)
	}

	/**
	 * Get shared data from workflow context
	 */
	public async getSharedData(
		contextId: string,
		key: string
	): Promise<any> {
		const context = await this.getWorkflowContext(contextId)
		if (!context) {
			throw new Error(`Workflow context ${contextId} not found`)
		}

		return context.sharedData[key]
	}

	/**
	 * Set global context data
	 */
	public async setGlobalContext(
		contextId: string,
		key: string,
		value: any
	): Promise<void> {
		const context = await this.getWorkflowContext(contextId)
		if (!context) {
			throw new Error(`Workflow context ${contextId} not found`)
		}

		context.globalContext[key] = value
		context.updatedAt = new Date()
		await this.persistContext(context)
	}

	/**
	 * Get global context data
	 */
	public async getGlobalContext(
		contextId: string,
		key: string
	): Promise<any> {
		const context = await this.getWorkflowContext(contextId)
		if (!context) {
			throw new Error(`Workflow context ${contextId} not found`)
		}

		return context.globalContext[key]
	}

	/**
	 * Transfer context between modes
	 */
	public async transferContext(
		contextId: string,
		fromTaskId: string,
		toTaskId: string,
		keys: string[]
	): Promise<void> {
		const context = await this.getWorkflowContext(contextId)
		if (!context) {
			throw new Error(`Workflow context ${contextId} not found`)
		}

		const fromMode = context.modes.find(m => m.taskId === fromTaskId)
		const toMode = context.modes.find(m => m.taskId === toTaskId)

		if (!fromMode || !toMode) {
			throw new Error(`Source or target mode not found in workflow ${contextId}`)
		}

		// Transfer specified keys from outputs to inputs
		keys.forEach(key => {
			if (fromMode.outputs[key] !== undefined) {
				toMode.inputs[key] = fromMode.outputs[key]
			}
		})

		context.updatedAt = new Date()
		await this.persistContext(context)
	}

	/**
	 * Get workflow progress
	 */
	public getWorkflowProgress(contextId: string): {
		totalModes: number
		completedModes: number
		activeModes: number
		failedModes: number
		progressPercentage: number
		estimatedTimeRemaining?: number
	} {
		const context = this.contexts.get(contextId)
		if (!context) {
			throw new Error(`Workflow context ${contextId} not found`)
		}

		const totalModes = context.modes.length
		const completedModes = context.modes.filter(m => m.status === 'completed').length
		const activeModes = context.modes.filter(m => m.status === 'active').length
		const failedModes = context.modes.filter(m => m.status === 'failed').length

		const progressPercentage = totalModes > 0 ? (completedModes / totalModes) * 100 : 0

		// Calculate estimated time remaining
		let estimatedTimeRemaining: number | undefined
		const completedModesWithTime = context.modes.filter(m => 
			m.status === 'completed' && m.startTime && m.endTime
		)

		if (completedModesWithTime.length > 0) {
			const averageExecutionTime = completedModesWithTime.reduce((sum, mode) => {
				const duration = mode.endTime!.getTime() - mode.startTime!.getTime()
				return sum + duration
			}, 0) / completedModesWithTime.length

			const remainingModes = totalModes - completedModes - failedModes
			estimatedTimeRemaining = remainingModes * averageExecutionTime
		}

		return {
			totalModes,
			completedModes,
			activeModes,
			failedModes,
			progressPercentage,
			estimatedTimeRemaining
		}
	}

	/**
	 * Generate context summary
	 */
	public generateContextSummary(contextId: string): string {
		const context = this.contexts.get(contextId)
		if (!context) {
			return `Workflow context ${contextId} not found`
		}

		const progress = this.getWorkflowProgress(contextId)
		const duration = context.metadata.actualDuration || 
			(Date.now() - context.createdAt.getTime())

		let summary = `**Workflow Context: ${context.name}**\n\n`
		summary += `- **Description:** ${context.description}\n`
		summary += `- **Status:** ${context.status}\n`
		summary += `- **Current Mode:** ${context.currentMode}\n`
		summary += `- **Progress:** ${progress.completedModes}/${progress.totalModes} modes (${progress.progressPercentage.toFixed(1)}%)\n`
		summary += `- **Duration:** ${this.formatDuration(duration)}\n`
		summary += `- **Priority:** ${context.metadata.priority}\n\n`

		if (context.metadata.tags.length > 0) {
			summary += `**Tags:** ${context.metadata.tags.join(', ')}\n\n`
		}

		summary += `**Mode Status:**\n`
		context.modes.forEach((mode, index) => {
			const statusIcon = this.getStatusIcon(mode.status)
			const duration = mode.startTime && mode.endTime 
				? this.formatDuration(mode.endTime.getTime() - mode.startTime.getTime())
				: 'N/A'
			summary += `${index + 1}. ${statusIcon} **${mode.modeSlug}** (${mode.taskId}) - ${duration}\n`
		})

		if (Object.keys(context.sharedData).length > 0) {
			summary += `\n**Shared Data Keys:** ${Object.keys(context.sharedData).join(', ')}\n`
		}

		if (progress.estimatedTimeRemaining) {
			summary += `\n**Estimated Time Remaining:** ${this.formatDuration(progress.estimatedTimeRemaining)}\n`
		}

		return summary
	}

	private async updateWorkflowStatus(context: WorkflowContext): Promise<void> {
		const modeStatuses = context.modes.map(m => m.status)
		
		if (modeStatuses.every(s => s === 'completed')) {
			context.status = WorkflowStatus.Completed
			context.metadata.actualDuration = Date.now() - context.createdAt.getTime()
		} else if (modeStatuses.some(s => s === 'failed')) {
			context.status = WorkflowStatus.Failed
		} else if (modeStatuses.some(s => s === 'active')) {
			context.status = WorkflowStatus.InProgress
		}
	}

	private async validateContext(context: WorkflowContext): Promise<void> {
		// Basic validation - can be extended with schema validation
		if (!context.id || !context.name || !context.rootTaskId) {
			throw new Error('Invalid workflow context: missing required fields')
		}

		// Validate mode dependencies
		for (const mode of context.modes) {
			for (const depTaskId of mode.dependencies) {
				const depMode = context.modes.find(m => m.taskId === depTaskId)
				if (!depMode) {
					throw new Error(`Invalid dependency: ${depTaskId} not found in workflow`)
				}
			}
		}
	}

	private async persistContext(context: WorkflowContext): Promise<void> {
		try {
			const contextPath = path.join(
				this.workspaceRoot,
				'.kiro',
				'workflows',
				`${context.id}.json`
			)

			await this.ensureDirectoryExists(path.dirname(contextPath))
			await fs.writeFile(contextPath, JSON.stringify(context, null, 2), 'utf-8')
		} catch (error) {
			console.error(`Failed to persist workflow context ${context.id}:`, error)
		}
	}

	private async loadContext(contextId: string): Promise<WorkflowContext | undefined> {
		try {
			const contextPath = path.join(
				this.workspaceRoot,
				'.kiro',
				'workflows',
				`${contextId}.json`
			)

			if (!(await fileExistsAtPath(contextPath))) {
				return undefined
			}

			const content = await fs.readFile(contextPath, 'utf-8')
			const context = JSON.parse(content) as WorkflowContext

			// Convert date strings back to Date objects
			context.createdAt = new Date(context.createdAt)
			context.updatedAt = new Date(context.updatedAt)
			context.modes.forEach(mode => {
				if (mode.startTime) mode.startTime = new Date(mode.startTime)
				if (mode.endTime) mode.endTime = new Date(mode.endTime)
			})

			return context
		} catch (error) {
			console.error(`Failed to load workflow context ${contextId}:`, error)
			return undefined
		}
	}

	private initializeDefaultSchemas(): void {
		// Initialize default context schemas
		const defaultSchema: ContextSchema = {
			version: '1.0.0',
			fields: {
				projectName: {
					type: 'string',
					required: false,
					description: 'Name of the project'
				},
				requirements: {
					type: 'array',
					required: false,
					description: 'List of project requirements'
				},
				specifications: {
					type: 'object',
					required: false,
					description: 'Project specifications'
				}
			},
			validationRules: []
		}

		this.schemas.set('default', defaultSchema)
	}

	private async ensureDirectoryExists(dirPath: string): Promise<void> {
		try {
			await fs.mkdir(dirPath, { recursive: true })
		} catch (error) {
			// Directory might already exist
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

	private getStatusIcon(status: WorkflowModeContext['status']): string {
		switch (status) {
			case 'pending': return '⏳'
			case 'active': return '🔄'
			case 'completed': return '✅'
			case 'failed': return '❌'
			case 'skipped': return '⏭️'
			default: return '❓'
		}
	}

	private generateContextId(): string {
		return `wf_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
	}
}