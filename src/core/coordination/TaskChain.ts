import { EventEmitter } from "events"
import { Task } from "../task/Task"
import { ModeCoordinator, MessageType, MessagePriority } from "./ModeCoordinator"
import { WorkflowContextManager } from "../lifecycle/WorkflowContextManager"
import { EventManager } from "../lifecycle/EventManager"

export interface TaskChainNode {
	id: string
	taskId: string
	modeSlug: string
	status: TaskChainStatus
	inputs: Record<string, any>
	outputs: Record<string, any>
	dependencies: string[]
	dependents: string[]
	startTime?: Date
	endTime?: Date
	estimatedDuration?: number
	actualDuration?: number
	retryCount: number
	maxRetries: number
	metadata: Record<string, any>
}

export enum TaskChainStatus {
	Pending = 'pending',
	Ready = 'ready',
	Running = 'running',
	Completed = 'completed',
	Failed = 'failed',
	Blocked = 'blocked',
	Cancelled = 'cancelled'
}

export interface TaskChainExecution {
	id: string
	name: string
	description: string
	nodes: Map<string, TaskChainNode>
	rootNodeId: string
	currentNodeId?: string
	status: TaskChainStatus
	executionStrategy: ExecutionStrategy
	createdAt: Date
	startedAt?: Date
	completedAt?: Date
	metadata: Record<string, any>
}

export enum ExecutionStrategy {
	Sequential = 'sequential',
	Parallel = 'parallel',
	Conditional = 'conditional',
	Adaptive = 'adaptive'
}

export interface ChainExecutionResult {
	success: boolean
	completedNodes: string[]
	failedNodes: string[]
	outputs: Record<string, any>
	metrics: ExecutionMetrics
	errors: ChainError[]
}

export interface ExecutionMetrics {
	totalNodes: number
	completedNodes: number
	failedNodes: number
	totalDuration: number
	averageNodeDuration: number
	parallelismFactor: number
	resourceUtilization: number
}

export interface ChainError {
	nodeId: string
	error: string
	timestamp: Date
	recoverable: boolean
}

export class TaskChain extends EventEmitter {
	private modeCoordinator: ModeCoordinator
	private contextManager: WorkflowContextManager
	private eventManager: EventManager
	private executions: Map<string, TaskChainExecution> = new Map()

	constructor(
		modeCoordinator: ModeCoordinator,
		contextManager: WorkflowContextManager,
		eventManager: EventManager
	) {
		super()
		this.modeCoordinator = modeCoordinator
		this.contextManager = contextManager
		this.eventManager = eventManager
	}

	/**
	 * Create a new task chain execution
	 */
	public createExecution(
		name: string,
		description: string,
		strategy: ExecutionStrategy = ExecutionStrategy.Sequential,
		metadata: Record<string, any> = {}
	): TaskChainExecution {
		const execution: TaskChainExecution = {
			id: this.generateExecutionId(),
			name,
			description,
			nodes: new Map(),
			rootNodeId: '',
			status: TaskChainStatus.Pending,
			executionStrategy: strategy,
			createdAt: new Date(),
			metadata
		}

		this.executions.set(execution.id, execution)

		this.eventManager.emitLifecycleEvent('chain:execution_created', {
			executionId: execution.id,
			name,
			strategy
		}, 'task_chain')

		return execution
	}

