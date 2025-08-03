import React, { useMemo } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "../ui/card"
import { Badge } from "../ui/badge"
import { Tooltip, TooltipContent, TooltipTrigger } from "../ui/tooltip"
import { 
	Clock, 
	CheckCircle, 
	XCircle, 
	AlertCircle,
	Play,
	Pause,
	User,
	Bot,
	Zap
} from "lucide-react"
import { cn } from "../../lib/utils"

export interface TimelineEvent {
	id: string
	timestamp: Date
	type: 'step_started' | 'step_completed' | 'step_failed' | 'workflow_paused' | 'workflow_resumed' | 'error' | 'user_action'
	title: string
	description?: string
	stepId?: string
	mode?: 'orchestrator' | 'architect' | 'code' | 'debug' | 'ask' | 'custom'
	duration?: number
	metadata?: Record<string, any>
}

export interface WorkflowTimelineProps {
	events: TimelineEvent[]
	className?: string
	maxEvents?: number
}

const eventIcons = {
	step_started: Play,
	step_completed: CheckCircle,
	step_failed: XCircle,
	workflow_paused: Pause,
	workflow_resumed: Play,
	error: AlertCircle,
	user_action: User
}

const eventColors = {
	step_started: "text-blue-500 bg-blue-100 dark:bg-blue-900",
	step_completed: "text-green-500 bg-green-100 dark:bg-green-900",
	step_failed: "text-red-500 bg-red-100 dark:bg-red-900",
	workflow_paused: "text-orange-500 bg-orange-100 dark:bg-orange-900",
	workflow_resumed: "text-blue-500 bg-blue-100 dark:bg-blue-900",
	error: "text-red-500 bg-red-100 dark:bg-red-900",
	user_action: "text-purple-500 bg-purple-100 dark:bg-purple-900"
}

const modeIcons = {
	orchestrator: Zap,
	architect: User,
	code: Bot,
	debug: AlertCircle,
	ask: User,
	custom: Bot
}

const modeColors = {
	orchestrator: "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200",
	architect: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
	code: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
	debug: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
	ask: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200",
	custom: "bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200"
}

export const WorkflowTimeline: React.FC<WorkflowTimelineProps> = ({
	events,
	className,
	maxEvents = 50
}) => {
	const sortedEvents = useMemo(() => 
		events
			.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())
			.slice(0, maxEvents),
		[events, maxEvents]
	)

	const formatTime = (timestamp: Date) => {
		const now = new Date()
		const diff = now.getTime() - timestamp.getTime()
		
		if (diff < 60000) return "Just now"
		if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`
		if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`
		
		return timestamp.toLocaleDateString() + " " + timestamp.toLocaleTimeString([], { 
			hour: '2-digit', 
			minute: '2-digit' 
		})
	}

	const formatDuration = (duration?: number) => {
		if (!duration) return null
		if (duration < 60) return `${duration}s`
		if (duration < 3600) return `${Math.floor(duration / 60)}m ${duration % 60}s`
		return `${Math.floor(duration / 3600)}h ${Math.floor((duration % 3600) / 60)}m`
	}

	if (sortedEvents.length === 0) {
		return (
			<Card className={cn("w-full", className)}>
				<CardContent className="p-6">
					<div className="text-center text-muted-foreground">
						<Clock className="h-8 w-8 mx-auto mb-2" />
						<p>No workflow events</p>
					</div>
				</CardContent>
			</Card>
		)
	}

	return (
		<Card className={cn("w-full", className)}>
			<CardHeader>
				<CardTitle className="flex items-center gap-2">
					<Clock className="h-5 w-5" />
					Workflow Timeline
				</CardTitle>
			</CardHeader>
			<CardContent>
				<div className="space-y-4">
					{sortedEvents.map((event, index) => {
						const EventIcon = eventIcons[event.type]
						const ModeIcon = event.mode ? modeIcons[event.mode] : null
						const isLast = index === sortedEvents.length - 1

						return (
							<div key={event.id} className="relative">
								{/* Timeline Line */}
								{!isLast && (
									<div className="absolute left-6 top-12 w-0.5 h-8 bg-border" />
								)}

								<div className="flex items-start gap-3">
									{/* Event Icon */}
									<Tooltip>
										<TooltipTrigger asChild>
											<div className={cn(
												"flex items-center justify-center w-12 h-12 rounded-full border-2 border-background",
												eventColors[event.type]
											)}>
												<EventIcon className="h-5 w-5" />
											</div>
										</TooltipTrigger>
										<TooltipContent>
											{event.type.replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase())}
										</TooltipContent>
									</Tooltip>

									{/* Event Content */}
									<div className="flex-1 min-w-0">
										<div className="flex items-center justify-between">
											<div className="flex items-center gap-2">
												<h4 className="font-medium text-sm">{event.title}</h4>
												{event.mode && ModeIcon && (
													<Badge 
														variant="secondary" 
														className={cn("text-xs", modeColors[event.mode])}
													>
														<ModeIcon className="h-3 w-3 mr-1" />
														{event.mode}
													</Badge>
												)}
											</div>
											<div className="flex items-center gap-2 text-xs text-muted-foreground">
												{event.duration && (
													<span>{formatDuration(event.duration)}</span>
												)}
												<span>{formatTime(event.timestamp)}</span>
											</div>
										</div>

										{event.description && (
											<p className="text-sm text-muted-foreground mt-1">
												{event.description}
											</p>
										)}

										{/* Event Metadata */}
										{event.metadata && Object.keys(event.metadata).length > 0 && (
											<div className="mt-2 p-2 bg-muted rounded text-xs">
												{Object.entries(event.metadata).map(([key, value]) => (
													<div key={key} className="flex justify-between">
														<span className="font-medium">{key}:</span>
														<span>{String(value)}</span>
													</div>
												))}
											</div>
										)}
									</div>
								</div>
							</div>
						)
					})}
				</div>

				{events.length > maxEvents && (
					<div className="text-center mt-4 pt-4 border-t">
						<p className="text-sm text-muted-foreground">
							Showing {maxEvents} of {events.length} events
						</p>
					</div>
				)}
			</CardContent>
		</Card>
	)
}

export default WorkflowTimeline