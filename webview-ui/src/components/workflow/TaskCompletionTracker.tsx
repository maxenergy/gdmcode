import React, { useState, useMemo } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "../ui/card"
import { Progress } from "../ui/progress"
import { Badge } from "../ui/badge"
import { Button } from "../ui/button"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "../ui/collapsible"
import { Tooltip, TooltipContent, TooltipTrigger } from "../ui/tooltip"
import { 
	CheckCircle, 
	XCircle, 
	Clock, 
	Play,
	ChevronDown, 
	ChevronRight,
	Target,
	Calendar,
	User,
	AlertTriangle,
	Filter,
	SortAsc,
	SortDesc
} from "lucide-react"
import { cn } from "../../lib/utils"

export interface Task {
	id: string
	title: string
	description?: string
	status: 'pending' | 'in_progress' | 'completed' | 'failed' | 'blocked'
	priority: 'low' | 'medium' | 'high' | 'critical'
	assignedMode?: 'orchestrator' | 'architect' | 'code' | 'debug' | 'ask' | 'custom'
	estimatedDuration?: number
	actualDuration?: number
	startTime?: Date
	endTime?: Date
	dueDate?: Date
	dependencies?: string[]
	subtasks?: Task[]
	tags?: string[]
	progress?: number
	blockedReason?: string
	metadata?: Record<string, any>
}

export interface TaskCompletionTrackerProps {
	tasks: Task[]
	onTaskClick?: (taskId: string) => void
	onTaskStatusChange?: (taskId: string, status: Task['status']) => void
	className?: string
	showFilters?: boolean
	showSubtasks?: boolean
}

const statusIcons = {
	pending: Clock,
	in_progress: Play,
	completed: CheckCircle,
	failed: XCircle,
	blocked: AlertTriangle
}

const statusColors = {
	pending: "text-muted-foreground bg-muted",
	in_progress: "text-blue-500 bg-blue-100 dark:bg-blue-900",
	completed: "text-green-500 bg-green-100 dark:bg-green-900",
	failed: "text-red-500 bg-red-100 dark:bg-red-900",
	blocked: "text-orange-500 bg-orange-100 dark:bg-orange-900"
}

const priorityColors = {
	low: "bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200",
	medium: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
	high: "bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200",
	critical: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200"
}

const modeColors = {
	orchestrator: "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200",
	architect: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
	code: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
	debug: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
	ask: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200",
	custom: "bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200"
}

type SortField = 'title' | 'status' | 'priority' | 'dueDate' | 'progress'
type SortDirection = 'asc' | 'desc'

