import * as vscode from "vscode"
import * as path from "path"
import * as fs from "fs/promises"
import { fileExistsAtPath } from "../../utils/fs"

export enum ModeState {
	Created = 'created',
	Initializing = 'initializing',
	Ready = 'ready',
	Running = 'running',
	Paused = 'paused',
	Waiting = 'waiting', // Waiting for dependencies or user input
	Completed = 'completed',
	Failed = 'failed',
	Terminated = 'terminated'
}

export interface StateTransition {
	from: ModeState
	to: ModeState
	trigger: string
	timestamp: Date
	conditions?: StateCondition[]
	actions?: StateAction[]
	metadata?: Record<string, any>
}

export interface StateCondition {
	type: 'dependency' | 'resource' | 'user_input' | 'timeout' | 'custom'
	condition: string
	value?: any
}

export interface StateAction {
	type: 'notify' | 'cleanup' | 'checkpoint' | 'delegate' | 'custom'
	action: string
	parameters?: Record<string, any>
}

export interface ModeLifecycle {
	modeSlug: string
	taskId: string
	currentState: ModeState
	stateHistory: StateTransition[]
	startTime: Date
	endTime?: Date
	checkpoints: Checkpoint[]
	metadata: Record<string, any>
}

export interface Checkpoint {
	id: string
	timestamp: Date
	state: ModeState
	context: Record<string, any>
	description: string
}

export interface ModeStateConfig {
	allowedTransitions: Record<ModeState, ModeState[]>
	stateTimeouts: Record<ModeState, number> // in milliseconds
	checkpointInterval: number
	persistenceLevel: 'none' | 'session' | 'permanent'
}

export class ModeStateManager {
	private static instance: ModeStateManager
	private lifecycles: Map<string, ModeLifecycle> = new Map()
	private stateConfig: ModeStateConfig
	private workspaceRoot: string
	private context: vscode.ExtensionContext

	private constructor(context: vscode.ExtensionContext, workspaceRoot: string) {
		this.context = context
		this.workspaceRoot = workspaceRoot
		this.stateConfig = this.getDefaultStateConfig()
	}

	public static getInstance(context: vscode.ExtensionContext, workspaceRoot: string): ModeStateManager {
		if (!ModeStateManager.instance) {
			ModeStateManager.instance = new ModeStateManager(context, workspaceRoot)
		}
		return ModeStateManager.instance
	}

	/**
	 * Initialize mode lifecycle tracking
	 */
	public async initializeModeLifecycle(
		modeSlug: string,
		taskId: string,
		metadata: Record<string, any> = {}
	): Promise<ModeLifecycle> {
		const lifecycle: ModeLifecycle = {
			modeSlug,
			taskId,
			currentState: ModeState.Created,
			stateHistory: [],
			startTime: new Date(),
			checkpoints: [],
			metadata
		}

		this.lifecycles.set(taskId, lifecycle)
		
		// Create initial state transition
		await this.transitionState(taskId, ModeState.Initializing, 'initialization', {
			initialMetadata: metadata
		})

		await this.persistLifecycle(lifecycle)
		return lifecycle
	}

	/**
	 * Transition mode to a new state
	 */
	public async transitionState(
		taskId: string,
		newState: ModeState,
		trigger: string,
		metadata: Record<string, any> = {}
	): Promise<boolean> {
		const lifecycle = this.lifecycles.get(taskId)
		if (!lifecycle) {
			throw new Error(`No lifecycle found for task ${taskId}`)
		}

		// Validate transition
		if (!this.isValidTransition(lifecycle.currentState, newState)) {
			throw new Error(`Invalid transition from ${lifecycle.currentState} to ${newState}`)
		}

		const transition: StateTransition = {
			from: lifecycle.currentState,
			to: newState,
			trigger,
			timestamp: new Date(),
			metadata
		}

		// Execute pre-transition actions
		await this.executePreTransitionActions(lifecycle, transition)

		// Update state
		const previousState = lifecycle.currentState
		lifecycle.currentState = newState
		lifecycle.stateHistory.push(transition)

		// Handle state-specific logic
		await this.handleStateEntry(lifecycle, newState, previousState)

		// Execute post-transition actions
		await this.executePostTransitionActions(lifecycle, transition)

		// Persist changes
		await this.persistLifecycle(lifecycle)

		return true
	}

	/**
	 * Get current state for a task
	 */
	public getCurrentState(taskId: string): ModeState | undefined {
		return this.lifecycles.get(taskId)?.currentState
	}

	/**
	 * Get full lifecycle for a task
	 */
	public getLifecycle(taskId: string): ModeLifecycle | undefined {
		return this.lifecycles.get(taskId)
	}

