import * as vscode from "vscode"
import { EventEmitter } from "events"
import { Task } from "../task/Task"
import { WorkflowContextManager } from "../lifecycle/WorkflowContextManager"
import { EventManager } from "../lifecycle/EventManager"
import { TaskLifecycleTracker } from "../lifecycle/TaskLifecycleTracker"

export interface ModeMessage {
	id: string
	from: string
	to: string
	type: MessageType
	payload: any
	timestamp: Date
	correlationId?: string
	workflowId?: string
	priority: MessagePriority
	retryCount: number
	expiresAt?: Date
}

export enum MessageType {
	TaskRequest = 'task_request',
	TaskResponse = 'task_response',
	StatusUpdate = 'status_update',
	DataShare = 'data_share',
	Coordination = 'coordination',
	StateChange = 'state_change',
	WorkflowEvent = 'workflow_event',
	Error = 'error',
	Heartbeat = 'heartbeat',
	Acknowledgment = 'acknowledgment'
}

export enum MessagePriority {
	Low = 'low',
	Normal = 'normal',
	High = 'high',
	Critical = 'critical'
}

export interface ModeEndpoint {
	modeSlug: string
	taskId: string
	status: 'active' | 'inactive' | 'busy' | 'error'
	capabilities: string[]
	lastHeartbeat: Date
	messageQueue: ModeMessage[]
	processingCapacity: number
	currentLoad: number
}

export interface CommunicationChannel {
	id: string
	participants: string[]
	type: 'direct' | 'broadcast' | 'multicast'
	encrypted: boolean
	persistent: boolean
	messageHistory: ModeMessage[]
	createdAt: Date
}

export interface CoordinationRule {
	id: string
	name: string
	condition: string
	action: string
	priority: number
	enabled: boolean
	metadata: Record<string, any>
}

export class ModeCoordinator extends EventEmitter {
	private static instance: ModeCoordinator
	private endpoints: Map<string, ModeEndpoint> = new Map()
	private channels: Map<string, CommunicationChannel> = new Map()
	private messageQueue: Map<string, ModeMessage[]> = new Map()
	private coordinationRules: CoordinationRule[] = []
	private contextManager: WorkflowContextManager
	private eventManager: EventManager
	private lifecycleTracker: TaskLifecycleTracker
	private context: vscode.ExtensionContext
	private workspaceRoot: string

	private constructor(context: vscode.ExtensionContext, workspaceRoot: string) {
		super()
		this.context = context
		this.workspaceRoot = workspaceRoot
		this.contextManager = WorkflowContextManager.getInstance(context, workspaceRoot)
		this.eventManager = EventManager.getInstance()
		this.lifecycleTracker = TaskLifecycleTracker.getInstance()
		
		this.setupDefaultRules()
		this.startHeartbeatMonitoring()
	}

	public static getInstance(context: vscode.ExtensionContext, workspaceRoot: string): ModeCoordinator {
		if (!ModeCoordinator.instance) {
			ModeCoordinator.instance = new ModeCoordinator(context, workspaceRoot)
		}
		return ModeCoordinator.instance
	}

	/**
	 * Register a mode endpoint for communication
	 */
	public registerEndpoint(
		modeSlug: string,
		taskId: string,
		capabilities: string[] = []
	): ModeEndpoint {
		const endpoint: ModeEndpoint = {
			modeSlug,
			taskId,
			status: 'active',
			capabilities,
			lastHeartbeat: new Date(),
			messageQueue: [],
			processingCapacity: 10,
			currentLoad: 0
		}

		this.endpoints.set(taskId, endpoint)
		this.messageQueue.set(taskId, [])

		// Emit registration event
		this.eventManager.emitLifecycleEvent('coordination:endpoint_registered', {
			modeSlug,
			taskId,
			capabilities
		}, 'coordinator')

		return endpoint
	}

	/**
	 * Unregister a mode endpoint
	 */
	public unregisterEndpoint(taskId: string): void {
		const endpoint = this.endpoints.get(taskId)
		if (endpoint) {
			this.endpoints.delete(taskId)
			this.messageQueue.delete(taskId)

			this.eventManager.emitLifecycleEvent('coordination:endpoint_unregistered', {
				modeSlug: endpoint.modeSlug,
				taskId
			}, 'coordinator')
		}
	}

