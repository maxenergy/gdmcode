import * as vscode from "vscode"
import { Task } from "../task/Task"
import { ModeStateManager, ModeState } from "./ModeStateManager"
import { TaskLifecycleTracker } from "./TaskLifecycleTracker"
import { EventManager } from "./EventManager"

export interface LifecycleConfig {
	enableStateManagement: boolean
	enableTaskTracking: boolean
	enableEventManagement: boolean
	checkpointInterval: number
	maxRetryAttempts: number
	timeoutSettings: Record<string, number>
}

export interface LifecycleMetrics {
	totalTasks: number
	activeTasks: number
	completedTasks: number
	failedTasks: number
	averageExecutionTime: number
	stateDistribution: Record<ModeState, number>
}

export class LifecycleController {
	private static instance: LifecycleController
	private modeStateManager: ModeStateManager
	private taskLifecycleTracker: TaskLifecycleTracker
	private eventManager: EventManager
	private config: LifecycleConfig
	private context: vscode.ExtensionContext
	private workspaceRoot: string

	private constructor(context: vscode.ExtensionContext, workspaceRoot: string) {
		this.context = context
		this.workspaceRoot = workspaceRoot
		this.config = this.getDefaultConfig()
		
		this.modeStateManager = ModeStateManager.getInstance(context, workspaceRoot)
		this.taskLifecycleTracker = TaskLifecycleTracker.getInstance()
		this.eventManager = EventManager.getInstance()

		this.setupEventHandlers()
	}

	public static getInstance(context: vscode.ExtensionContext, workspaceRoot: string): LifecycleController {
		if (!LifecycleController.instance) {
			LifecycleController.instance = new LifecycleController(context, workspaceRoot)
		}
		return LifecycleController.instance
	}

	/**
	 * Initialize lifecycle management for a task
	 */
	public async initializeTaskLifecycle(
		task: Task,
		modeSlug: string,
		initialMessage: string,
		parentTask?: Task
	): Promise<void> {
		try {
			// Initialize mode state management
			if (this.config.enableStateManagement) {
				await this.modeStateManager.initializeModeLifecycle(modeSlug, task.taskId, {
					initialMessage,
					parentTaskId: parentTask?.taskId,
					workspaceRoot: this.workspaceRoot
				})
			}

			// Initialize task tracking
			if (this.config.enableTaskTracking) {
				this.taskLifecycleTracker.trackTaskCreated(task, initialMessage, parentTask, {
					requirements: task.todoList?.map(item => item.text) || [],
					dependencies: [],
					expectedOutputs: ['Task completion'],
					metadata: {
						modeSlug,
						initializedAt: new Date().toISOString()
					}
				})
			}

			// Emit initialization event
			if (this.config.enableEventManagement) {
				this.eventManager.emit('lifecycle:task_initialized', {
					taskId: task.taskId,
					modeSlug,
					parentTaskId: parentTask?.taskId,
					timestamp: new Date()
				})
			}

		} catch (error) {
			console.error(`Failed to initialize lifecycle for task ${task.taskId}:`, error)
			throw error
		}
	}

	/**
	 * Handle task state transitions
	 */
	public async transitionTaskState(
		taskId: string,
		newState: ModeState,
		trigger: string,
		metadata: Record<string, any> = {}
	): Promise<void> {
		try {
			// Update mode state
			if (this.config.enableStateManagement) {
				await this.modeStateManager.transitionState(taskId, newState, trigger, metadata)
			}

			// Emit state change event
			if (this.config.enableEventManagement) {
				this.eventManager.emit('lifecycle:state_changed', {
					taskId,
					newState,
					trigger,
					metadata,
					timestamp: new Date()
				})
			}

			// Handle specific state transitions
			await this.handleStateTransition(taskId, newState, trigger, metadata)

		} catch (error) {
			console.error(`Failed to transition task ${taskId} to state ${newState}:`, error)
			
			// Try to transition to failed state
			if (newState !== ModeState.Failed) {
				await this.transitionTaskState(taskId, ModeState.Failed, 'transition_error', {
					originalState: newState,
					error: error.message
				})
			}
		}
	}

	/**
	 * Handle task completion
	 */
	public async completeTask(
		task: Task,
		result: string,
		modeSlug: string
	): Promise<void> {
		try {
			// Track completion
			if (this.config.enableTaskTracking) {
				this.taskLifecycleTracker.trackTaskCompleted(task, result, modeSlug)
			}

			// Transition to completed state
			await this.transitionTaskState(task.taskId, ModeState.Completed, 'task_completed', {
				result,
				modeSlug,
				completedAt: new Date().toISOString()
			})

			// Create final checkpoint
			if (this.config.enableStateManagement) {
				await this.modeStateManager.createCheckpoint(
					task.taskId,
					'Task completion checkpoint',
					{ result, completedAt: new Date().toISOString() }
				)
			}

			// Cleanup lifecycle
			await this.cleanupTaskLifecycle(task.taskId)

		} catch (error) {
			console.error(`Failed to complete task ${task.taskId}:`, error)
		}
	}

