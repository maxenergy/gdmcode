import { EventEmitter } from "events"
import { TaskChainNode, TaskChainStatus } from "./TaskChain"
import { EventManager } from "../lifecycle/EventManager"

export interface Dependency {
	id: string
	sourceTaskId: string
	targetTaskId: string
	type: DependencyType
	condition?: string
	data?: DataTransferSpec
	status: DependencyStatus
	createdAt: Date
	resolvedAt?: Date
	metadata: Record<string, any>
}

export enum DependencyType {
	FinishToStart = 'finish_to_start',     // Target starts after source finishes
	StartToStart = 'start_to_start',       // Target starts when source starts
	FinishToFinish = 'finish_to_finish',   // Target finishes when source finishes
	StartToFinish = 'start_to_finish',     // Target finishes when source starts
	DataDependency = 'data_dependency',    // Target needs data from source
	ResourceDependency = 'resource_dependency', // Target needs resource from source
	ConditionalDependency = 'conditional_dependency' // Target depends on condition
}

export enum DependencyStatus {
	Pending = 'pending',
	Satisfied = 'satisfied',
	Violated = 'violated',
	Blocked = 'blocked'
}

export interface DataTransferSpec {
	sourceOutputKey: string
	targetInputKey: string
	transformation?: string
	validation?: string
}

export interface DependencyGraph {
	nodes: Map<string, DependencyNode>
	edges: Map<string, Dependency>
	cycles: string[][]
	criticalPath: string[]
	levels: Map<number, string[]>
}

export interface DependencyNode {
	taskId: string
	modeSlug: string
	status: TaskChainStatus
	dependencies: string[]
	dependents: string[]
	level: number
	earliestStart: Date
	latestStart: Date
	slack: number
}

export interface ResolutionResult {
	success: boolean
	readyTasks: string[]
	blockedTasks: string[]
	violatedDependencies: string[]
	suggestions: ResolutionSuggestion[]
}

export interface ResolutionSuggestion {
	type: 'reorder' | 'parallelize' | 'remove_dependency' | 'add_resource'
	description: string
	impact: 'low' | 'medium' | 'high'
	tasks: string[]
}

export class DependencyResolver extends EventEmitter {
	private dependencies: Map<string, Dependency> = new Map()
	private eventManager: EventManager
	private resolutionCache: Map<string, ResolutionResult> = new Map()

	constructor(eventManager: EventManager) {
		super()
		this.eventManager = eventManager
	}

	/**
	 * Add a dependency between tasks
	 */
	public addDependency(
		sourceTaskId: string,
		targetTaskId: string,
		type: DependencyType,
		options: {
			condition?: string
			data?: DataTransferSpec
			metadata?: Record<string, any>
		} = {}
	): Dependency {
		// Check for self-dependency
		if (sourceTaskId === targetTaskId) {
			throw new Error('Task cannot depend on itself')
		}

		const dependency: Dependency = {
			id: this.generateDependencyId(),
			sourceTaskId,
			targetTaskId,
			type,
			condition: options.condition,
			data: options.data,
			status: DependencyStatus.Pending,
			createdAt: new Date(),
			metadata: options.metadata || {}
		}

		this.dependencies.set(dependency.id, dependency)

		// Clear resolution cache
		this.resolutionCache.clear()

		this.eventManager.emitLifecycleEvent('dependency:added', {
			dependencyId: dependency.id,
			sourceTaskId,
			targetTaskId,
			type
		}, 'dependency_resolver')

		return dependency
	}

	/**
	 * Remove a dependency
	 */
	public removeDependency(dependencyId: string): boolean {
		const dependency = this.dependencies.get(dependencyId)
		if (!dependency) {
			return false
		}

		this.dependencies.delete(dependencyId)
		this.resolutionCache.clear()

		this.eventManager.emitLifecycleEvent('dependency:removed', {
			dependencyId,
			sourceTaskId: dependency.sourceTaskId,
			targetTaskId: dependency.targetTaskId
		}, 'dependency_resolver')

		return true
	}

