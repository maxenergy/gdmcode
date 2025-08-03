import { EventEmitter } from "events"

export interface LifecycleEvent {
	type: string
	data: any
	timestamp: Date
	source: string
}

export interface EventSubscription {
	id: string
	eventType: string
	handler: (data: any) => void
	filter?: (data: any) => boolean
	once?: boolean
}

export interface EventFilter {
	eventType?: string
	source?: string
	timeRange?: {
		start: Date
		end: Date
	}
	dataFilter?: (data: any) => boolean
}

export class EventManager extends EventEmitter {
	private static instance: EventManager
	private eventHistory: LifecycleEvent[] = []
	private subscriptions: Map<string, EventSubscription> = new Map()
	private maxHistorySize: number = 1000

	private constructor() {
		super()
		this.setMaxListeners(100) // Increase max listeners for complex workflows
	}

	public static getInstance(): EventManager {
		if (!EventManager.instance) {
			EventManager.instance = new EventManager()
		}
		return EventManager.instance
	}

	/**
	 * Emit a lifecycle event
	 */
	public emitLifecycleEvent(type: string, data: any, source: string = 'system'): void {
		const event: LifecycleEvent = {
			type,
			data,
			timestamp: new Date(),
			source
		}

		// Store in history
		this.addToHistory(event)

		// Emit to subscribers
		this.emit(type, data)
		this.emit('*', event) // Wildcard event for global listeners

		// Process subscriptions with filters
		this.processFilteredSubscriptions(event)
	}

	/**
	 * Subscribe to events with optional filtering
	 */
	public subscribe(
		eventType: string,
		handler: (data: any) => void,
		options: {
			filter?: (data: any) => boolean
			once?: boolean
			id?: string
		} = {}
	): string {
		const subscriptionId = options.id || this.generateSubscriptionId()
		
		const subscription: EventSubscription = {
			id: subscriptionId,
			eventType,
			handler,
			filter: options.filter,
			once: options.once
		}

		this.subscriptions.set(subscriptionId, subscription)

		// Set up EventEmitter listener
		const wrappedHandler = (data: any) => {
			if (!subscription.filter || subscription.filter(data)) {
				handler(data)
				
				if (subscription.once) {
					this.unsubscribe(subscriptionId)
				}
			}
		}

		this.on(eventType, wrappedHandler)

		return subscriptionId
	}

	/**
	 * Unsubscribe from events
	 */
	public unsubscribe(subscriptionId: string): boolean {
		const subscription = this.subscriptions.get(subscriptionId)
		if (!subscription) {
			return false
		}

		this.removeAllListeners(subscription.eventType)
		this.subscriptions.delete(subscriptionId)
		return true
	}