	/**
	 * Add a node to the task chain
	 */
	public addNode(
		executionId: string,
		taskId: string,
		modeSlug: string,
		dependencies: string[] = [],
		inputs: Record<string, any> = {},
		options: {
			estimatedDuration?: number
			maxRetries?: number
			metadata?: Record<string, any>
		} = {}
	): TaskChainNode {
		const execution = this.executions.get(executionId)
		if (!execution) {
			throw new Error(`Execution ${executionId} not found`)
		}

		const node: TaskChainNode = {
			id: this.generateNodeId(),
			taskId,
			modeSlug,
			status: TaskChainStatus.Pending,
			inputs,
			outputs: {},
			dependencies,
			dependents: [],
			retryCount: 0,
			maxRetries: options.maxRetries || 3,
			estimatedDuration: options.estimatedDuration,
			metadata: options.metadata || {}
		}

		// Update dependents for dependency nodes
		dependencies.forEach(depId => {
			const depNode = this.findNodeByTaskId(execution, depId)
			if (depNode) {
				depNode.dependents.push(node.id)
			}
		})

		execution.nodes.set(node.id, node)

		// Set as root node if it's the first node or has no dependencies
		if (execution.nodes.size === 1 || dependencies.length === 0) {
			execution.rootNodeId = node.id
		}

		this.eventManager.emitLifecycleEvent('chain:node_added', {
			executionId,
			nodeId: node.id,
			taskId,
			modeSlug,
			dependencies
		}, 'task_chain')

		return node
	}

	/**
	 * Execute the task chain
	 */
	public async executeChain(executionId: string): Promise<ChainExecutionResult> {
		const execution = this.executions.get(executionId)
		if (!execution) {
			throw new Error(`Execution ${executionId} not found`)
		}

		execution.status = TaskChainStatus.Running
		execution.startedAt = new Date()

		this.eventManager.emitLifecycleEvent('chain:execution_started', {
			executionId,
			strategy: execution.executionStrategy,
			nodeCount: execution.nodes.size
		}, 'task_chain')

		try {
			const result = await this.executeByStrategy(execution)
			
			execution.status = result.success ? TaskChainStatus.Completed : TaskChainStatus.Failed
			execution.completedAt = new Date()

			this.eventManager.emitLifecycleEvent('chain:execution_completed', {
				executionId,
				success: result.success,
				completedNodes: result.completedNodes.length,
				failedNodes: result.failedNodes.length
			}, 'task_chain')

			return result
		} catch (error) {
			execution.status = TaskChainStatus.Failed
			execution.completedAt = new Date()

			this.eventManager.emitLifecycleEvent('chain:execution_failed', {
				executionId,
				error: error.message
			}, 'task_chain')

			throw error
		}
	}

	/**
	 * Update node status
	 */
	public updateNodeStatus(
		executionId: string,
		nodeId: string,
		status: TaskChainStatus,
		outputs: Record<string, any> = {}
	): void {
		const execution = this.executions.get(executionId)
		if (!execution) {
			throw new Error(`Execution ${executionId} not found`)
		}

		const node = execution.nodes.get(nodeId)
		if (!node) {
			throw new Error(`Node ${nodeId} not found in execution ${executionId}`)
		}

		const previousStatus = node.status
		node.status = status
		node.outputs = { ...node.outputs, ...outputs }

		// Update timestamps
		if (status === TaskChainStatus.Running && !node.startTime) {
			node.startTime = new Date()
		}
		if ((status === TaskChainStatus.Completed || status === TaskChainStatus.Failed) && !node.endTime) {
			node.endTime = new Date()
			if (node.startTime) {
				node.actualDuration = node.endTime.getTime() - node.startTime.getTime()
			}
		}

		this.eventManager.emitLifecycleEvent('chain:node_status_updated', {
			executionId,
			nodeId,
			taskId: node.taskId,
			previousStatus,
			newStatus: status
		}, 'task_chain')

		// Check if we can start dependent nodes
		if (status === TaskChainStatus.Completed) {
			this.checkAndStartDependentNodes(execution, nodeId)
		}

		// Update execution current node
		if (status === TaskChainStatus.Running) {
			execution.currentNodeId = nodeId
		}
	}