	/**
	 * Build dependency graph from current dependencies
	 */
	public buildDependencyGraph(tasks: TaskChainNode[]): DependencyGraph {
		const graph: DependencyGraph = {
			nodes: new Map(),
			edges: new Map(),
			cycles: [],
			criticalPath: [],
			levels: new Map()
		}

		// Create nodes
		tasks.forEach(task => {
			const node: DependencyNode = {
				taskId: task.taskId,
				modeSlug: task.modeSlug,
				status: task.status,
				dependencies: [],
				dependents: [],
				level: 0,
				earliestStart: new Date(),
				latestStart: new Date(),
				slack: 0
			}
			graph.nodes.set(task.taskId, node)
		})

		// Add edges and update node relationships
		this.dependencies.forEach(dependency => {
			graph.edges.set(dependency.id, dependency)

			const sourceNode = graph.nodes.get(dependency.sourceTaskId)
			const targetNode = graph.nodes.get(dependency.targetTaskId)

			if (sourceNode && targetNode) {
				sourceNode.dependents.push(dependency.targetTaskId)
				targetNode.dependencies.push(dependency.sourceTaskId)
			}
		})

		// Detect cycles
		graph.cycles = this.detectCycles(graph)

		// Calculate levels and critical path if no cycles
		if (graph.cycles.length === 0) {
			this.calculateLevels(graph)
			graph.criticalPath = this.calculateCriticalPath(graph)
		}

		return graph
	}

	/**
	 * Resolve dependencies and determine ready tasks
	 */
	public resolveDependencies(tasks: TaskChainNode[]): ResolutionResult {
		const cacheKey = this.generateCacheKey(tasks)
		const cached = this.resolutionCache.get(cacheKey)
		if (cached) {
			return cached
		}

		const graph = this.buildDependencyGraph(tasks)
		const result: ResolutionResult = {
			success: graph.cycles.length === 0,
			readyTasks: [],
			blockedTasks: [],
			violatedDependencies: [],
			suggestions: []
		}

		if (!result.success) {
			// Handle cycles
			result.suggestions.push({
				type: 'remove_dependency',
				description: `Remove circular dependencies: ${graph.cycles.map(cycle => cycle.join(' → ')).join(', ')}`,
				impact: 'high',
				tasks: graph.cycles.flat()
			})
			
			this.resolutionCache.set(cacheKey, result)
			return result
		}

		// Check each task's readiness
		tasks.forEach(task => {
			const readiness = this.checkTaskReadiness(task, graph)
			
			if (readiness.ready) {
				result.readyTasks.push(task.taskId)
			} else {
				result.blockedTasks.push(task.taskId)
				result.violatedDependencies.push(...readiness.violatedDependencies)
			}
		})

		// Generate optimization suggestions
		result.suggestions = this.generateOptimizationSuggestions(graph, tasks)

		this.resolutionCache.set(cacheKey, result)
		return result
	}

	/**
	 * Check if a specific task is ready to execute
	 */
	public checkTaskReadiness(task: TaskChainNode, graph?: DependencyGraph): {
		ready: boolean
		violatedDependencies: string[]
		missingData: string[]
		blockedResources: string[]
	} {
		const result = {
			ready: true,
			violatedDependencies: [] as string[],
			missingData: [] as string[],
			blockedResources: [] as string[]
		}

		// Skip if task is already running or completed
		if (task.status === TaskChainStatus.Running || task.status === TaskChainStatus.Completed) {
			return result
		}

		// Check all dependencies
		const taskDependencies = Array.from(this.dependencies.values()).filter(
			dep => dep.targetTaskId === task.taskId
		)

		for (const dependency of taskDependencies) {
			const dependencyCheck = this.checkDependencySatisfied(dependency, task)
			
			if (!dependencyCheck.satisfied) {
				result.ready = false
				result.violatedDependencies.push(dependency.id)
				
				if (dependencyCheck.reason === 'missing_data') {
					result.missingData.push(dependency.sourceTaskId)
				} else if (dependencyCheck.reason === 'blocked_resource') {
					result.blockedResources.push(dependency.sourceTaskId)
				}
			}
		}

		return result
	}