	/**
	 * Handle task failure
	 */
	public async failTask(
		task: Task,
		error: string,
		modeSlug: string
	): Promise<void> {
		try {
			// Track failure
			if (this.config.enableTaskTracking) {
				this.taskLifecycleTracker.trackTaskFailed(task, error, modeSlug)
			}

			// Transition to failed state
			await this.transitionTaskState(task.taskId, ModeState.Failed, 'task_failed', {
				error,
				modeSlug,
				failedAt: new Date().toISOString()
			})

			// Create failure checkpoint
			if (this.config.enableStateManagement) {
				await this.modeStateManager.createCheckpoint(
					task.taskId,
					'Task failure checkpoint',
					{ error, failedAt: new Date().toISOString() }
				)
			}

			// Determine if retry is possible
			const lifecycle = this.modeStateManager.getLifecycle(task.taskId)
			const failureCount = lifecycle?.stateHistory.filter(t => t.to === ModeState.Failed).length || 0
			
			if (failureCount < this.config.maxRetryAttempts) {
				// Schedule retry
				setTimeout(() => {
					this.retryTask(task.taskId, `Automatic retry ${failureCount + 1}`)
				}, this.calculateRetryDelay(failureCount))
			} else {
				// Max retries exceeded, cleanup
				await this.cleanupTaskLifecycle(task.taskId)
			}

		} catch (error) {
			console.error(`Failed to handle task failure for ${task.taskId}:`, error)
		}
	}

	/**
	 * Pause task execution
	 */
	public async pauseTask(taskId: string, reason: string = 'Manual pause'): Promise<void> {
		await this.transitionTaskState(taskId, ModeState.Paused, 'pause_requested', {
			reason,
			pausedAt: new Date().toISOString()
		})
	}

	/**
	 * Resume task execution
	 */
	public async resumeTask(taskId: string, reason: string = 'Manual resume'): Promise<void> {
		await this.transitionTaskState(taskId, ModeState.Running, 'resume_requested', {
			reason,
			resumedAt: new Date().toISOString()
		})
	}

	/**
	 * Retry failed task
	 */
	public async retryTask(taskId: string, reason: string = 'Manual retry'): Promise<void> {
		const lifecycle = this.modeStateManager.getLifecycle(taskId)
		if (!lifecycle || lifecycle.currentState !== ModeState.Failed) {
			throw new Error(`Task ${taskId} is not in a failed state and cannot be retried`)
		}

		await this.transitionTaskState(taskId, ModeState.Running, 'retry_requested', {
			reason,
			retriedAt: new Date().toISOString()
		})
	}

	/**
	 * Get lifecycle metrics
	 */
	public getLifecycleMetrics(): LifecycleMetrics {
		const activeLifecycles = this.modeStateManager.getActiveLifecycles()
		const allChains = this.taskLifecycleTracker.getActiveTaskChains()

		const stateDistribution: Record<ModeState, number> = {} as Record<ModeState, number>
		Object.values(ModeState).forEach(state => {
			stateDistribution[state] = 0
		})

		let totalExecutionTime = 0
		let completedTasksCount = 0

		activeLifecycles.forEach(lifecycle => {
			stateDistribution[lifecycle.currentState]++
			
			if (lifecycle.endTime) {
				const executionTime = lifecycle.endTime.getTime() - lifecycle.startTime.getTime()
				totalExecutionTime += executionTime
				completedTasksCount++
			}
		})

		return {
			totalTasks: activeLifecycles.length,
			activeTasks: activeLifecycles.filter(l => 
				l.currentState === ModeState.Running || l.currentState === ModeState.Waiting
			).length,
			completedTasks: stateDistribution[ModeState.Completed],
			failedTasks: stateDistribution[ModeState.Failed],
			averageExecutionTime: completedTasksCount > 0 ? totalExecutionTime / completedTasksCount : 0,
			stateDistribution
		}
	}