export const TaskCompletionTracker: React.FC<TaskCompletionTrackerProps> = ({
	tasks,
	onTaskClick,
	onTaskStatusChange,
	className,
	showFilters = true,
	showSubtasks = true
}) => {
	const [expandedTasks, setExpandedTasks] = useState<Set<string>>(new Set())
	const [statusFilter, setStatusFilter] = useState<Task['status'] | 'all'>('all')
	const [priorityFilter, setPriorityFilter] = useState<Task['priority'] | 'all'>('all')
	const [sortField, setSortField] = useState<SortField>('priority')
	const [sortDirection, setSortDirection] = useState<SortDirection>('desc')

	const toggleTaskExpansion = (taskId: string) => {
		setExpandedTasks(prev => {
			const newSet = new Set(prev)
			if (newSet.has(taskId)) {
				newSet.delete(taskId)
			} else {
				newSet.add(taskId)
			}
			return newSet
		})
	}

	const filteredAndSortedTasks = useMemo(() => {
		let filtered = tasks.filter(task => {
			if (statusFilter !== 'all' && task.status !== statusFilter) return false
			if (priorityFilter !== 'all' && task.priority !== priorityFilter) return false
			return true
		})

		return filtered.sort((a, b) => {
			let aValue: any, bValue: any

			switch (sortField) {
				case 'title':
					aValue = a.title.toLowerCase()
					bValue = b.title.toLowerCase()
					break
				case 'status':
					aValue = a.status
					bValue = b.status
					break
				case 'priority':
					const priorityOrder = { critical: 4, high: 3, medium: 2, low: 1 }
					aValue = priorityOrder[a.priority]
					bValue = priorityOrder[b.priority]
					break
				case 'dueDate':
					aValue = a.dueDate?.getTime() || 0
					bValue = b.dueDate?.getTime() || 0
					break
				case 'progress':
					aValue = a.progress || 0
					bValue = b.progress || 0
					break
				default:
					return 0
			}

			if (aValue < bValue) return sortDirection === 'asc' ? -1 : 1
			if (aValue > bValue) return sortDirection === 'asc' ? 1 : -1
			return 0
		})
	}, [tasks, statusFilter, priorityFilter, sortField, sortDirection])

	const taskStats = useMemo(() => {
		const total = tasks.length
		const completed = tasks.filter(t => t.status === 'completed').length
		const inProgress = tasks.filter(t => t.status === 'in_progress').length
		const failed = tasks.filter(t => t.status === 'failed').length
		const blocked = tasks.filter(t => t.status === 'blocked').length
		const overdue = tasks.filter(t => 
			t.dueDate && t.dueDate < new Date() && t.status !== 'completed'
		).length

		return { total, completed, inProgress, failed, blocked, overdue }
	}, [tasks])

	const formatDuration = (duration?: number) => {
		if (!duration) return "—"
		if (duration < 60) return `${duration}s`
		if (duration < 3600) return `${Math.floor(duration / 60)}m`
		return `${Math.floor(duration / 3600)}h ${Math.floor((duration % 3600) / 60)}m`
	}

	const formatDate = (date?: Date) => {
		if (!date) return "—"
		return date.toLocaleDateString()
	}

	const isOverdue = (task: Task) => {
		return task.dueDate && task.dueDate < new Date() && task.status !== 'completed'
	}

	const TaskItem: React.FC<{ task: Task; level?: number }> = ({ task, level = 0 }) => {
		const StatusIcon = statusIcons[task.status]
		const isExpanded = expandedTasks.has(task.id)
		const hasSubtasks = showSubtasks && task.subtasks && task.subtasks.length > 0
		const overdue = isOverdue(task)

		return (
			<div className={cn(
				"border rounded-lg p-3 transition-colors",
				level > 0 && "ml-6 border-l-4 border-l-blue-200",
				overdue && "border-red-200 bg-red-50 dark:border-red-800 dark:bg-red-950/20"
			)}>
				<div className="flex items-center justify-between">
					<div className="flex items-center gap-3 flex-1">
						{hasSubtasks && (
							<Button
								variant="ghost"
								size="sm"
								onClick={() => toggleTaskExpansion(task.id)}
								className="p-0 h-auto"
							>
								{isExpanded ? (
									<ChevronDown className="h-4 w-4" />
								) : (
									<ChevronRight className="h-4 w-4" />
								)}
							</Button>
						)}
						
						<StatusIcon className={cn("h-4 w-4", statusColors[task.status])} />
						
						<div className="flex-1 min-w-0">
							<div className="flex items-center gap-2">
								<h4 
									className={cn(
										"font-medium cursor-pointer hover:underline",
										task.status === 'completed' && "line-through text-muted-foreground"
									)}
									onClick={() => onTaskClick?.(task.id)}
								>
									{task.title}
								</h4>
								{overdue && (
									<Tooltip>
										<TooltipTrigger>
											<AlertTriangle className="h-4 w-4 text-red-500" />
										</TooltipTrigger>
										<TooltipContent>Overdue</TooltipContent>
									</Tooltip>
								)}
							</div>
							{task.description && (
								<p className="text-sm text-muted-foreground mt-1">
									{task.description}
								</p>
							)}
						</div>
					</div>

					<div className="flex items-center gap-2">
						<Badge variant="outline" className={priorityColors[task.priority]}>
							{task.priority}
						</Badge>
						{task.assignedMode && (
							<Badge variant="secondary" className={modeColors[task.assignedMode]}>
								{task.assignedMode}
							</Badge>
						)}
						{task.dueDate && (
							<Tooltip>
								<TooltipTrigger>
									<div className="flex items-center gap-1 text-xs text-muted-foreground">
										<Calendar className="h-3 w-3" />
										{formatDate(task.dueDate)}
									</div>
								</TooltipTrigger>
								<TooltipContent>Due date</TooltipContent>
							</Tooltip>
						)}
					</div>
				</div>

				{/* Progress Bar */}
				{task.progress !== undefined && task.status === 'in_progress' && (
					<div className="mt-2">
						<div className="flex items-center justify-between text-xs mb-1">
							<span>Progress</span>
							<span>{task.progress}%</span>
						</div>
						<Progress value={task.progress} className="h-1" />
					</div>
				)}

				{/* Task Details */}
				{isExpanded && (
					<Collapsible open={isExpanded}>
						<CollapsibleContent>
							<div className="mt-3 space-y-3 border-t pt-3">
								{/* Timing Information */}
								<div className="grid grid-cols-2 gap-4 text-sm">
									{task.estimatedDuration && (
										<div>
											<span className="font-medium">Estimated:</span>
											<span className="ml-2">{formatDuration(task.estimatedDuration)}</span>
										</div>
									)}
									{task.actualDuration && (
										<div>
											<span className="font-medium">Actual:</span>
											<span className="ml-2">{formatDuration(task.actualDuration)}</span>
										</div>
									)}
									{task.startTime && (
										<div>
											<span className="font-medium">Started:</span>
											<span className="ml-2">{formatDate(task.startTime)}</span>
										</div>
									)}
									{task.endTime && (
										<div>
											<span className="font-medium">Completed:</span>
											<span className="ml-2">{formatDate(task.endTime)}</span>
										</div>
									)}
								</div>

								{/* Dependencies */}
								{task.dependencies && task.dependencies.length > 0 && (
									<div>
										<span className="font-medium text-sm">Dependencies:</span>
										<div className="flex flex-wrap gap-1 mt-1">
											{task.dependencies.map(dep => (
												<Badge key={dep} variant="outline" className="text-xs">
													{dep}
												</Badge>
											))}
										</div>
									</div>
								)}

								{/* Tags */}
								{task.tags && task.tags.length > 0 && (
									<div>
										<span className="font-medium text-sm">Tags:</span>
										<div className="flex flex-wrap gap-1 mt-1">
											{task.tags.map(tag => (
												<Badge key={tag} variant="secondary" className="text-xs">
													{tag}
												</Badge>
											))}
										</div>
									</div>
								)}

								{/* Blocked Reason */}
								{task.status === 'blocked' && task.blockedReason && (
									<div className="bg-orange-50 dark:bg-orange-950/20 border border-orange-200 dark:border-orange-800 rounded p-2">
										<span className="font-medium text-sm text-orange-800 dark:text-orange-200">
											Blocked:
										</span>
										<p className="text-sm text-orange-700 dark:text-orange-300 mt-1">
											{task.blockedReason}
										</p>
									</div>
								)}

								{/* Actions */}
								<div className="flex gap-2">
									{onTaskStatusChange && task.status !== 'completed' && (
										<Button
											variant="outline"
											size="sm"
											onClick={() => onTaskStatusChange(task.id, 'completed')}
										>
											Mark Complete
										</Button>
									)}
									{onTaskStatusChange && task.status === 'blocked' && (
										<Button
											variant="outline"
											size="sm"
											onClick={() => onTaskStatusChange(task.id, 'in_progress')}
										>
											Unblock
										</Button>
									)}
								</div>
							</div>
						</CollapsibleContent>
					</Collapsible>
				)}

				{/* Subtasks */}
				{hasSubtasks && isExpanded && (
					<div className="mt-3 space-y-2">
						{task.subtasks!.map(subtask => (
							<TaskItem key={subtask.id} task={subtask} level={level + 1} />
						))}
					</div>
				)}
			</div>
		)
	}

	return (
		<Card className={cn("w-full", className)}>
			<CardHeader>
				<div className="flex items-center justify-between">
					<CardTitle className="flex items-center gap-2">
						<Target className="h-5 w-5" />
						Task Completion Tracker
					</CardTitle>
					<div className="flex items-center gap-2 text-sm">
						<span>{taskStats.completed}/{taskStats.total} completed</span>
						<Progress 
							value={taskStats.total > 0 ? (taskStats.completed / taskStats.total) * 100 : 0} 
							className="w-20 h-2" 
						/>
					</div>
				</div>

				{/* Stats */}
				<div className="flex flex-wrap gap-2">
					<Badge variant="secondary">
						{taskStats.inProgress} in progress
					</Badge>
					{taskStats.failed > 0 && (
						<Badge variant="destructive">
							{taskStats.failed} failed
						</Badge>
					)}
					{taskStats.blocked > 0 && (
						<Badge variant="outline" className="border-orange-500 text-orange-700">
							{taskStats.blocked} blocked
						</Badge>
					)}
					{taskStats.overdue > 0 && (
						<Badge variant="destructive">
							{taskStats.overdue} overdue
						</Badge>
					)}
				</div>
			</CardHeader>

			<CardContent>
				{/* Filters and Sorting */}
				{showFilters && (
					<div className="flex flex-wrap items-center gap-4 mb-4 p-3 bg-muted rounded-lg">
						<div className="flex items-center gap-2">
							<Filter className="h-4 w-4" />
							<span className="text-sm font-medium">Filters:</span>
						</div>
						
						<select
							value={statusFilter}
							onChange={(e) => setStatusFilter(e.target.value as Task['status'] | 'all')}
							className="text-sm border rounded px-2 py-1"
						>
							<option value="all">All Status</option>
							<option value="pending">Pending</option>
							<option value="in_progress">In Progress</option>
							<option value="completed">Completed</option>
							<option value="failed">Failed</option>
							<option value="blocked">Blocked</option>
						</select>

						<select
							value={priorityFilter}
							onChange={(e) => setPriorityFilter(e.target.value as Task['priority'] | 'all')}
							className="text-sm border rounded px-2 py-1"
						>
							<option value="all">All Priority</option>
							<option value="critical">Critical</option>
							<option value="high">High</option>
							<option value="medium">Medium</option>
							<option value="low">Low</option>
						</select>

						<div className="flex items-center gap-2">
							<span className="text-sm">Sort by:</span>
							<select
								value={sortField}
								onChange={(e) => setSortField(e.target.value as SortField)}
								className="text-sm border rounded px-2 py-1"
							>
								<option value="priority">Priority</option>
								<option value="title">Title</option>
								<option value="status">Status</option>
								<option value="dueDate">Due Date</option>
								<option value="progress">Progress</option>
							</select>
							<Button
								variant="ghost"
								size="sm"
								onClick={() => setSortDirection(prev => prev === 'asc' ? 'desc' : 'asc')}
								className="p-1"
							>
								{sortDirection === 'asc' ? (
									<SortAsc className="h-4 w-4" />
								) : (
									<SortDesc className="h-4 w-4" />
								)}
							</Button>
						</div>
					</div>
				)}

				{/* Task List */}
				<div className="space-y-3">
					{filteredAndSortedTasks.length === 0 ? (
						<div className="text-center text-muted-foreground py-8">
							<Target className="h-8 w-8 mx-auto mb-2" />
							<p>No tasks match the current filters</p>
						</div>
					) : (
						filteredAndSortedTasks.map(task => (
							<TaskItem key={task.id} task={task} />
						))
					)}
				</div>
			</CardContent>
		</Card>
	)
}

export default TaskCompletionTracker