	/**
	 * Get execution status
	 */
	public getExecutionStatus(executionId: string): {
		execution: TaskChainExecution
		progress: {
			totalNodes: number
			completedNodes: number
			runningNodes: number
			failedNodes: number
			progressPercentage: number
		}
		criticalPath: string[]
		estimatedCompletion?: Date
	} {
		const execution = this.executions.get(executionId)
		if (!execution) {
			throw new Error(`Execution ${executionId} not found`)
		}

		const nodes = Array.from(execution.nodes.values())
		const totalNodes = nodes.length
		const completedNodes = nodes.filter(n => n.status === TaskChainStatus.Completed).length
		const runningNodes = nodes.filter(n => n.status === TaskChainStatus.Running).length
		const failedNodes = nodes.filter(n => n.status === TaskChainStatus.Failed).length
		const progressPercentage = totalNodes > 0 ? (completedNodes / totalNodes) * 100 : 0

		const criticalPath = this.calculateCriticalPath(execution)
		const estimatedCompletion = this.estimateCompletion(execution)

		return {
			execution,
			progress: {
				totalNodes,
				completedNodes,
				runningNodes,
				failedNodes,
				progressPercentage
			},
			criticalPath,
			estimatedCompletion
		}
	}

	/**
	 * Generate chain visualization
	 */
	public generateChainVisualization(executionId: string): string {
		const execution = this.executions.get(executionId)
		if (!execution) {
			return `Execution ${executionId} not found`
		}

		let visualization = `**Task Chain: ${execution.name}**\n\n`
		visualization += `- **Status:** ${execution.status}\n`
		visualization += `- **Strategy:** ${execution.executionStrategy}\n`
		visualization += `- **Nodes:** ${execution.nodes.size}\n`
		
		if (execution.startedAt) {
			const duration = execution.completedAt 
				? execution.completedAt.getTime() - execution.startedAt.getTime()
				: Date.now() - execution.startedAt.getTime()
			visualization += `- **Duration:** ${this.formatDuration(duration)}\n`
		}

		visualization += `\n**Node Hierarchy:**\n`
		visualization += this.renderNodeHierarchy(execution, execution.rootNodeId, 0)

		return visualization
	}

	private async executeByStrategy(execution: TaskChainExecution): Promise<ChainExecutionResult> {
		switch (execution.executionStrategy) {
			case ExecutionStrategy.Sequential:
				return await this.executeSequential(execution)
			case ExecutionStrategy.Parallel:
				return await this.executeParallel(execution)
			case ExecutionStrategy.Conditional:
				return await this.executeConditional(execution)
			case ExecutionStrategy.Adaptive:
				return await this.executeAdaptive(execution)
			default:
				throw new Error(`Unknown execution strategy: ${execution.executionStrategy}`)
		}
	}

	private async executeSequential(execution: TaskChainExecution): Promise<ChainExecutionResult> {
		const result: ChainExecutionResult = {
			success: true,
			completedNodes: [],
			failedNodes: [],
			outputs: {},
			metrics: this.initializeMetrics(execution),
			errors: []
		}

		const sortedNodes = this.topologicalSort(execution)

		for (const node of sortedNodes) {
			try {
				await this.executeNode(execution, node)
				result.completedNodes.push(node.id)
				result.outputs[node.id] = node.outputs
			} catch (error) {
				result.failedNodes.push(node.id)
				result.errors.push({
					nodeId: node.id,
					error: error.message,
					timestamp: new Date(),
					recoverable: node.retryCount < node.maxRetries
				})
				result.success = false
				break // Stop on first failure in sequential execution
			}
		}

		result.metrics = this.calculateMetrics(execution)
		return result
	}

	private async executeParallel(execution: TaskChainExecution): Promise<ChainExecutionResult> {
		const result: ChainExecutionResult = {
			success: true,
			completedNodes: [],
			failedNodes: [],
			outputs: {},
			metrics: this.initializeMetrics(execution),
			errors: []
		}

		const readyNodes = this.getReadyNodes(execution)
		const promises = readyNodes.map(node => this.executeNode(execution, node))

		const results = await Promise.allSettled(promises)

		results.forEach((promiseResult, index) => {
			const node = readyNodes[index]
			if (promiseResult.status === 'fulfilled') {
				result.completedNodes.push(node.id)
				result.outputs[node.id] = node.outputs
			} else {
				result.failedNodes.push(node.id)
				result.errors.push({
					nodeId: node.id,
					error: promiseResult.reason.message,
					timestamp: new Date(),
					recoverable: node.retryCount < node.maxRetries
				})
				result.success = false
			}
		})

		result.metrics = this.calculateMetrics(execution)
		return result
	}

