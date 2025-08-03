import * as vscode from "vscode"
import { WorkflowTemplate } from "./WorkflowTemplateSystem"
import { EventManager } from "../lifecycle/EventManager"
import { CommonModes } from "../../shared/types"

// Create Mode constants for easier usage
const Mode = CommonModes

export interface WorkflowExecution {
	id: string
	templateId: string
	name: string
	status: ExecutionStatus
	currentPhase: string
	currentTask: string
	progress: ExecutionProgress
	metrics: ExecutionMetrics
	timeline: ExecutionTimeline
	parameters: Record<string, any>
	outputs: Record<string, any>
	errors: ExecutionError[]
	warnings: ExecutionWarning[]
	createdAt: Date
	startedAt?: Date
	completedAt?: Date
	updatedAt: Date
}

export interface ExecutionProgress {
	overallProgress: number // 0-100
	phaseProgress: Record<string, number>
	taskProgress: Record<string, number>
	completedPhases: number
	totalPhases: number
	completedTasks: number
	totalTasks: number
}

export interface ExecutionMetrics {
	totalDuration: number
	phaseDurations: Record<string, number>
	taskDurations: Record<string, number>
	efficiency: number // 0-100
	resourceUtilization: ResourceUtilization
	qualityMetrics: QualityMetrics
}

export interface ResourceUtilization {
	cpuUsage: number
	memoryUsage: number
	networkUsage: number
	storageUsage: number
	modeUtilization: Record<Mode, number>
}

export interface QualityMetrics {
	errorRate: number
	successRate: number
	retryRate: number
	averageTaskTime: number
	performanceScore: number
}

export interface ExecutionTimeline {
	phases: PhaseExecution[]
	milestones: TimelineMilestone[]
	events: ExecutionEvent[]
}

export interface PhaseExecution {
	phaseId: string
	name: string
	status: PhaseStatus
	startTime?: Date
	endTime?: Date
	duration?: number
	tasks: TaskExecution[]
	outputs: Record<string, any>
}

export interface TaskExecution {
	taskId: string
	name: string
	status: TaskStatus
	startTime?: Date
	endTime?: Date
	duration?: number
	attempts: number
	outputs: Record<string, any>
	errors: string[]
}

export interface TimelineMilestone {
	id: string
	name: string
	description: string
	targetTime: Date
	actualTime?: Date
	status: MilestoneStatus
}

export interface ExecutionEvent {
	id: string
	type: EventType
	timestamp: Date
	source: string
	data: Record<string, any>
	severity: EventSeverity
}

export interface ExecutionError {
	id: string
	type: ErrorType
	message: string
	source: string
	timestamp: Date
	context: Record<string, any>
	resolved: boolean
}

export interface ExecutionWarning {
	id: string
	type: WarningType
	message: string
	source: string
	timestamp: Date
	context: Record<string, any>
	acknowledged: boolean
}

export interface WorkflowControl {
	pause(): Promise<void>
	resume(): Promise<void>
	stop(): Promise<void>
	restart(): Promise<void>
	skipTask(taskId: string): Promise<void>
	retryTask(taskId: string): Promise<void>
	updateParameters(parameters: Record<string, any>): Promise<void>
}

export enum ExecutionStatus {
	Created = 'created',
	Running = 'running',
	Paused = 'paused',
	Completed = 'completed',
	Failed = 'failed',
	Cancelled = 'cancelled'
}

export enum PhaseStatus {
	Pending = 'pending',
	Running = 'running',
	Completed = 'completed',
	Failed = 'failed',
	Skipped = 'skipped'
}

export enum TaskStatus {
	Pending = 'pending',
	Running = 'running',
	Completed = 'completed',
	Failed = 'failed',
	Skipped = 'skipped',
	Retrying = 'retrying'
}

export enum MilestoneStatus {
	Pending = 'pending',
	Achieved = 'achieved',
	Missed = 'missed'
}

export enum EventType {
	PhaseStarted = 'phase_started',
	PhaseCompleted = 'phase_completed',
	TaskStarted = 'task_started',
	TaskCompleted = 'task_completed',
	Error = 'error',
	Warning = 'warning',
	MilestoneReached = 'milestone_reached',
	ParameterChanged = 'parameter_changed'
}

export enum EventSeverity {
	Info = 'info',
	Warning = 'warning',
	Error = 'error',
	Critical = 'critical'
}

export enum ErrorType {
	TaskFailure = 'task_failure',
	PhaseFailure = 'phase_failure',
	ValidationError = 'validation_error',
	TimeoutError = 'timeout_error',
	ResourceError = 'resource_error',
	SystemError = 'system_error'
}

export enum WarningType {
	PerformanceWarning = 'performance_warning',
	ResourceWarning = 'resource_warning',
	QualityWarning = 'quality_warning',
	TimelineWarning = 'timeline_warning'
}

