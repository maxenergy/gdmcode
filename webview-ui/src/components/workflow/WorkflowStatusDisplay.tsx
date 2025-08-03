import React, { useState, useEffect, useMemo } from "react"
import { Progress } from "../ui/progress"
import { Badge } from "../ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "../ui/card"
import { Button } from "../ui/button"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "../ui/collapsible"
import { Tooltip, TooltipContent, TooltipTrigger } from "../ui/tooltip"
import { 
	ChevronDown, 
	ChevronRight, 
	Play, 
	Pause, 
	Square, 
	Clock, 
	CheckCircle, 
	XCircle, 
	AlertCircle,
	User,
	Bot,
	Zap
} from "lucide-react"
import { cn } from "../../lib/utils"
import { vscode } from "../../utils/vscode"

export interface WorkflowStep {
	id: string
	name: string
	description?: string
	status: 'pending' | 'running' | 'completed' | 'failed' | 'skipped'
	mode: 'orchestrator' | 'architect' | 'code' | 'debug' | 'ask' | 'custom'
	startTime?: Date
	endTime?: Date
	progress?: number
	error?: string
	outputs?: Record<string, any>
	dependencies?: string[]
	estimatedDuration?: number
}

export interface WorkflowState {
	id: string
	name: string
	description?: string
	status: 'idle' | 'running' | 'paused' | 'completed' | 'failed' | 'cancelled'
	currentStep?: string
	steps: WorkflowStep[]
	startTime?: Date
	endTime?: Date
	totalProgress: number
	metadata?: Record<string, any>
}

export interface WorkflowStatusDisplayProps {
	workflow?: WorkflowState
	onPause?: () => void
	onResume?: () => void
	onStop?: () => void
	onStepClick?: (stepId: string) => void
	className?: string
}

const statusIcons = {
	pending: Clock,
	running: Play,
	completed: CheckCircle,
	failed: XCircle,
	skipped: AlertCircle,
	paused: Pause,
	cancelled: Square,
	idle: Clock
}

