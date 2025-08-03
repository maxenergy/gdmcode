import React from "react"
import { Badge } from "../ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "../ui/card"
import { Progress } from "../ui/progress"
import { Tooltip, TooltipContent, TooltipTrigger } from "../ui/tooltip"
import { 
	User,
	Bot,
	Zap,
	AlertCircle,
	Clock,
	Play,
	Pause,
	CheckCircle,
	XCircle,
	Square
} from "lucide-react"
import { cn } from "../../lib/utils"

export interface ModeStatus {
	mode: 'orchestrator' | 'architect' | 'code' | 'debug' | 'ask' | 'custom'
	status: 'idle' | 'running' | 'paused' | 'completed' | 'failed' | 'waiting'
	currentTask?: string
	progress?: number
	startTime?: Date
	estimatedCompletion?: Date
	lastActivity?: Date
	metadata?: Record<string, any>
}

export interface ModeStatusIndicatorProps {
	modes: ModeStatus[]
	activeMode?: string
	className?: string
	compact?: boolean
}

const modeIcons = {
	orchestrator: Zap,
	architect: User,
	code: Bot,
	debug: AlertCircle,
	ask: User,
	custom: Bot
}

const modeLabels = {
	orchestrator: "Orchestrator",
	architect: "Architect",
	code: "Code",
	debug: "Debug",
	ask: "Ask",
	custom: "Custom"
}

const modeDescriptions = {
	orchestrator: "Coordinates workflow and manages task delegation",
	architect: "Plans and designs system architecture",
	code: "Implements features and writes code",
	debug: "Investigates and fixes issues",
	ask: "Provides information and consultation",
	custom: "Custom mode functionality"
}

const statusIcons = {
	idle: Clock,
	running: Play,
	paused: Pause,
	completed: CheckCircle,
	failed: XCircle,
	waiting: Clock
}

const statusColors = {
	idle: "text-muted-foreground bg-muted",
	running: "text-blue-500 bg-blue-100 dark:bg-blue-900",
	paused: "text-orange-500 bg-orange-100 dark:bg-orange-900",
	completed: "text-green-500 bg-green-100 dark:bg-green-900",
	failed: "text-red-500 bg-red-100 dark:bg-red-900",
	waiting: "text-yellow-500 bg-yellow-100 dark:bg-yellow-900"
}

const modeColors = {
	orchestrator: "border-purple-200 bg-purple-50 dark:border-purple-800 dark:bg-purple-950/20",
	architect: "border-blue-200 bg-blue-50 dark:border-blue-800 dark:bg-blue-950/20",
	code: "border-green-200 bg-green-50 dark:border-green-800 dark:bg-green-950/20",
	debug: "border-red-200 bg-red-50 dark:border-red-800 dark:bg-red-950/20",
	ask: "border-yellow-200 bg-yellow-50 dark:border-yellow-800 dark:bg-yellow-950/20",
	custom: "border-gray-200 bg-gray-50 dark:border-gray-800 dark:bg-gray-950/20"
}