	private async executeConditional(execution: TaskChainExecution): Promise<ChainExecutionResult> {
		// Implement conditional execution logic
		return await this.executeSequential(execution) // Fallback to sequential for now
	}

	private async executeAdaptive(execution: TaskChainExecution): Promise<ChainExecutionResult> {
		// Implement adaptive execution logic that chooses strategy based on conditions
		const nodeCount = execution.nodes.size
		const strategy = nodeCount > 10 ? ExecutionStrategy.Parallel : ExecutionStrategy.Sequential
		
		execution.executionStrategy = strategy
		return await this.executeByStrategy(execution)
	}

	private async executeNode(execution: TaskChainExecution, node: TaskChainNode): Promise<void> {
		this.updateNodeStatus(execution.id, node.id, TaskChainStatus.Running)

		// Send execution message to the mode
		await this.modeCoordinator.sendMessage(
			'task_chain',
			node.taskId,
			MessageType.TaskRequest,
			{
				nodeId: node.id,
				inputs: node.inputs,
				metadata: node.metadata
			},
			{
				priority: MessagePriority.High,
				correlationId: execution.id
			}
		)

		// Wait for completion (simplified - in reality, this would be event-driven)
		return new Promise((resolve, reject) => {
			const timeout = setTimeout(() => {
				reject(new Error(`Node ${node.id} execution timeout`))
			}, node.estimatedDuration || 300000) // 5 minutes default

			const checkCompletion = () => {
				if (node.status === TaskChainStatus.Completed) {
					clearTimeout(timeout)
					resolve()
				} else if (node.status === TaskChainStatus.Failed) {
					clearTimeout(timeout)
					reject(new Error(`Node ${node.id} execution failed`))
				} else {
					setTimeout(checkCompletion, 1000) // Check every second
				}
			}

			checkCompletion()
		})
	}

	private checkAndStartDependentNodes(execution: TaskChainExecution, completedNodeId: string): void {
		const completedNode = execution.nodes.get(completedNodeId)
		if (!completedNode) return

		completedNode.dependents.forEach(dependentId => {
			const dependentNode = execution.nodes.get(dependentId)
			if (!dependentNode) return

			// Check if all dependencies are completed
			const allDependenciesCompleted = dependentNode.dependencies.every(depId => {
				const depNode = this.findNodeByTaskId(execution, depId)
				return depNode?.status === TaskChainStatus.Completed
			})

			if (allDependenciesCompleted && dependentNode.status === TaskChainStatus.Pending) {
				dependentNode.status = TaskChainStatus.Ready
			}
		})
	}

	private getReadyNodes(execution: TaskChainExecution): TaskChainNode[] {
		return Array.from(execution.nodes.values()).filter(node => 
			node.status === TaskChainStatus.Ready || 
			(node.status === TaskChainStatus.Pending && node.dependencies.length === 0)
		)
	}

	private topologicalSort(execution: TaskChainExecution): TaskChainNode[] {
		const nodes = Array.from(execution.nodes.values())
		const visited = new Set<string>()
		const result: TaskChainNode[] = []

		const visit = (node: TaskChainNode) => {
			if (visited.has(node.id)) return
			visited.add(node.id)

			node.dependencies.forEach(depId => {
				const depNode = this.findNodeByTaskId(execution, depId)
				if (depNode) visit(depNode)
			})

			result.push(node)
		}

		nodes.forEach(node => visit(node))
		return result
	}