const statusColors = {
	pending: "text-muted-foreground",
	running: "text-blue-500",
	completed: "text-green-500",
	failed: "text-red-500",
	skipped: "text-yellow-500",
	paused: "text-orange-500",
	cancelled: "text-gray-500",
	idle: "text-muted-foreground"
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

export const WorkflowStatusDisplay: React.FC<WorkflowStatusDisplayProps> = ({
	workflow,
	onPause,
	onResume,
	onStop,
	onStepClick,
	className
}) => {
	const [expandedSteps, setExpandedSteps] = useState<Set<string>>(new Set())
	const [lastUpdate, setLastUpdate] = useState<Date>(new Date())

	// Update timestamp periodically for duration calculations
	useEffect(() => {
		const interval = setInterval(() => {
			setLastUpdate(new Date())
		}, 1000)
		return () => clearInterval(interval)
	}, [])

	const toggleStepExpansion = (stepId: string) => {
		setExpandedSteps(prev => {
			const newSet = new Set(prev)
			if (newSet.has(stepId)) {
				newSet.delete(stepId)
			} else {
				newSet.add(stepId)
			}
			return newSet
		})
	}

	const formatDuration = (start?: Date, end?: Date) => {
		if (!start) return "—"
		const endTime = end || lastUpdate
		const duration = Math.floor((endTime.getTime() - start.getTime()) / 1000)
		
		if (duration < 60) return `${duration}s`
		if (duration < 3600) return `${Math.floor(duration / 60)}m ${duration % 60}s`
		return `${Math.floor(duration / 3600)}h ${Math.floor((duration % 3600) / 60)}m`
	}

	const getStepProgress = (step: WorkflowStep) => {
		if (step.progress !== undefined) return step.progress
		if (step.status === 'completed') return 100
		if (step.status === 'running') return 50
		return 0
	}

	const completedSteps = useMemo(() => 
		workflow?.steps.filter(step => step.status === 'completed').length || 0,
		[workflow?.steps]
	)

	const totalSteps = workflow?.steps.length || 0
	const overallProgress = totalSteps > 0 ? (completedSteps / totalSteps) * 100 : 0

	if (!workflow) {
		return (
			<Card className={cn("w-full", className)}>
				<CardContent className="p-6">
					<div className="text-center text-muted-foreground">
						<Clock className="h-8 w-8 mx-auto mb-2" />
						<p>No active workflow</p>
					</div>
				</CardContent>
			</Card>
		)
	}

	const StatusIcon = statusIcons[workflow.status]

	return (
		<Card className={cn("w-full", className)}>
			<CardHeader className="pb-3">
				<div className="flex items-center justify-between">
					<div className="flex items-center gap-3">
						<StatusIcon className={cn("h-5 w-5", statusColors[workflow.status])} />
						<div>
							<CardTitle className="text-lg">{workflow.name}</CardTitle>
							{workflow.description && (
								<p className="text-sm text-muted-foreground mt-1">
									{workflow.description}
								</p>
							)}
						</div>
					</div>
					<div className="flex items-center gap-2">
						{workflow.status === 'running' && onPause && (
							<Tooltip>
								<TooltipTrigger asChild>
									<Button
										variant="outline"
										size="sm"
										onClick={onPause}
									>
										<Pause className="h-4 w-4" />
									</Button>
								</TooltipTrigger>
								<TooltipContent>Pause workflow</TooltipContent>
							</Tooltip>
						)}
						{workflow.status === 'paused' && onResume && (
							<Tooltip>
								<TooltipTrigger asChild>
									<Button
										variant="outline"
										size="sm"
										onClick={onResume}
									>
										<Play className="h-4 w-4" />
									</Button>
								</TooltipTrigger>
								<TooltipContent>Resume workflow</TooltipContent>
							</Tooltip>
						)}
						{(workflow.status === 'running' || workflow.status === 'paused') && onStop && (
							<Tooltip>
								<TooltipTrigger asChild>
									<Button
										variant="outline"
										size="sm"
										onClick={onStop}
									>
										<Square className="h-4 w-4" />
									</Button>
								</TooltipTrigger>
								<TooltipContent>Stop workflow</TooltipContent>
							</Tooltip>
						)}
					</div>
				</div>

				{/* Overall Progress */}
				<div className="space-y-2">
					<div className="flex items-center justify-between text-sm">
						<span>Overall Progress</span>
						<span>{completedSteps}/{totalSteps} steps</span>
					</div>
					<Progress value={overallProgress} className="h-2" />
				</div>

				{/* Workflow Metadata */}
				<div className="flex items-center gap-4 text-sm text-muted-foreground">
					{workflow.startTime && (
						<span>Started: {formatDuration(workflow.startTime, workflow.endTime)}</span>
					)}
					<Badge variant="outline" className={statusColors[workflow.status]}>
						{workflow.status}
					</Badge>
				</div>
			</CardHeader>

			<CardContent className="pt-0">
				<div className="space-y-2">
					{workflow.steps.map((step, index) => {
						const StepStatusIcon = statusIcons[step.status]
						const ModeIcon = modeIcons[step.mode]
						const isExpanded = expandedSteps.has(step.id)
						const isCurrentStep = workflow.currentStep === step.id
						const stepProgress = getStepProgress(step)

						return (
							<div key={step.id} className={cn(
								"border rounded-lg p-3 transition-colors",
								isCurrentStep && "border-blue-500 bg-blue-50 dark:bg-blue-950/20"
							)}>
								<Collapsible>
									<CollapsibleTrigger
										className="w-full"
										onClick={() => toggleStepExpansion(step.id)}
									>
										<div className="flex items-center justify-between">
											<div className="flex items-center gap-3">
												<div className="flex items-center gap-2">
													{isExpanded ? (
														<ChevronDown className="h-4 w-4" />
													) : (
														<ChevronRight className="h-4 w-4" />
													)}
													<span className="text-sm font-medium text-muted-foreground">
														{index + 1}
													</span>
												</div>
												<StepStatusIcon className={cn("h-4 w-4", statusColors[step.status])} />
												<div className="text-left">
													<div className="font-medium">{step.name}</div>
													{step.description && (
														<div className="text-sm text-muted-foreground">
															{step.description}
														</div>
													)}
												</div>
											</div>
											<div className="flex items-center gap-2">
												<Badge 
													variant="secondary" 
													className={cn("text-xs", modeColors[step.mode])}
												>
													<ModeIcon className="h-3 w-3 mr-1" />
													{step.mode}
												</Badge>
												{step.startTime && (
													<span className="text-xs text-muted-foreground">
														{formatDuration(step.startTime, step.endTime)}
													</span>
												)}
											</div>
										</div>
									</CollapsibleTrigger>

									{/* Step Progress Bar */}
									{step.status === 'running' && (
										<div className="mt-2">
											<Progress value={stepProgress} className="h-1" />
										</div>
									)}

									<CollapsibleContent>
										<div className="mt-3 space-y-3 border-t pt-3">
											{/* Step Details */}
											<div className="grid grid-cols-2 gap-4 text-sm">
												<div>
													<span className="font-medium">Status:</span>
													<span className={cn("ml-2", statusColors[step.status])}>
														{step.status}
													</span>
												</div>
												<div>
													<span className="font-medium">Mode:</span>
													<span className="ml-2">{step.mode}</span>
												</div>
												{step.estimatedDuration && (
													<div>
														<span className="font-medium">Estimated:</span>
														<span className="ml-2">{step.estimatedDuration}s</span>
													</div>
												)}
												{step.progress !== undefined && (
													<div>
														<span className="font-medium">Progress:</span>
														<span className="ml-2">{step.progress}%</span>
													</div>
												)}
											</div>

											{/* Dependencies */}
											{step.dependencies && step.dependencies.length > 0 && (
												<div>
													<span className="font-medium text-sm">Dependencies:</span>
													<div className="flex flex-wrap gap-1 mt-1">
														{step.dependencies.map(dep => (
															<Badge key={dep} variant="outline" className="text-xs">
																{dep}
															</Badge>
														))}
													</div>
												</div>
											)}

											{/* Error Details */}
											{step.error && (
												<div className="bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-800 rounded p-2">
													<span className="font-medium text-sm text-red-800 dark:text-red-200">
														Error:
													</span>
													<p className="text-sm text-red-700 dark:text-red-300 mt-1">
														{step.error}
													</p>
												</div>
											)}

											{/* Outputs */}
											{step.outputs && Object.keys(step.outputs).length > 0 && (
												<div>
													<span className="font-medium text-sm">Outputs:</span>
													<div className="bg-gray-50 dark:bg-gray-900 rounded p-2 mt-1">
														<pre className="text-xs overflow-x-auto">
															{JSON.stringify(step.outputs, null, 2)}
														</pre>
													</div>
												</div>
											)}

											{/* Actions */}
											<div className="flex gap-2">
												{onStepClick && (
													<Button
														variant="outline"
														size="sm"
														onClick={() => onStepClick(step.id)}
													>
														View Details
													</Button>
												)}
												{step.status === 'failed' && (
													<Button
														variant="outline"
														size="sm"
														onClick={() => vscode.postMessage({
															type: "retryWorkflowStep",
															stepId: step.id
														})}
													>
														Retry
													</Button>
												)}
											</div>
										</div>
									</CollapsibleContent>
								</Collapsible>
							</div>
						)
					})}
				</div>
			</CardContent>
		</Card>
	)
}

export default WorkflowStatusDisplay