	/**
	 * Update dependency status when task status changes
	 */
	public updateDependencyStatus(taskId: string, newStatus: TaskChainStatus): void {
		const affectedDependencies = Array.from(this.dependencies.values()).filter(
			dep => dep.sourceTaskId === taskId || dep.targetTaskId === taskId
		)

		affectedDependencies.forEach(dependency => {
			const previousStatus = dependency.status
			dependency.status = this.calculateDependencyStatus(dependency, newStatus)

			if (previousStatus !== dependency.status) {
				if (dependency.status === DependencyStatus.Satisfied) {
					dependency.resolvedAt = new Date()
				}

				this.eventManager.emitLifecycleEvent('dependency:status_updated', {
					dependencyId: dependency.id,
					previousStatus,
					newStatus: dependency.status,
					taskId,
					taskStatus: newStatus
				}, 'dependency_resolver')
			}
		})

		// Clear resolution cache when task status changes
		this.resolutionCache.clear()
	}

	/**
	 * Transfer data between tasks based on data dependencies
	 */
	public async transferDependencyData(
		sourceTaskId: string,
		targetTaskId: string,
		sourceOutputs: Record<string, any>
	): Promise<Record<string, any>> {
		const dataDependencies = Array.from(this.dependencies.values()).filter(
			dep => dep.sourceTaskId === sourceTaskId && 
				  dep.targetTaskId === targetTaskId && 
				  dep.type === DependencyType.DataDependency &&
				  dep.data
		)

		const transferredData: Record<string, any> = {}

		for (const dependency of dataDependencies) {
			if (!dependency.data) continue

			const { sourceOutputKey, targetInputKey, transformation, validation } = dependency.data
			let value = sourceOutputs[sourceOutputKey]

			if (value === undefined) {
				throw new Error(`Required output '${sourceOutputKey}' not found in source task ${sourceTaskId}`)
			}

			// Apply transformation if specified
			if (transformation) {
				value = await this.applyTransformation(value, transformation)
			}

			// Apply validation if specified
			if (validation) {
				const isValid = await this.validateData(value, validation)
				if (!isValid) {
					throw new Error(`Data validation failed for dependency ${dependency.id}`)
				}
			}

			transferredData[targetInputKey] = value
		}

		this.eventManager.emitLifecycleEvent('dependency:data_transferred', {
			sourceTaskId,
			targetTaskId,
			transferredKeys: Object.keys(transferredData)
		}, 'dependency_resolver')

		return transferredData
	}

	/**
	 * Get dependency statistics
	 */
	public getDependencyStatistics(): {
		totalDependencies: number
		dependenciesByType: Record<DependencyType, number>
		dependenciesByStatus: Record<DependencyStatus, number>
		averageResolutionTime: number
		cycleCount: number
	} {
		const dependencies = Array.from(this.dependencies.values())
		const dependenciesByType = {} as Record<DependencyType, number>
		const dependenciesByStatus = {} as Record<DependencyStatus, number>

		// Initialize counters
		Object.values(DependencyType).forEach(type => {
			dependenciesByType[type] = 0
		})
		Object.values(DependencyStatus).forEach(status => {
			dependenciesByStatus[status] = 0
		})

		// Count dependencies
		let totalResolutionTime = 0
		let resolvedCount = 0

		dependencies.forEach(dep => {
			dependenciesByType[dep.type]++
			dependenciesByStatus[dep.status]++

			if (dep.resolvedAt) {
				totalResolutionTime += dep.resolvedAt.getTime() - dep.createdAt.getTime()
				resolvedCount++
			}
		})

		const averageResolutionTime = resolvedCount > 0 ? totalResolutionTime / resolvedCount : 0

		return {
			totalDependencies: dependencies.length,
			dependenciesByType,
			dependenciesByStatus,
			averageResolutionTime,
			cycleCount: 0 // Would need to calculate from current graph
		}
	}