export class WorkflowMonitoringControl {
	private static instance: WorkflowMonitoringControl
	private eventManager: EventManager
	private executions: Map<string, WorkflowExecution> = new Map()
	private controls: Map<string, WorkflowControl> = new Map()

	private constructor() {
		this.eventManager = EventManager.getInstance()
		this.setupEventListeners()
	}

	public static getInstance(): WorkflowMonitoringControl {
		if (!WorkflowMonitoringControl.instance) {
			WorkflowMonitoringControl.instance = new WorkflowMonitoringControl()
		}
		return WorkflowMonitoringControl.instance
	}

	/**
	 * Start monitoring a workflow execution
	 */
	public startMonitoring(
		template: WorkflowTemplate,
		parameters: Record<string, any>
	): WorkflowExecution {
		const execution: WorkflowExecution = {
			id: this.generateExecutionId(),
			templateId: template.id,
			name: template.name,
			status: ExecutionStatus.Created,
			currentPhase: template.phases[0]?.id || '',
			currentTask: '',
			progress: this.initializeProgress(template),
			metrics: this.initializeMetrics(),
			timeline: this.initializeTimeline(template),
			parameters,
			outputs: {},
			errors: [],
			warnings: [],
			createdAt: new Date(),
			updatedAt: new Date()
		}

		this.executions.set(execution.id, execution)
		this.createWorkflowControl(execution)

		this.eventManager.emitLifecycleEvent('workflow:monitoring_started', {
			executionId: execution.id,
			templateId: template.id,
			name: template.name
		}, 'workflow_monitoring')

		return execution
	}

	/**
	 * Update execution progress
	 */
	public updateProgress(
		executionId: string,
		phaseId: string,
		taskId: string,
		status: TaskStatus,
		outputs?: Record<string, any>
	): void {
		const execution = this.executions.get(executionId)
		if (!execution) return

		// Update current phase and task
		execution.currentPhase = phaseId
		execution.currentTask = taskId

		// Find and update phase execution
		let phaseExecution = execution.timeline.phases.find(p => p.phaseId === phaseId)
		if (!phaseExecution) {
			phaseExecution = {
				phaseId,
				name: phaseId,
				status: PhaseStatus.Running,
				startTime: new Date(),
				tasks: []
			}
			execution.timeline.phases.push(phaseExecution)
		}

		// Find and update task execution
		let taskExecution = phaseExecution.tasks.find(t => t.taskId === taskId)
		if (!taskExecution) {
			taskExecution = {
				taskId,
				name: taskId,
				status: TaskStatus.Running,
				startTime: new Date(),
				attempts: 1,
				outputs: {},
				errors: []
			}
			phaseExecution.tasks.push(taskExecution)
		}

		// Update task status
		taskExecution.status = status
		if (status === TaskStatus.Completed) {
			taskExecution.endTime = new Date()
			taskExecution.duration = taskExecution.endTime.getTime() - (taskExecution.startTime?.getTime() || 0)
			if (outputs) {
				taskExecution.outputs = outputs
				execution.outputs = { ...execution.outputs, ...outputs }
			}
		}

		// Update progress metrics
		this.updateProgressMetrics(execution)

		// Update execution status
		this.updateExecutionStatus(execution)

		execution.updatedAt = new Date()

		this.eventManager.emitLifecycleEvent('workflow:progress_updated', {
			executionId,
			phaseId,
			taskId,
			status,
			progress: execution.progress.overallProgress
		}, 'workflow_monitoring')
	}

	/**
	 * Add execution error
	 */
	public addError(
		executionId: string,
		error: Omit<ExecutionError, 'id' | 'timestamp' | 'resolved'>
	): void {
		const execution = this.executions.get(executionId)
		if (!execution) return

		const executionError: ExecutionError = {
			...error,
			id: this.generateErrorId(),
			timestamp: new Date(),
			resolved: false
		}

		execution.errors.push(executionError)
		execution.updatedAt = new Date()

		// Add to timeline
		execution.timeline.events.push({
			id: this.generateEventId(),
			type: EventType.Error,
			timestamp: new Date(),
			source: error.source,
			data: { error: executionError },
			severity: EventSeverity.Error
		})

		this.eventManager.emitLifecycleEvent('workflow:error_occurred', {
			executionId,
			errorId: executionError.id,
			type: error.type,
			message: error.message
		}, 'workflow_monitoring')
	}

	/**
	 * Get workflow control interface
	 */
	public getControl(executionId: string): WorkflowControl | undefined {
		return this.controls.get(executionId)
	}

	/**
	 * Get execution by ID
	 */
	public getExecution(executionId: string): WorkflowExecution | undefined {
		return this.executions.get(executionId)
	}