	/**
	 * Get all active lifecycles
	 */
	public getActiveLifecycles(): ModeLifecycle[] {
		return Array.from(this.lifecycles.values()).filter(
			lifecycle => !this.isTerminalState(lifecycle.currentState)
		)
	}

	/**
	 * Create a checkpoint
	 */
	public async createCheckpoint(
		taskId: string,
		description: string,
		context: Record<string, any> = {}
	): Promise<Checkpoint> {
		const lifecycle = this.lifecycles.get(taskId)
		if (!lifecycle) {
			throw new Error(`No lifecycle found for task ${taskId}`)
		}

		const checkpoint: Checkpoint = {
			id: this.generateCheckpointId(),
			timestamp: new Date(),
			state: lifecycle.currentState,
			context,
			description
		}

		lifecycle.checkpoints.push(checkpoint)
		await this.persistLifecycle(lifecycle)

		return checkpoint
	}

	/**
	 * Restore from checkpoint
	 */
	public async restoreFromCheckpoint(taskId: string, checkpointId: string): Promise<boolean> {
		const lifecycle = this.lifecycles.get(taskId)
		if (!lifecycle) {
			throw new Error(`No lifecycle found for task ${taskId}`)
		}

		const checkpoint = lifecycle.checkpoints.find(cp => cp.id === checkpointId)
		if (!checkpoint) {
			throw new Error(`Checkpoint ${checkpointId} not found`)
		}

		// Restore state
		await this.transitionState(taskId, checkpoint.state, 'checkpoint_restore', {
			checkpointId,
			restoredContext: checkpoint.context
		})

		return true
	}

	/**
	 * Clean up completed or failed lifecycles
	 */
	public async cleanupLifecycle(taskId: string): Promise<void> {
		const lifecycle = this.lifecycles.get(taskId)
		if (!lifecycle) {
			return
		}

		// Only cleanup terminal states
		if (this.isTerminalState(lifecycle.currentState)) {
			lifecycle.endTime = new Date()
			await this.persistLifecycle(lifecycle)
			
			// Remove from active tracking after persistence
			if (this.stateConfig.persistenceLevel !== 'permanent') {
				this.lifecycles.delete(taskId)
			}
		}
	}

	/**
	 * Generate lifecycle report
	 */
	public generateLifecycleReport(taskId: string): string {
		const lifecycle = this.lifecycles.get(taskId)
		if (!lifecycle) {
			return `No lifecycle data found for task ${taskId}`
		}

		const duration = lifecycle.endTime 
			? lifecycle.endTime.getTime() - lifecycle.startTime.getTime()
			: Date.now() - lifecycle.startTime.getTime()

		let report = `**Lifecycle Report for ${taskId}**\n\n`
		report += `- **Mode:** ${lifecycle.modeSlug}\n`
		report += `- **Current State:** ${lifecycle.currentState}\n`
		report += `- **Duration:** ${this.formatDuration(duration)}\n`
		report += `- **Transitions:** ${lifecycle.stateHistory.length}\n`
		report += `- **Checkpoints:** ${lifecycle.checkpoints.length}\n\n`

		report += `**State History:**\n`
		lifecycle.stateHistory.forEach((transition, index) => {
			const timestamp = transition.timestamp.toISOString()
			report += `${index + 1}. ${transition.from} → ${transition.to} (${transition.trigger}) at ${timestamp}\n`
		})

		if (lifecycle.checkpoints.length > 0) {
			report += `\n**Checkpoints:**\n`
			lifecycle.checkpoints.forEach((checkpoint, index) => {
				report += `${index + 1}. ${checkpoint.description} (${checkpoint.state}) at ${checkpoint.timestamp.toISOString()}\n`
			})
		}

		return report
	}

	private getDefaultStateConfig(): ModeStateConfig {
		return {
			allowedTransitions: {
				[ModeState.Created]: [ModeState.Initializing, ModeState.Terminated],
				[ModeState.Initializing]: [ModeState.Ready, ModeState.Failed, ModeState.Terminated],
				[ModeState.Ready]: [ModeState.Running, ModeState.Waiting, ModeState.Terminated],
				[ModeState.Running]: [ModeState.Paused, ModeState.Waiting, ModeState.Completed, ModeState.Failed, ModeState.Terminated],
				[ModeState.Paused]: [ModeState.Running, ModeState.Terminated],
				[ModeState.Waiting]: [ModeState.Running, ModeState.Failed, ModeState.Terminated],
				[ModeState.Completed]: [ModeState.Terminated],
				[ModeState.Failed]: [ModeState.Running, ModeState.Terminated], // Allow retry
				[ModeState.Terminated]: [] // Terminal state
			},
			stateTimeouts: {
				[ModeState.Initializing]: 30000, // 30 seconds
				[ModeState.Running]: 3600000, // 1 hour
				[ModeState.Waiting]: 1800000, // 30 minutes
				[ModeState.Paused]: 7200000, // 2 hours
			} as Record<ModeState, number>,
			checkpointInterval: 300000, // 5 minutes
			persistenceLevel: 'session'
		}
	}