	/**
	 * Generate dependency report
	 */
	public generateDependencyReport(): string {
		const stats = this.getDependencyStatistics()
		const dependencies = Array.from(this.dependencies.values())

		let report = `**Dependency Resolution Report**\n\n`
		report += `## Overview\n`
		report += `- **Total Dependencies:** ${stats.totalDependencies}\n`
		report += `- **Average Resolution Time:** ${this.formatDuration(stats.averageResolutionTime)}\n\n`

		report += `## Dependencies by Type\n`
		Object.entries(stats.dependenciesByType).forEach(([type, count]) => {
			if (count > 0) {
				report += `- **${type}:** ${count}\n`
			}
		})

		report += `\n## Dependencies by Status\n`
		Object.entries(stats.dependenciesByStatus).forEach(([status, count]) => {
			if (count > 0) {
				report += `- **${status}:** ${count}\n`
			}
		})

		if (dependencies.length > 0) {
			report += `\n## Recent Dependencies\n`
			dependencies
				.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
				.slice(0, 10)
				.forEach((dep, index) => {
					const statusIcon = this.getDependencyStatusIcon(dep.status)
					report += `${index + 1}. ${statusIcon} **${dep.sourceTaskId}** → **${dep.targetTaskId}** (${dep.type})\n`
				})
		}

		return report
	}

	private detectCycles(graph: DependencyGraph): string[][] {
		const cycles: string[][] = []
		const visited = new Set<string>()
		const recursionStack = new Set<string>()

		const dfs = (nodeId: string, path: string[]): void => {
			if (recursionStack.has(nodeId)) {
				// Found a cycle
				const cycleStart = path.indexOf(nodeId)
				cycles.push(path.slice(cycleStart).concat([nodeId]))
				return
			}

			if (visited.has(nodeId)) {
				return
			}

			visited.add(nodeId)
			recursionStack.add(nodeId)
			path.push(nodeId)

			const node = graph.nodes.get(nodeId)
			if (node) {
				node.dependents.forEach(dependentId => {
					dfs(dependentId, [...path])
				})
			}

			recursionStack.delete(nodeId)
		}

		graph.nodes.forEach((_, nodeId) => {
			if (!visited.has(nodeId)) {
				dfs(nodeId, [])
			}
		})

		return cycles
	}

	private calculateLevels(graph: DependencyGraph): void {
		const levels = new Map<number, string[]>()
		const nodeLevel = new Map<string, number>()

		// Calculate levels using topological sort
		const inDegree = new Map<string, number>()
		graph.nodes.forEach((node, nodeId) => {
			inDegree.set(nodeId, node.dependencies.length)
		})

		const queue: string[] = []
		graph.nodes.forEach((node, nodeId) => {
			if (node.dependencies.length === 0) {
				queue.push(nodeId)
				nodeLevel.set(nodeId, 0)
			}
		})

		while (queue.length > 0) {
			const currentId = queue.shift()!
			const currentLevel = nodeLevel.get(currentId)!
			const node = graph.nodes.get(currentId)!

			// Add to level
			if (!levels.has(currentLevel)) {
				levels.set(currentLevel, [])
			}
			levels.get(currentLevel)!.push(currentId)

			// Update node level
			node.level = currentLevel

			// Process dependents
			node.dependents.forEach(dependentId => {
				const newInDegree = inDegree.get(dependentId)! - 1
				inDegree.set(dependentId, newInDegree)

				if (newInDegree === 0) {
					const dependentLevel = currentLevel + 1
					nodeLevel.set(dependentId, dependentLevel)
					queue.push(dependentId)
				}
			})
		}

		graph.levels = levels
	}

	private calculateCriticalPath(graph: DependencyGraph): string[] {
		// Simplified critical path calculation
		// In a real implementation, this would use proper CPM algorithm
		const maxLevel = Math.max(...Array.from(graph.levels.keys()))
		const criticalPath: string[] = []

		for (let level = 0; level <= maxLevel; level++) {
			const nodesAtLevel = graph.levels.get(level) || []
			if (nodesAtLevel.length > 0) {
				// For simplicity, take the first node at each level
				criticalPath.push(nodesAtLevel[0])
			}
		}

		return criticalPath
	}