	/**
	 * Send a message between modes
	 */
	public async sendMessage(
		from: string,
		to: string,
		type: MessageType,
		payload: any,
		options: {
			priority?: MessagePriority
			correlationId?: string
			workflowId?: string
			expiresIn?: number
			requireAck?: boolean
		} = {}
	): Promise<string> {
		const message: ModeMessage = {
			id: this.generateMessageId(),
			from,
			to,
			type,
			payload,
			timestamp: new Date(),
			correlationId: options.correlationId,
			workflowId: options.workflowId,
			priority: options.priority || MessagePriority.Normal,
			retryCount: 0,
			expiresAt: options.expiresIn ? new Date(Date.now() + options.expiresIn) : undefined
		}

		// Validate endpoints
		const fromEndpoint = this.endpoints.get(from)
		const toEndpoint = this.endpoints.get(to)

		if (!fromEndpoint) {
			throw new Error(`Source endpoint ${from} not found`)
		}

		if (to !== '*' && !toEndpoint) {
			throw new Error(`Target endpoint ${to} not found`)
		}

		// Route message
		if (to === '*') {
			// Broadcast message
			await this.broadcastMessage(message)
		} else {
			// Direct message
			await this.routeMessage(message)
		}

		// Log communication
		this.eventManager.emitLifecycleEvent('coordination:message_sent', {
			messageId: message.id,
			from,
			to,
			type,
			priority: message.priority
		}, 'coordinator')

		return message.id
	}

	/**
	 * Receive messages for a specific endpoint
	 */
	public receiveMessages(taskId: string, limit: number = 10): ModeMessage[] {
		const queue = this.messageQueue.get(taskId) || []
		const messages = queue.splice(0, limit)

		// Update endpoint load
		const endpoint = this.endpoints.get(taskId)
		if (endpoint) {
			endpoint.currentLoad = Math.max(0, endpoint.currentLoad - messages.length)
		}

		return messages
	}

	/**
	 * Send acknowledgment for a message
	 */
	public async sendAcknowledgment(
		originalMessage: ModeMessage,
		success: boolean,
		result?: any
	): Promise<void> {
		const ackMessage: ModeMessage = {
			id: this.generateMessageId(),
			from: originalMessage.to,
			to: originalMessage.from,
			type: MessageType.Acknowledgment,
			payload: {
				originalMessageId: originalMessage.id,
				success,
				result,
				timestamp: new Date()
			},
			timestamp: new Date(),
			correlationId: originalMessage.correlationId,
			workflowId: originalMessage.workflowId,
			priority: MessagePriority.High,
			retryCount: 0
		}

		await this.routeMessage(ackMessage)
	}

	/**
	 * Create a communication channel
	 */
	public createChannel(
		participants: string[],
		type: 'direct' | 'broadcast' | 'multicast' = 'direct',
		options: {
			encrypted?: boolean
			persistent?: boolean
		} = {}
	): CommunicationChannel {
		const channel: CommunicationChannel = {
			id: this.generateChannelId(),
			participants,
			type,
			encrypted: options.encrypted || false,
			persistent: options.persistent || false,
			messageHistory: [],
			createdAt: new Date()
		}

		this.channels.set(channel.id, channel)

		this.eventManager.emitLifecycleEvent('coordination:channel_created', {
			channelId: channel.id,
			participants,
			type
		}, 'coordinator')

		return channel
	}

	/**
	 * Send message through a channel
	 */
	public async sendChannelMessage(
		channelId: string,
		from: string,
		type: MessageType,
		payload: any,
		priority: MessagePriority = MessagePriority.Normal
	): Promise<void> {
		const channel = this.channels.get(channelId)
		if (!channel) {
			throw new Error(`Channel ${channelId} not found`)
		}

		if (!channel.participants.includes(from)) {
			throw new Error(`Sender ${from} is not a participant in channel ${channelId}`)
		}

		const message: ModeMessage = {
			id: this.generateMessageId(),
			from,
			to: channelId,
			type,
			payload,
			timestamp: new Date(),
			priority,
			retryCount: 0
		}

		// Store in channel history if persistent
		if (channel.persistent) {
			channel.messageHistory.push(message)
		}

		// Route to all participants except sender
		for (const participant of channel.participants) {
			if (participant !== from) {
				const participantMessage = { ...message, to: participant }
				await this.routeMessage(participantMessage)
			}
		}
	}