	/**
	 * Generate comprehensive lifecycle report
	 */
	public generateLifecycleReport(taskId?: string): string {
		if (taskId) {
			// Generate report for specific task
			const modeReport = this.modeStateManager.generateLifecycleReport(taskId)
			const taskSummary = this.taskLifecycleTracker.generateTaskSummary(taskId)
			const workflowViz = this.taskLifecycleTracker.generateWorkflowVisualization(taskId)

			return `# Lifecycle Report for Task ${taskId}\n\n${modeReport}\n\n${taskSummary}\n\n${workflowViz}`
		} else {
			// Generate system-wide report
			const metrics = this.getLifecycleMetrics()
			const activeChains = this.taskLifecycleTracker.getActiveTaskChains()

			let report = `# System Lifecycle Report\n\n`
			report += `## Overview\n`
			report += `- **Total Tasks:** ${metrics.totalTasks}\n`
			report += `- **Active Tasks:** ${metrics.activeTasks}\n`
			report += `- **Completed Tasks:** ${metrics.completedTasks}\n`
			report += `- **Failed Tasks:** ${metrics.failedTasks}\n`
			report += `- **Average Execution Time:** ${this.formatDuration(metrics.averageExecutionTime)}\n\n`

			report += `## State Distribution\n`
			Object.entries(metrics.stateDistribution).forEach(([state, count]) => {
				if (count > 0) {
					report += `- **${state}:** ${count}\n`
				}
			})

			report += `\n## Active Task Chains (${activeChains.length})\n`
			activeChains.slice(0, 5).forEach((chain, index) => {
				report += `${index + 1}. **${chain.rootTaskId}** - ${chain.status} (${chain.tasks.length} tasks)\n`
			})

			if (activeChains.length > 5) {
				report += `... and ${activeChains.length - 5} more chains\n`
			}

			return report
		}
	}

	private async handleStateTransition(
		taskId: string,
		newState: ModeState,
		trigger: string,
		metadata: Record<string, any>
	): Promise<void> {
		switch (newState) {
			case ModeState.Running:
				// Set up periodic checkpoints
				this.setupPeriodicCheckpoints(taskId)
				break
			
			case ModeState.Waiting:
				// Handle waiting state logic
				await this.handleWaitingState(taskId, metadata)
				break
			
			case ModeState.Completed:
			case ModeState.Failed:
			case ModeState.Terminated:
				// Cleanup periodic operations
				this.cleanupPeriodicOperations(taskId)
				break
		}
	}

	private setupPeriodicCheckpoints(taskId: string): void {
		const interval = setInterval(async () => {
			const currentState = this.modeStateManager.getCurrentState(taskId)
			if (currentState === ModeState.Running) {
				await this.modeStateManager.createCheckpoint(
					taskId,
					'Periodic checkpoint',
					{ timestamp: new Date().toISOString() }
				)
			} else {
				clearInterval(interval)
			}
		}, this.config.checkpointInterval)
	}

	private async handleWaitingState(taskId: string, metadata: Record<string, any>): Promise<void> {
		// Implement waiting state logic (e.g., dependency checking)
		const waitReason = metadata.reason || 'unknown'
		console.log(`Task ${taskId} is waiting: ${waitReason}`)
		
		// Could implement dependency checking, user input waiting, etc.
	}

	private cleanupPeriodicOperations(taskId: string): void {
		// Cleanup any periodic operations for this task
		// This would be implemented with a proper task registry
	}

	private async cleanupTaskLifecycle(taskId: string): Promise<void> {
		try {
			await this.modeStateManager.cleanupLifecycle(taskId)
			
			if (this.config.enableEventManagement) {
				this.eventManager.emit('lifecycle:task_cleanup', {
					taskId,
					timestamp: new Date()
				})
			}
		} catch (error) {
			console.error(`Failed to cleanup lifecycle for task ${taskId}:`, error)
		}
	}

	private calculateRetryDelay(attemptNumber: number): number {
		// Exponential backoff: 2^attempt * 1000ms, max 30 seconds
		return Math.min(Math.pow(2, attemptNumber) * 1000, 30000)
	}

	private setupEventHandlers(): void {
		// Set up event handlers for lifecycle events
		this.eventManager.on('lifecycle:task_initialized', (data) => {
			console.log(`Task ${data.taskId} initialized in mode ${data.modeSlug}`)
		})

		this.eventManager.on('lifecycle:state_changed', (data) => {
			console.log(`Task ${data.taskId} transitioned to ${data.newState} (${data.trigger})`)
		})

		this.eventManager.on('lifecycle:task_cleanup', (data) => {
			console.log(`Task ${data.taskId} lifecycle cleaned up`)
		})
	}

	private getDefaultConfig(): LifecycleConfig {
		return {
			enableStateManagement: true,
			enableTaskTracking: true,
			enableEventManagement: true,
			checkpointInterval: 300000, // 5 minutes
			maxRetryAttempts: 3,
			timeoutSettings: {
				initialization: 30000, // 30 seconds
				execution: 3600000, // 1 hour
				waiting: 1800000 // 30 minutes
			}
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
}