	private checkDependencySatisfied(dependency: Dependency, targetTask: TaskChainNode): {
		satisfied: boolean
		reason?: string
	} {
		switch (dependency.type) {
			case DependencyType.FinishToStart:
				// Source must be completed
				return {
					satisfied: dependency.status === DependencyStatus.Satisfied,
					reason: dependency.status !== DependencyStatus.Satisfied ? 'source_not_completed' : undefined
				}

			case DependencyType.DataDependency:
				// Source must have completed and provided required data
				return {
					satisfied: dependency.status === DependencyStatus.Satisfied,
					reason: dependency.status !== DependencyStatus.Satisfied ? 'missing_data' : undefined
				}

			case DependencyType.ResourceDependency:
				// Resource must be available
				return {
					satisfied: dependency.status === DependencyStatus.Satisfied,
					reason: dependency.status !== DependencyStatus.Satisfied ? 'blocked_resource' : undefined
				}

			case DependencyType.ConditionalDependency:
				// Condition must be met
				if (dependency.condition) {
					const conditionMet = this.evaluateCondition(dependency.condition, targetTask)
					return {
						satisfied: conditionMet,
						reason: !conditionMet ? 'condition_not_met' : undefined
					}
				}
				return { satisfied: true }

			default:
				return { satisfied: true }
		}
	}

	private calculateDependencyStatus(dependency: Dependency, taskStatus: TaskChainStatus): DependencyStatus {
		switch (dependency.type) {
			case DependencyType.FinishToStart:
				return taskStatus === TaskChainStatus.Completed ? DependencyStatus.Satisfied : DependencyStatus.Pending

			case DependencyType.DataDependency:
				return taskStatus === TaskChainStatus.Completed ? DependencyStatus.Satisfied : DependencyStatus.Pending

			default:
				return dependency.status
		}
	}

	private generateOptimizationSuggestions(graph: DependencyGraph, tasks: TaskChainNode[]): ResolutionSuggestion[] {
		const suggestions: ResolutionSuggestion[] = []

		// Suggest parallelization opportunities
		const parallelizableTasks = this.findParallelizableTasks(graph)
		if (parallelizableTasks.length > 1) {
			suggestions.push({
				type: 'parallelize',
				description: `Tasks ${parallelizableTasks.join(', ')} can be executed in parallel`,
				impact: 'medium',
				tasks: parallelizableTasks
			})
		}

		// Suggest dependency removal for optimization
		const unnecessaryDependencies = this.findUnnecessaryDependencies(graph)
		if (unnecessaryDependencies.length > 0) {
			suggestions.push({
				type: 'remove_dependency',
				description: `Consider removing unnecessary dependencies: ${unnecessaryDependencies.join(', ')}`,
				impact: 'low',
				tasks: unnecessaryDependencies
			})
		}

		return suggestions
	}

	private findParallelizableTasks(graph: DependencyGraph): string[] {
		// Find tasks at the same level that can run in parallel
		const parallelizable: string[] = []
		
		graph.levels.forEach(tasksAtLevel => {
			if (tasksAtLevel.length > 1) {
				parallelizable.push(...tasksAtLevel)
			}
		})

		return parallelizable
	}

	private findUnnecessaryDependencies(graph: DependencyGraph): string[] {
		// Simplified logic to find potentially unnecessary dependencies
		return []
	}

	private async applyTransformation(value: any, transformation: string): Promise<any> {
		// Simple transformation logic - in production, use a proper expression evaluator
		try {
			// This is a simplified implementation
			return eval(`(function(value) { ${transformation} })`)(value)
		} catch (error) {
			throw new Error(`Transformation failed: ${error.message}`)
		}
	}

	private async validateData(value: any, validation: string): Promise<boolean> {
		// Simple validation logic - in production, use a proper validator
		try {
			return eval(`(function(value) { return ${validation}; })`)(value)
		} catch (error) {
			return false
		}
	}

	private evaluateCondition(condition: string, context: any): boolean {
		// Simple condition evaluation - in production, use a proper expression evaluator
		try {
			return eval(condition.replace(/\bcontext\./g, 'context.'))
		} catch (error) {
			return false
		}
	}

	private generateCacheKey(tasks: TaskChainNode[]): string {
		const taskStatuses = tasks.map(t => `${t.taskId}:${t.status}`).sort().join('|')
		const dependencyHash = Array.from(this.dependencies.keys()).sort().join('|')
		return `${taskStatuses}#${dependencyHash}`
	}

	private getDependencyStatusIcon(status: DependencyStatus): string {
		switch (status) {
			case DependencyStatus.Pending: return '⏳'
			case DependencyStatus.Satisfied: return '✅'
			case DependencyStatus.Violated: return '❌'
			case DependencyStatus.Blocked: return '🚫'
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

	private generateDependencyId(): string {
		return `dep_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
	}
}