	/**
	 * Add coordination rule
	 */
	public addCoordinationRule(rule: Omit<CoordinationRule, 'id'>): string {
		const coordinationRule: CoordinationRule = {
			...rule,
			id: this.generateRuleId()
		}

		this.coordinationRules.push(coordinationRule)
		this.coordinationRules.sort((a, b) => b.priority - a.priority)

		return coordinationRule.id
	}

	/**
	 * Process coordination rules
	 */
	public async processCoordinationRules(context: Record<string, any>): Promise<void> {
		for (const rule of this.coordinationRules) {
			if (!rule.enabled) continue

			try {
				if (this.evaluateCondition(rule.condition, context)) {
					await this.executeAction(rule.action, context, rule.metadata)
				}
			} catch (error) {
				console.error(`Error processing coordination rule ${rule.id}:`, error)
			}
		}
	}

	/**
	 * Get coordination status
	 */
	public getCoordinationStatus(): {
		activeEndpoints: number
		totalMessages: number
		activeChannels: number
		averageLoad: number
		healthyEndpoints: number
	} {
		const activeEndpoints = Array.from(this.endpoints.values()).filter(e => e.status === 'active')
		const totalMessages = Array.from(this.messageQueue.values()).reduce((sum, queue) => sum + queue.length, 0)
		const activeChannels = this.channels.size
		const averageLoad = activeEndpoints.length > 0 
			? activeEndpoints.reduce((sum, e) => sum + e.currentLoad, 0) / activeEndpoints.length 
			: 0
		const healthyEndpoints = activeEndpoints.filter(e => 
			Date.now() - e.lastHeartbeat.getTime() < 60000 // 1 minute
		).length

		return {
			activeEndpoints: activeEndpoints.length,
			totalMessages,
			activeChannels,
			averageLoad,
			healthyEndpoints
		}
	}

	/**
	 * Generate coordination report
	 */
	public generateCoordinationReport(): string {
		const status = this.getCoordinationStatus()
		const endpoints = Array.from(this.endpoints.values())

		let report = `**Mode Coordination Report**\n\n`
		report += `## System Overview\n`
		report += `- **Active Endpoints:** ${status.activeEndpoints}\n`
		report += `- **Healthy Endpoints:** ${status.healthyEndpoints}\n`
		report += `- **Pending Messages:** ${status.totalMessages}\n`
		report += `- **Active Channels:** ${status.activeChannels}\n`
		report += `- **Average Load:** ${status.averageLoad.toFixed(2)}\n\n`

		report += `## Endpoint Status\n`
		endpoints.forEach((endpoint, index) => {
			const healthStatus = Date.now() - endpoint.lastHeartbeat.getTime() < 60000 ? '🟢' : '🔴'
			report += `${index + 1}. ${healthStatus} **${endpoint.modeSlug}** (${endpoint.taskId})\n`
			report += `   - Status: ${endpoint.status}\n`
			report += `   - Load: ${endpoint.currentLoad}/${endpoint.processingCapacity}\n`
			report += `   - Queue: ${endpoint.messageQueue.length} messages\n`
			report += `   - Capabilities: ${endpoint.capabilities.join(', ')}\n\n`
		})

		if (this.channels.size > 0) {
			report += `## Communication Channels\n`
			Array.from(this.channels.values()).forEach((channel, index) => {
				report += `${index + 1}. **${channel.id}** (${channel.type})\n`
				report += `   - Participants: ${channel.participants.join(', ')}\n`
				report += `   - Messages: ${channel.messageHistory.length}\n`
				report += `   - Encrypted: ${channel.encrypted ? 'Yes' : 'No'}\n\n`
			})
		}

		return report
	}