export const ModeStatusIndicator: React.FC<ModeStatusIndicatorProps> = ({
	modes,
	activeMode,
	className,
	compact = false
}) => {
	const formatTime = (date?: Date) => {
		if (!date) return "—"
		return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
	}

	const formatDuration = (start?: Date) => {
		if (!start) return "—"
		const duration = Math.floor((Date.now() - start.getTime()) / 1000)
		if (duration < 60) return `${duration}s`
		if (duration < 3600) return `${Math.floor(duration / 60)}m`
		return `${Math.floor(duration / 3600)}h ${Math.floor((duration % 3600) / 60)}m`
	}

	if (compact) {
		return (
			<div className={cn("flex flex-wrap gap-2", className)}>
				{modes.map((modeStatus) => {
					const ModeIcon = modeIcons[modeStatus.mode]
					const StatusIcon = statusIcons[modeStatus.status]
					const isActive = activeMode === modeStatus.mode

					return (
						<Tooltip key={modeStatus.mode}>
							<TooltipTrigger asChild>
								<div className={cn(
									"flex items-center gap-2 px-3 py-2 rounded-lg border transition-colors",
									modeColors[modeStatus.mode],
									isActive && "ring-2 ring-blue-500 ring-offset-2"
								)}>
									<ModeIcon className="h-4 w-4" />
									<div className={cn(
										"w-2 h-2 rounded-full",
										statusColors[modeStatus.status]
									)} />
									<span className="text-sm font-medium">
										{modeLabels[modeStatus.mode]}
									</span>
									{modeStatus.progress !== undefined && (
										<div className="w-8">
											<Progress value={modeStatus.progress} className="h-1" />
										</div>
									)}
								</div>
							</TooltipTrigger>
							<TooltipContent>
								<div className="space-y-1">
									<div className="font-medium">{modeLabels[modeStatus.mode]}</div>
									<div className="text-sm">{modeDescriptions[modeStatus.mode]}</div>
									<div className="text-sm">Status: {modeStatus.status}</div>
									{modeStatus.currentTask && (
										<div className="text-sm">Task: {modeStatus.currentTask}</div>
									)}
									{modeStatus.startTime && (
										<div className="text-sm">Running: {formatDuration(modeStatus.startTime)}</div>
									)}
								</div>
							</TooltipContent>
						</Tooltip>
					)
				})}
			</div>
		)
	}

	return (
		<Card className={cn("w-full", className)}>
			<CardHeader>
				<CardTitle className="flex items-center gap-2">
					<Bot className="h-5 w-5" />
					Mode Status
				</CardTitle>
			</CardHeader>
			<CardContent>
				<div className="grid gap-4">
					{modes.map((modeStatus) => {
						const ModeIcon = modeIcons[modeStatus.mode]
						const StatusIcon = statusIcons[modeStatus.status]
						const isActive = activeMode === modeStatus.mode

						return (
							<div
								key={modeStatus.mode}
								className={cn(
									"p-4 rounded-lg border transition-colors",
									modeColors[modeStatus.mode],
									isActive && "ring-2 ring-blue-500 ring-offset-2"
								)}
							>
								<div className="flex items-center justify-between mb-3">
									<div className="flex items-center gap-3">
										<ModeIcon className="h-5 w-5" />
										<div>
											<h3 className="font-medium">{modeLabels[modeStatus.mode]}</h3>
											<p className="text-sm text-muted-foreground">
												{modeDescriptions[modeStatus.mode]}
											</p>
										</div>
									</div>
									<div className="flex items-center gap-2">
										<Badge 
											variant="secondary" 
											className={cn("text-xs", statusColors[modeStatus.status])}
										>
											<StatusIcon className="h-3 w-3 mr-1" />
											{modeStatus.status}
										</Badge>
										{isActive && (
											<Badge variant="default" className="text-xs">
												Active
											</Badge>
										)}
									</div>
								</div>

								{/* Current Task */}
								{modeStatus.currentTask && (
									<div className="mb-3">
										<span className="text-sm font-medium">Current Task:</span>
										<p className="text-sm text-muted-foreground mt-1">
											{modeStatus.currentTask}
										</p>
									</div>
								)}

								{/* Progress */}
								{modeStatus.progress !== undefined && (
									<div className="mb-3">
										<div className="flex items-center justify-between text-sm mb-1">
											<span>Progress</span>
											<span>{modeStatus.progress}%</span>
										</div>
										<Progress value={modeStatus.progress} className="h-2" />
									</div>
								)}

								{/* Timing Information */}
								<div className="grid grid-cols-2 gap-4 text-sm">
									{modeStatus.startTime && (
										<div>
											<span className="font-medium">Started:</span>
											<span className="ml-2">{formatTime(modeStatus.startTime)}</span>
										</div>
									)}
									{modeStatus.estimatedCompletion && (
										<div>
											<span className="font-medium">ETA:</span>
											<span className="ml-2">{formatTime(modeStatus.estimatedCompletion)}</span>
										</div>
									)}
									{modeStatus.startTime && modeStatus.status === 'running' && (
										<div>
											<span className="font-medium">Duration:</span>
											<span className="ml-2">{formatDuration(modeStatus.startTime)}</span>
										</div>
									)}
									{modeStatus.lastActivity && (
										<div>
											<span className="font-medium">Last Activity:</span>
											<span className="ml-2">{formatTime(modeStatus.lastActivity)}</span>
										</div>
									)}
								</div>

								{/* Metadata */}
								{modeStatus.metadata && Object.keys(modeStatus.metadata).length > 0 && (
									<div className="mt-3 pt-3 border-t">
										<span className="text-sm font-medium">Details:</span>
										<div className="grid grid-cols-2 gap-2 mt-1 text-sm">
											{Object.entries(modeStatus.metadata).map(([key, value]) => (
												<div key={key}>
													<span className="font-medium">{key}:</span>
													<span className="ml-2 text-muted-foreground">
														{String(value)}
													</span>
												</div>
											))}
										</div>
									</div>
								)}
							</div>
						)
					})}
				</div>
			</CardContent>
		</Card>
	)
}

export default ModeStatusIndicator