	/**
	 * Get all active executions
	 */
	public getActiveExecutions(): WorkflowExecution[] {
		return Array.from(this.executions.values()).filter(
			execution => execution.status === ExecutionStatus.Running || execution.status === ExecutionStatus.Paused
		)
	}

	/**
	 * Generate execution report
	 */
	public generateExecutionReport(executionId: string): string {
		const execution = this.executions.get(executionId)
		if (!execution) {
			return `Execution ${executionId} not found`
		}

		const duration = execution.completedAt 
			? execution.completedAt.getTime() - (execution.startedAt?.getTime() || execution.createdAt.getTime())
			: Date.now() - (execution.startedAt?.getTime() || execution.createdAt.getTime())

		let report = `# Workflow Execution Report\n\n`
		report += `## Overview\n`
		report += `- **Execution ID:** ${execution.id}\n`
		report += `- **Template:** ${execution.name}\n`
		report += `- **Status:** ${execution.status}\n`
		report += `- **Progress:** ${execution.progress.overallProgress}%\n`
		report += `- **Duration:** ${this.formatDuration(duration)}\n`
		report += `- **Current Phase:** ${execution.currentPhase}\n`
		report += `- **Current Task:** ${execution.currentTask}\n\n`

		report += `## Progress\n`
		report += `- **Completed Phases:** ${execution.progress.completedPhases}/${execution.progress.totalPhases}\n`
		report += `- **Completed Tasks:** ${execution.progress.completedTasks}/${execution.progress.totalTasks}\n`
		report += `- **Efficiency:** ${execution.metrics.efficiency}%\n\n`

		if (execution.timeline.phases.length > 0) {
			report += `## Phase Execution\n`
			execution.timeline.phases.forEach((phase, index) => {
				const statusIcon = this.getPhaseStatusIcon(phase.status)
				const phaseDuration = phase.duration ? this.formatDuration(phase.duration) : 'In progress'
				report += `${index + 1}. ${statusIcon} **${phase.name}** - ${phaseDuration}\n`
				report += `   - Tasks: ${phase.tasks.length}\n`
				report += `   - Status: ${phase.status}\n\n`
			})
		}

		if (execution.errors.length > 0) {
			report += `## Errors (${execution.errors.length})\n`
			execution.errors.slice(0, 5).forEach((error, index) => {
				report += `${index + 1}. **${error.type}** - ${error.message}\n`
				report += `   - Source: ${error.source}\n`
				report += `   - Time: ${error.timestamp.toISOString()}\n`
				report += `   - Resolved: ${error.resolved ? 'Yes' : 'No'}\n\n`
			})
		}

		if (execution.warnings.length > 0) {
			report += `## Warnings (${execution.warnings.length})\n`
			execution.warnings.slice(0, 3).forEach((warning, index) => {
				report += `${index + 1}. **${warning.type}** - ${warning.message}\n`
				report += `   - Source: ${warning.source}\n`
				report += `   - Time: ${warning.timestamp.toISOString()}\n\n`
			})
		}

		return report
	}

	private setupEventListeners(): void {
		// Listen for lifecycle events to update monitoring
		this.eventManager.on('workflow:phase_started', (data) => {
			this.handlePhaseStarted(data)
		})

		this.eventManager.on('workflow:task_completed', (data) => {
			this.handleTaskCompleted(data)
		})
	}

