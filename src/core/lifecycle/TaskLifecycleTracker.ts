import * as vscode from "vscode"
import { Task } from "../task/Task"

export interface TaskLifecycleEvent {
	id: string
	taskId: string
	parentTaskId?: string
	event: 'created' | 'started' | 'paused' | 'resumed' | 'completed' | 'failed' | 'delegated'
	mode: string
	timestamp: Date
	metadata: {
		message?: string
		targetMode?: string
		error?: string
		result?: string
		context?: Record<string, any>
	}
}

export interface TaskChain {
	id: string
	rootTaskId: string
	tasks: TaskChainNode[]
	status: 'active' | 'completed' | 'failed'
	createdAt: Date
	updatedAt: Date
}

export interface TaskChainNode {
	taskId: string
	parentTaskId?: string
	mode: string
	status: 'pending' | 'running' | 'completed' | 'failed'
	startTime?: Date
	endTime?: Date
	result?: string
	children: TaskChainNode[]
}

export interface TaskContext {
	requirements?: string[]
	epicId?: string
	dependencies?: string[]
	expectedOutputs?: string[]
	metadata?: Record<string, any>
}

export class TaskLifecycleTracker {
	private static instance: TaskLifecycleTracker
	private events: Map<string, TaskLifecycleEvent[]> = new Map()
	private taskChains: Map<string, TaskChain> = new Map()
	private activeContexts: Map<string, TaskContext> = new Map()

	private constructor() {}

	public static getInstance(): TaskLifecycleTracker {
		if (!TaskLifecycleTracker.instance) {
			TaskLifecycleTracker.instance = new TaskLifecycleTracker()
		}
		return TaskLifecycleTracker.instance
	}

	/**
	 * Track task creation and initialization
	 */
	public trackTaskCreated(
		task: Task,
		message: string,
		parentTask?: Task,
		context?: TaskContext
	): void {
		const event: TaskLifecycleEvent = {
			id: this.generateEventId(),
			taskId: task.taskId,
			parentTaskId: parentTask?.taskId,
			event: 'created',
			mode: 'unknown', // Will be updated when mode is determined
			timestamp: new Date(),
			metadata: {
				message,
				context
			}
		}

		this.addEvent(task.taskId, event)

		// Store task context
		if (context) {
			this.activeContexts.set(task.taskId, context)
		}

		// Create or update task chain
		this.updateTaskChain(task, parentTask, 'pending')
	}

	/**
	 * Track task delegation to a specific mode
	 */
	public trackTaskDelegated(
		task: Task,
		targetMode: string,
		message: string,
		parentTask?: Task
	): void {
		const event: TaskLifecycleEvent = {
			id: this.generateEventId(),
			taskId: task.taskId,
			parentTaskId: parentTask?.taskId,
			event: 'delegated',
			mode: targetMode,
			timestamp: new Date(),
			metadata: {
				message,
				targetMode
			}
		}

		this.addEvent(task.taskId, event)
		this.updateTaskChain(task, parentTask, 'running', targetMode)
	}

	/**
	 * Track task start
	 */
	public trackTaskStarted(task: Task, mode: string): void {
		const event: TaskLifecycleEvent = {
			id: this.generateEventId(),
			taskId: task.taskId,
			event: 'started',
			mode,
			timestamp: new Date(),
			metadata: {}
		}

		this.addEvent(task.taskId, event)
		this.updateTaskChainStatus(task.taskId, 'running')
	}

	/**
	 * Track task pause
	 */
	public trackTaskPaused(task: Task, reason?: string): void {
		const event: TaskLifecycleEvent = {
			id: this.generateEventId(),
			taskId: task.taskId,
			event: 'paused',
			mode: 'unknown', // Current mode
			timestamp: new Date(),
			metadata: {
				message: reason
			}
		}

		this.addEvent(task.taskId, event)
	}

	/**
	 * Track task resume
	 */
	public trackTaskResumed(task: Task, mode: string): void {
		const event: TaskLifecycleEvent = {
			id: this.generateEventId(),
			taskId: task.taskId,
			event: 'resumed',
			mode,
			timestamp: new Date(),
			metadata: {}
		}

		this.addEvent(task.taskId, event)
		this.updateTaskChainStatus(task.taskId, 'running')
	}