	private async routeMessage(message: ModeMessage): Promise<void> {
		const targetQueue = this.messageQueue.get(message.to)
		if (!targetQueue) {
			throw new Error(`Target endpoint ${message.to} not found`)
		}

		// Check if target endpoint can handle the message
		const endpoint = this.endpoints.get(message.to)
		if (endpoint) {
			if (endpoint.currentLoad >= endpoint.processingCapacity) {
				// Queue is full, handle based on priority
				if (message.priority === MessagePriority.Critical) {
					// Remove lowest priority message to make room
					const lowPriorityIndex = targetQueue.findIndex(m => m.priority === MessagePriority.Low)
					if (lowPriorityIndex !== -1) {
						targetQueue.splice(lowPriorityIndex, 1)
					}
				} else {
					throw new Error(`Target endpoint ${message.to} is at capacity`)
				}
			}

			endpoint.currentLoad++
		}

		// Insert message based on priority
		this.insertMessageByPriority(targetQueue, message)

		// Emit routing event
		this.eventManager.emitLifecycleEvent('coordination:message_routed', {
			messageId: message.id,
			from: message.from,
			to: message.to,
			type: message.type
		}, 'coordinator')
	}

	private async broadcastMessage(message: ModeMessage): Promise<void> {
		const endpoints = Array.from(this.endpoints.keys()).filter(id => id !== message.from)
		
		for (const endpointId of endpoints) {
			const broadcastMessage = { ...message, to: endpointId }
			try {
				await this.routeMessage(broadcastMessage)
			} catch (error) {
				console.error(`Failed to broadcast to ${endpointId}:`, error)
			}
		}
	}

	private insertMessageByPriority(queue: ModeMessage[], message: ModeMessage): void {
		const priorityOrder = {
			[MessagePriority.Critical]: 0,
			[MessagePriority.High]: 1,
			[MessagePriority.Normal]: 2,
			[MessagePriority.Low]: 3
		}

		const insertIndex = queue.findIndex(m => 
			priorityOrder[m.priority] > priorityOrder[message.priority]
		)

		if (insertIndex === -1) {
			queue.push(message)
		} else {
			queue.splice(insertIndex, 0, message)
		}
	}

	private setupDefaultRules(): void {
		// Default coordination rules
		this.addCoordinationRule({
			name: 'Auto-delegate to available mode',
			condition: 'task.status === "pending" && availableMode.exists',
			action: 'delegate_task',
			priority: 100,
			enabled: true,
			metadata: { autoDelegate: true }
		})

		this.addCoordinationRule({
			name: 'Escalate failed tasks',
			condition: 'task.status === "failed" && task.retryCount < 3',
			action: 'escalate_task',
			priority: 200,
			enabled: true,
			metadata: { maxRetries: 3 }
		})
	}

	private startHeartbeatMonitoring(): void {
		setInterval(() => {
			const now = new Date()
			for (const endpoint of this.endpoints.values()) {
				const timeSinceHeartbeat = now.getTime() - endpoint.lastHeartbeat.getTime()
				
				if (timeSinceHeartbeat > 120000) { // 2 minutes
					endpoint.status = 'inactive'
					this.eventManager.emitLifecycleEvent('coordination:endpoint_inactive', {
						taskId: endpoint.taskId,
						modeSlug: endpoint.modeSlug,
						timeSinceHeartbeat
					}, 'coordinator')
				}
			}
		}, 30000) // Check every 30 seconds
	}

	private evaluateCondition(condition: string, context: Record<string, any>): boolean {
		// Simple condition evaluation - in production, use a proper expression evaluator
		try {
			// This is a simplified implementation
			return eval(condition.replace(/\b(\w+)\./g, 'context.$1.'))
		} catch (error) {
			console.error(`Error evaluating condition: ${condition}`, error)
			return false
		}
	}

	private async executeAction(action: string, context: Record<string, any>, metadata: Record<string, any>): Promise<void> {
		switch (action) {
			case 'delegate_task':
				// Implementation for task delegation
				break
			case 'escalate_task':
				// Implementation for task escalation
				break
			default:
				console.warn(`Unknown coordination action: ${action}`)
		}
	}

	private generateMessageId(): string {
		return `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
	}

	private generateChannelId(): string {
		return `ch_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
	}

	private generateRuleId(): string {
		return `rule_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
	}
}