	/**
	 * Get event history with optional filtering
	 */
	public getEventHistory(filter?: EventFilter): LifecycleEvent[] {
		let events = [...this.eventHistory]

		if (filter) {
			if (filter.eventType) {
				events = events.filter(e => e.type === filter.eventType)
			}
			
			if (filter.source) {
				events = events.filter(e => e.source === filter.source)
			}
			
			if (filter.timeRange) {
				events = events.filter(e => 
					e.timestamp >= filter.timeRange!.start && 
					e.timestamp <= filter.timeRange!.end
				)
			}
			
			if (filter.dataFilter) {
				events = events.filter(e => filter.dataFilter!(e.data))
			}
		}

		return events.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())
	}

	/**
	 * Get event statistics
	 */
	public getEventStatistics(timeRange?: { start: Date; end: Date }): {
		totalEvents: number
		eventsByType: Record<string, number>
		eventsBySource: Record<string, number>
		eventsPerHour: number
	} {
		let events = this.eventHistory

		if (timeRange) {
			events = events.filter(e => 
				e.timestamp >= timeRange.start && 
				e.timestamp <= timeRange.end
			)
		}

		const eventsByType: Record<string, number> = {}
		const eventsBySource: Record<string, number> = {}

		events.forEach(event => {
			eventsByType[event.type] = (eventsByType[event.type] || 0) + 1
			eventsBySource[event.source] = (eventsBySource[event.source] || 0) + 1
		})

		// Calculate events per hour
		const timeSpan = timeRange 
			? timeRange.end.getTime() - timeRange.start.getTime()
			: Date.now() - (events[events.length - 1]?.timestamp.getTime() || Date.now())
		const hoursSpan = timeSpan / (1000 * 60 * 60)
		const eventsPerHour = hoursSpan > 0 ? events.length / hoursSpan : 0

		return {
			totalEvents: events.length,
			eventsByType,
			eventsBySource,
			eventsPerHour
		}
	}

	/**
	 * Clear event history
	 */
	public clearHistory(): void {
		this.eventHistory = []
	}

	/**
	 * Export events to JSON
	 */
	public exportEvents(filter?: EventFilter): string {
		const events = this.getEventHistory(filter)
		return JSON.stringify(events, null, 2)
	}

	/**
	 * Create event stream for real-time monitoring
	 */
	public createEventStream(filter?: EventFilter): NodeJS.ReadableStream {
		const { Readable } = require('stream')
		
		const stream = new Readable({
			objectMode: true,
			read() {}
		})

		const subscriptionId = this.subscribe('*', (event: LifecycleEvent) => {
			if (!filter || this.matchesFilter(event, filter)) {
				stream.push(JSON.stringify(event) + '\n')
			}
		})

		stream.on('close', () => {
			this.unsubscribe(subscriptionId)
		})

		return stream
	}

	/**
	 * Wait for specific event
	 */
	public waitForEvent(
		eventType: string,
		filter?: (data: any) => boolean,
		timeout?: number
	): Promise<any> {
		return new Promise((resolve, reject) => {
			let timeoutId: NodeJS.Timeout | undefined

			const subscriptionId = this.subscribe(eventType, (data) => {
				if (!filter || filter(data)) {
					if (timeoutId) {
						clearTimeout(timeoutId)
					}
					this.unsubscribe(subscriptionId)
					resolve(data)
				}
			}, { once: true })

			if (timeout) {
				timeoutId = setTimeout(() => {
					this.unsubscribe(subscriptionId)
					reject(new Error(`Timeout waiting for event ${eventType}`))
				}, timeout)
			}
		})
	}

	/**
	 * Batch emit multiple events
	 */
	public emitBatch(events: Array<{ type: string; data: any; source?: string }>): void {
		events.forEach(event => {
			this.emitLifecycleEvent(event.type, event.data, event.source)
		})
	}

	/**
	 * Create event correlation
	 */
	public correlateEvents(
		correlationId: string,
		events: Array<{ type: string; data: any; source?: string }>
	): void {
		const correlatedEvents = events.map(event => ({
			...event,
			data: {
				...event.data,
				correlationId
			}
		}))

		this.emitBatch(correlatedEvents)
	}

	private addToHistory(event: LifecycleEvent): void {
		this.eventHistory.unshift(event)
		
		// Maintain history size limit
		if (this.eventHistory.length > this.maxHistorySize) {
			this.eventHistory = this.eventHistory.slice(0, this.maxHistorySize)
		}
	}

	private processFilteredSubscriptions(event: LifecycleEvent): void {
		for (const subscription of this.subscriptions.values()) {
			if (subscription.eventType === event.type || subscription.eventType === '*') {
				if (!subscription.filter || subscription.filter(event.data)) {
					subscription.handler(event.data)
					
					if (subscription.once) {
						this.unsubscribe(subscription.id)
					}
				}
			}
		}
	}

	private matchesFilter(event: LifecycleEvent, filter: EventFilter): boolean {
		if (filter.eventType && event.type !== filter.eventType) {
			return false
		}
		
		if (filter.source && event.source !== filter.source) {
			return false
		}
		
		if (filter.timeRange) {
			if (event.timestamp < filter.timeRange.start || event.timestamp > filter.timeRange.end) {
				return false
			}
		}
		
		if (filter.dataFilter && !filter.dataFilter(event.data)) {
			return false
		}
		
		return true
	}

	private generateSubscriptionId(): string {
		return `sub_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
	}
}