	/**
	 * Track task completion
	 */
	public trackTaskCompleted(task: Task, result: string, mode: string): void {
		const event: TaskLifecycleEvent = {
			id: this.generateEventId(),
			taskId: task.taskId,
			event: 'completed',
			mode,
			timestamp: new Date(),
			metadata: {
				result
			}
		}

		this.addEvent(task.taskId, event)
		this.updateTaskChainStatus(task.taskId, 'completed', result)
		this.cleanupTaskContext(task.taskId)
	}

	/**
	 * Track task failure
	 */
	public trackTaskFailed(task: Task, error: string, mode: string): void {
		const event: TaskLifecycleEvent = {
			id: this.generateEventId(),
			taskId: task.taskId,
			event: 'failed',
			mode,
			timestamp: new Date(),
			metadata: {
				error
			}
		}

		this.addEvent(task.taskId, event)
		this.updateTaskChainStatus(task.taskId, 'failed')
		this.cleanupTaskContext(task.taskId)
	}

	/**
	 * Get task lifecycle events
	 */
	public getTaskEvents(taskId: string): TaskLifecycleEvent[] {
		return this.events.get(taskId) || []
	}

	/**
	 * Get task chain for a root task
	 */
	public getTaskChain(rootTaskId: string): TaskChain | undefined {
		return this.taskChains.get(rootTaskId)
	}

	/**
	 * Get all active task chains
	 */
	public getActiveTaskChains(): TaskChain[] {
		return Array.from(this.taskChains.values()).filter(chain => chain.status === 'active')
	}

	/**
	 * Get task context
	 */
	public getTaskContext(taskId: string): TaskContext | undefined {
		return this.activeContexts.get(taskId)
	}

	/**
	 * Generate task summary for delegation
	 */
	public generateTaskSummary(taskId: string): string {
		const events = this.getTaskEvents(taskId)
		const context = this.getTaskContext(taskId)

		if (events.length === 0) {
			return "No task history available"
		}

		const createdEvent = events.find(e => e.event === 'created')
		const completedEvent = events.find(e => e.event === 'completed')
		const failedEvent = events.find(e => e.event === 'failed')

		let summary = `**Task Summary for ${taskId}:**\n\n`

		if (createdEvent) {
			summary += `- **Created:** ${createdEvent.timestamp.toISOString()}\n`
			summary += `- **Initial Message:** ${createdEvent.metadata.message}\n`
		}

		if (context) {
			if (context.requirements?.length) {
				summary += `- **Requirements:** ${context.requirements.join(', ')}\n`
			}
			if (context.epicId) {
				summary += `- **Epic:** ${context.epicId}\n`
			}
			if (context.dependencies?.length) {
				summary += `- **Dependencies:** ${context.dependencies.join(', ')}\n`
			}
		}

		const delegationEvents = events.filter(e => e.event === 'delegated')
		if (delegationEvents.length > 0) {
			summary += `\n**Delegation History:**\n`
			delegationEvents.forEach(event => {
				summary += `- Delegated to ${event.metadata.targetMode} at ${event.timestamp.toISOString()}\n`
			})
		}

		if (completedEvent) {
			summary += `\n**Status:** ✅ Completed at ${completedEvent.timestamp.toISOString()}\n`
			summary += `**Result:** ${completedEvent.metadata.result}\n`
		} else if (failedEvent) {
			summary += `\n**Status:** ❌ Failed at ${failedEvent.timestamp.toISOString()}\n`
			summary += `**Error:** ${failedEvent.metadata.error}\n`
		} else {
			summary += `\n**Status:** 🔄 In Progress\n`
		}

		return summary
	}

	/**
	 * Generate workflow visualization
	 */
	public generateWorkflowVisualization(rootTaskId: string): string {
		const chain = this.getTaskChain(rootTaskId)
		if (!chain) {
			return "No task chain found"
		}

		let visualization = `**Workflow Visualization for ${rootTaskId}:**\n\n`
		visualization += this.renderTaskChainNode(chain.tasks[0], 0)

		return visualization
	}