	private isValidTransition(from: ModeState, to: ModeState): boolean {
		const allowedTransitions = this.stateConfig.allowedTransitions[from]
		return allowedTransitions?.includes(to) || false
	}

	private isTerminalState(state: ModeState): boolean {
		return state === ModeState.Completed || state === ModeState.Failed || state === ModeState.Terminated
	}

	private async executePreTransitionActions(
		lifecycle: ModeLifecycle,
		transition: StateTransition
	): Promise<void> {
		// Execute any pre-transition actions based on state
		switch (transition.to) {
			case ModeState.Paused:
				// Create automatic checkpoint before pausing
				await this.createCheckpoint(
					lifecycle.taskId,
					`Auto-checkpoint before pause (${transition.trigger})`,
					{ trigger: transition.trigger }
				)
				break
			case ModeState.Failed:
				// Log failure details
				console.error(`Mode ${lifecycle.modeSlug} failed for task ${lifecycle.taskId}:`, transition.metadata)
				break
		}
	}

	private async executePostTransitionActions(
		lifecycle: ModeLifecycle,
		transition: StateTransition
	): Promise<void> {
		// Execute any post-transition actions
		switch (transition.to) {
			case ModeState.Completed:
				lifecycle.endTime = new Date()
				break
			case ModeState.Failed:
				lifecycle.endTime = new Date()
				break
			case ModeState.Terminated:
				lifecycle.endTime = new Date()
				break
		}
	}

	private async handleStateEntry(
		lifecycle: ModeLifecycle,
		newState: ModeState,
		previousState: ModeState
	): Promise<void> {
		// Handle state-specific entry logic
		switch (newState) {
			case ModeState.Running:
				// Set up timeout if configured
				const timeout = this.stateConfig.stateTimeouts[ModeState.Running]
				if (timeout) {
					setTimeout(() => {
						if (this.getCurrentState(lifecycle.taskId) === ModeState.Running) {
							this.transitionState(lifecycle.taskId, ModeState.Failed, 'timeout', {
								reason: 'State timeout exceeded',
								timeout
							})
						}
					}, timeout)
				}
				break
		}
	}

	private async persistLifecycle(lifecycle: ModeLifecycle): Promise<void> {
		if (this.stateConfig.persistenceLevel === 'none') {
			return
		}

		try {
			const lifecyclePath = path.join(
				this.workspaceRoot,
				'.kiro',
				'lifecycle',
				`${lifecycle.taskId}.json`
			)

			await this.ensureDirectoryExists(path.dirname(lifecyclePath))
			await fs.writeFile(lifecyclePath, JSON.stringify(lifecycle, null, 2), 'utf-8')
		} catch (error) {
			console.error(`Failed to persist lifecycle for task ${lifecycle.taskId}:`, error)
		}
	}

	private async loadLifecycle(taskId: string): Promise<ModeLifecycle | undefined> {
		try {
			const lifecyclePath = path.join(
				this.workspaceRoot,
				'.kiro',
				'lifecycle',
				`${taskId}.json`
			)

			if (!(await fileExistsAtPath(lifecyclePath))) {
				return undefined
			}

			const content = await fs.readFile(lifecyclePath, 'utf-8')
			const lifecycle = JSON.parse(content) as ModeLifecycle

			// Convert date strings back to Date objects
			lifecycle.startTime = new Date(lifecycle.startTime)
			if (lifecycle.endTime) {
				lifecycle.endTime = new Date(lifecycle.endTime)
			}
			lifecycle.stateHistory.forEach(transition => {
				transition.timestamp = new Date(transition.timestamp)
			})
			lifecycle.checkpoints.forEach(checkpoint => {
				checkpoint.timestamp = new Date(checkpoint.timestamp)
			})

			return lifecycle
		} catch (error) {
			console.error(`Failed to load lifecycle for task ${taskId}:`, error)
			return undefined
		}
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
			return `${hours}h ${minutes % 60}m ${seconds % 60}s`
		} else if (minutes > 0) {
			return `${minutes}m ${seconds % 60}s`
		} else {
			return `${seconds}s`
		}
	}

	private generateCheckpointId(): string {
		return `cp_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
	}
}