	private calculateCriticalPath(execution: TaskChainExecution): string[] {
		// Simplified critical path calculation
		const nodes = Array.from(execution.nodes.values())
		return nodes
			.filter(node => node.estimatedDuration)
			.sort((a, b) => (b.estimatedDuration || 0) - (a.estimatedDuration || 0))
			.slice(0, 5)
			.map(node => node.id)
	}

	private estimateCompletion(execution: TaskChainExecution): Date | undefined {
		const runningNodes = Array.from(execution.nodes.values()).filter(n => n.status === TaskChainStatus.Running)
		if (runningNodes.length === 0) return undefined

		const maxEstimatedDuration = Math.max(...runningNodes.map(n => n.estimatedDuration || 0))
		return new Date(Date.now() + maxEstimatedDuration)
	}

	private initializeMetrics(execution: TaskChainExecution): ExecutionMetrics {
		return {
			totalNodes: execution.nodes.size,
			completedNodes: 0,
			failedNodes: 0,
			totalDuration: 0,
			averageNodeDuration: 0,
			parallelismFactor: 1,
			resourceUtilization: 0
		}
	}

	private calculateMetrics(execution: TaskChainExecution): ExecutionMetrics {
		const nodes = Array.from(execution.nodes.values())
		const completedNodes = nodes.filter(n => n.status === TaskChainStatus.Completed)
		const failedNodes = nodes.filter(n => n.status === TaskChainStatus.Failed)
		
		const totalDuration = execution.completedAt && execution.startedAt
			? execution.completedAt.getTime() - execution.startedAt.getTime()
			: 0

		const averageNodeDuration = completedNodes.length > 0
			? completedNodes.reduce((sum, n) => sum + (n.actualDuration || 0), 0) / completedNodes.length
			: 0

		return {
			totalNodes: nodes.length,
			completedNodes: completedNodes.length,
			failedNodes: failedNodes.length,
			totalDuration,
			averageNodeDuration,
			parallelismFactor: this.calculateParallelismFactor(execution),
			resourceUtilization: this.calculateResourceUtilization(execution)
		}
	}

	private calculateParallelismFactor(execution: TaskChainExecution): number {
		// Simplified calculation
		return execution.executionStrategy === ExecutionStrategy.Parallel ? 2.0 : 1.0
	}

	private calculateResourceUtilization(execution: TaskChainExecution): number {
		// Simplified calculation
		const runningNodes = Array.from(execution.nodes.values()).filter(n => n.status === TaskChainStatus.Running)
		return runningNodes.length / execution.nodes.size
	}

	private renderNodeHierarchy(execution: TaskChainExecution, nodeId: string, depth: number): string {
		const node = execution.nodes.get(nodeId)
		if (!node) return ''

		const indent = '  '.repeat(depth)
		const statusIcon = this.getStatusIcon(node.status)
		const duration = node.actualDuration ? this.formatDuration(node.actualDuration) : 'N/A'

		let result = `${indent}${statusIcon} **${node.modeSlug}** (${node.taskId}) - ${duration}\n`

		node.dependents.forEach(dependentId => {
			result += this.renderNodeHierarchy(execution, dependentId, depth + 1)
		})

		return result
	}

	private getStatusIcon(status: TaskChainStatus): string {
		switch (status) {
			case TaskChainStatus.Pending: return '⏳'
			case TaskChainStatus.Ready: return '🟡'
			case TaskChainStatus.Running: return '🔄'
			case TaskChainStatus.Completed: return '✅'
			case TaskChainStatus.Failed: return '❌'
			case TaskChainStatus.Blocked: return '🚫'
			case TaskChainStatus.Cancelled: return '⏹️'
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

	private findNodeByTaskId(execution: TaskChainExecution, taskId: string): TaskChainNode | undefined {
		return Array.from(execution.nodes.values()).find(node => node.taskId === taskId)
	}

	private generateExecutionId(): string {
		return `exec_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
	}

	private generateNodeId(): string {
		return `node_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
	}
}