	private createWorkflowControl(execution: WorkflowExecution): void {
		const control: WorkflowControl = {
			pause: async () => {
				execution.status = ExecutionStatus.Paused
				execution.updatedAt = new Date()
				this.eventManager.emitLifecycleEvent('workflow:paused', {
					executionId: execution.id
				}, 'workflow_control')
			},

			resume: async () => {
				execution.status = ExecutionStatus.Running
				execution.updatedAt = new Date()
				this.eventManager.emitLifecycleEvent('workflow:resumed', {
					executionId: execution.id
				}, 'workflow_control')
			},

			stop: async () => {
				execution.status = ExecutionStatus.Cancelled
				execution.completedAt = new Date()
				execution.updatedAt = new Date()
				this.eventManager.emitLifecycleEvent('workflow:stopped', {
					executionId: execution.id
				}, 'workflow_control')
			},

			restart: async () => {
				execution.status = ExecutionStatus.Running
				execution.currentPhase = execution.timeline.phases[0]?.phaseId || ''
				execution.currentTask = ''
				execution.progress = this.initializeProgress({ phases: execution.timeline.phases } as any)
				execution.startedAt = new Date()
				execution.updatedAt = new Date()
				this.eventManager.emitLifecycleEvent('workflow:restarted', {
					executionId: execution.id
				}, 'workflow_control')
			},

			skipTask: async (taskId: string) => {
				const currentPhase = execution.timeline.phases.find(p => p.phaseId === execution.currentPhase)
				if (currentPhase) {
					const task = currentPhase.tasks.find(t => t.taskId === taskId)
					if (task) {
						task.status = TaskStatus.Skipped
						task.endTime = new Date()
						this.updateProgressMetrics(execution)
					}
				}
				this.eventManager.emitLifecycleEvent('workflow:task_skipped', {
					executionId: execution.id,
					taskId
				}, 'workflow_control')
			},

			retryTask: async (taskId: string) => {
				const currentPhase = execution.timeline.phases.find(p => p.phaseId === execution.currentPhase)
				if (currentPhase) {
					const task = currentPhase.tasks.find(t => t.taskId === taskId)
					if (task) {
						task.status = TaskStatus.Retrying
						task.attempts++
						task.startTime = new Date()
						task.errors = []
					}
				}
				this.eventManager.emitLifecycleEvent('workflow:task_retried', {
					executionId: execution.id,
					taskId
				}, 'workflow_control')
			},

			updateParameters: async (parameters: Record<string, any>) => {
				execution.parameters = { ...execution.parameters, ...parameters }
				execution.updatedAt = new Date()
				this.eventManager.emitLifecycleEvent('workflow:parameters_updated', {
					executionId: execution.id,
					parameters
				}, 'workflow_control')
			}
		}

		this.controls.set(execution.id, control)
	}

	private initializeProgress(template: WorkflowTemplate): ExecutionProgress {
		const totalTasks = template.phases.reduce((sum, phase) => sum + phase.tasks.length, 0)
		
		return {
			overallProgress: 0,
			phaseProgress: {},
			taskProgress: {},
			completedPhases: 0,
			totalPhases: template.phases.length,
			completedTasks: 0,
			totalTasks
		}
	}

	private initializeMetrics(): ExecutionMetrics {
		return {
			totalDuration: 0,
			phaseDurations: {},
			taskDurations: {},
			efficiency: 0,
			resourceUtilization: {
				cpuUsage: 0,
				memoryUsage: 0,
				networkUsage: 0,
				storageUsage: 0,
				modeUtilization: {} as Record<Mode, number>
			},
			qualityMetrics: {
				errorRate: 0,
				successRate: 0,
				retryRate: 0,
				averageTaskTime: 0,
				performanceScore: 0
			}
		}
	}

	private initializeTimeline(template: WorkflowTemplate): ExecutionTimeline {
		return {
			phases: [],
			milestones: [],
			events: []
		}
	}

	private updateProgressMetrics(execution: WorkflowExecution): void {
		const completedTasks = execution.timeline.phases.reduce((sum, phase) => 
			sum + phase.tasks.filter(task => task.status === TaskStatus.Completed).length, 0
		)
		
		const completedPhases = execution.timeline.phases.filter(phase => 
			phase.status === PhaseStatus.Completed
		).length

		execution.progress.completedTasks = completedTasks
		execution.progress.completedPhases = completedPhases
		execution.progress.overallProgress = Math.round((completedTasks / execution.progress.totalTasks) * 100)

		// Update phase progress
		execution.timeline.phases.forEach(phase => {
			const phaseCompletedTasks = phase.tasks.filter(task => task.status === TaskStatus.Completed).length
			const phaseProgress = phase.tasks.length > 0 ? (phaseCompletedTasks / phase.tasks.length) * 100 : 0
			execution.progress.phaseProgress[phase.phaseId] = Math.round(phaseProgress)
		})
	}

	private updateExecutionStatus(execution: WorkflowExecution): void {
		if (execution.progress.overallProgress === 100) {
			execution.status = ExecutionStatus.Completed
			execution.completedAt = new Date()
		} else if (execution.errors.some(error => !error.resolved)) {
			execution.status = ExecutionStatus.Failed
		} else if (execution.status === ExecutionStatus.Created) {
			execution.status = ExecutionStatus.Running
			execution.startedAt = new Date()
		}
	}

	private handlePhaseStarted(data: any): void {
		// Handle phase started event
		console.log('Phase started:', data)
	}

	private handleTaskCompleted(data: any): void {
		// Handle task completed event
		console.log('Task completed:', data)
	}

	private getPhaseStatusIcon(status: PhaseStatus): string {
		switch (status) {
			case PhaseStatus.Pending: return '⏳'
			case PhaseStatus.Running: return '🔄'
			case PhaseStatus.Completed: return '✅'
			case PhaseStatus.Failed: return '❌'
			case PhaseStatus.Skipped: return '⏭️'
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
		return `exec_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
	}

	private generateErrorId(): string {
		return `err_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
	}

	private generateEventId(): string {
		return `evt_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
	}
}