	private addEvent(taskId: string, event: TaskLifecycleEvent): void {
		if (!this.events.has(taskId)) {
			this.events.set(taskId, [])
		}
		this.events.get(taskId)!.push(event)
	}

	private updateTaskChain(
		task: Task,
		parentTask?: Task,
		status: TaskChainNode['status'] = 'pending',
		mode?: string
	): void {
		const rootTaskId = task.rootTask?.taskId || task.taskId
		
		let chain = this.taskChains.get(rootTaskId)
		if (!chain) {
			chain = {
				id: rootTaskId,
				rootTaskId,
				tasks: [],
				status: 'active',
				createdAt: new Date(),
				updatedAt: new Date()
			}
			this.taskChains.set(rootTaskId, chain)
		}

		// Find or create task node
		let taskNode = this.findTaskNode(chain.tasks, task.taskId)
		if (!taskNode) {
			taskNode = {
				taskId: task.taskId,
				parentTaskId: parentTask?.taskId,
				mode: mode || 'unknown',
				status,
				children: []
			}

			if (parentTask) {
				const parentNode = this.findTaskNode(chain.tasks, parentTask.taskId)
				if (parentNode) {
					parentNode.children.push(taskNode)
				} else {
					chain.tasks.push(taskNode)
				}
			} else {
				chain.tasks.push(taskNode)
			}
		} else {
			taskNode.status = status
			if (mode) {
				taskNode.mode = mode
			}
		}

		if (status === 'running' && !taskNode.startTime) {
			taskNode.startTime = new Date()
		}

		chain.updatedAt = new Date()
	}

	private updateTaskChainStatus(
		taskId: string,
		status: TaskChainNode['status'],
		result?: string
	): void {
		for (const chain of this.taskChains.values()) {
			const node = this.findTaskNode(chain.tasks, taskId)
			if (node) {
				node.status = status
				if (status === 'completed' || status === 'failed') {
					node.endTime = new Date()
					if (result) {
						node.result = result
					}
				}
				chain.updatedAt = new Date()
				break
			}
		}
	}

	private findTaskNode(nodes: TaskChainNode[], taskId: string): TaskChainNode | undefined {
		for (const node of nodes) {
			if (node.taskId === taskId) {
				return node
			}
			const childNode = this.findTaskNode(node.children, taskId)
			if (childNode) {
				return childNode
			}
		}
		return undefined
	}

	private renderTaskChainNode(node: TaskChainNode, depth: number): string {
		const indent = '  '.repeat(depth)
		const statusIcon = this.getStatusIcon(node.status)
		const duration = this.calculateDuration(node)
		
		let result = `${indent}${statusIcon} **${node.taskId}** (${node.mode})`
		if (duration) {
			result += ` - ${duration}`
		}
		if (node.result) {
			result += `\n${indent}  📋 Result: ${node.result}`
		}
		result += '\n'

		for (const child of node.children) {
			result += this.renderTaskChainNode(child, depth + 1)
		}

		return result
	}

	private getStatusIcon(status: TaskChainNode['status']): string {
		switch (status) {
			case 'pending': return '⏳'
			case 'running': return '🔄'
			case 'completed': return '✅'
			case 'failed': return '❌'
			default: return '❓'
		}
	}

	private calculateDuration(node: TaskChainNode): string | undefined {
		if (!node.startTime) return undefined
		
		const endTime = node.endTime || new Date()
		const duration = endTime.getTime() - node.startTime.getTime()
		const minutes = Math.floor(duration / 60000)
		const seconds = Math.floor((duration % 60000) / 1000)
		
		if (minutes > 0) {
			return `${minutes}m ${seconds}s`
		}
		return `${seconds}s`
	}

	private cleanupTaskContext(taskId: string): void {
		this.activeContexts.delete(taskId)
	}

	private generateEventId(): string {
		return `evt_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
	}
}