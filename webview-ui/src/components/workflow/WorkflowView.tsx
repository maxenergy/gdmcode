import React, { useState, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "../ui/card"
import { Button } from "../ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../ui/tabs"
import { Badge } from "../ui/badge"
import { Tooltip, TooltipContent, TooltipTrigger } from "../ui/tooltip"
import { 
	ArrowLeft,
	Activity,
	Clock,
	Target,
	Bot,
	RefreshCw,
	Settings,
	Download,
	Share
} from "lucide-react"
import { cn } from "../../lib/utils"
import { vscode } from "../../utils/vscode"

import WorkflowStatusDisplay, { WorkflowState } from "./WorkflowStatusDisplay"
import WorkflowTimeline, { TimelineEvent } from "./WorkflowTimeline"
import ModeStatusIndicator, { ModeStatus } from "./ModeStatusIndicator"
import TaskCompletionTracker, { Task } from "./TaskCompletionTracker"
import WorkflowControlPanel, { WorkflowControlConfig } from "./WorkflowControlPanel"
import ModeSwitchingInterface, { ModeInfo, ModeSwitchRequest } from "./ModeSwitchingInterface"
import WorkflowParameterAdjustment, { WorkflowParameter } from "./WorkflowParameterAdjustment"
import WorkflowConfigurationView from "./WorkflowConfigurationView"

export interface WorkflowViewProps {
	onDone: () => void
	className?: string
}

export const WorkflowView: React.FC<WorkflowViewProps> = ({
	onDone,
	className
}) => {
	const [activeTab, setActiveTab] = useState<string>("overview")
	const [workflow, setWorkflow] = useState<WorkflowState | undefined>()
	const [timelineEvents, setTimelineEvents] = useState<TimelineEvent[]>([])
	const [modeStatuses, setModeStatuses] = useState<ModeStatus[]>([])
	const [tasks, setTasks] = useState<Task[]>([])
	const [modeInfos, setModeInfos] = useState<ModeInfo[]>([])
	const [workflowConfig, setWorkflowConfig] = useState<WorkflowControlConfig>({
		autoRetry: true,
		maxRetries: 3,
		retryDelay: 1000,
		pauseOnError: false,
		notifyOnCompletion: true,
		parallelExecution: false,
		maxParallelTasks: 2,
		timeoutMinutes: 30,
		priority: 'medium',
		mode: 'development'
	})
	const [workflowParameters, setWorkflowParameters] = useState<WorkflowParameter[]>([])
	const [showConfiguration, setShowConfiguration] = useState(false)
	const [isLoading, setIsLoading] = useState(true)
	const [lastRefresh, setLastRefresh] = useState<Date>(new Date())

	// Load workflow data
	useEffect(() => {
		loadWorkflowData()
		
		// Set up periodic refresh
		const interval = setInterval(() => {
			loadWorkflowData()
		}, 5000) // Refresh every 5 seconds

		return () => clearInterval(interval)
	}, [])

	const loadWorkflowData = async () => {
		try {
			setIsLoading(true)
			
			// Request workflow data from extension
			vscode.postMessage({ type: "getWorkflowStatus" })
			vscode.postMessage({ type: "getTimelineEvents" })
			vscode.postMessage({ type: "getModeStatuses" })
			vscode.postMessage({ type: "getTasks" })
			vscode.postMessage({ type: "getModeInfos" })
			vscode.postMessage({ type: "getWorkflowConfig" })
			vscode.postMessage({ type: "getWorkflowParameters" })
			
			setLastRefresh(new Date())
		} catch (error) {
			console.error("Failed to load workflow data:", error)
		} finally {
			setIsLoading(false)
		}
	}

	// Listen for messages from extension
	useEffect(() => {
		const handleMessage = (event: MessageEvent) => {
			const message = event.data
			
			switch (message.type) {
				case "workflowStatusUpdate":
					setWorkflow(message.workflow)
					break
				case "timelineEventsUpdate":
					setTimelineEvents(message.events)
					break
				case "modeStatusesUpdate":
					setModeStatuses(message.statuses)
					break
				case "tasksUpdate":
					setTasks(message.tasks)
					break
				case "modeInfosUpdate":
					setModeInfos(message.modeInfos)
					break
				case "workflowConfigUpdate":
					setWorkflowConfig(message.config)
					break
				case "workflowParametersUpdate":
					setWorkflowParameters(message.parameters)
					break
			}
		}

		window.addEventListener("message", handleMessage)
		return () => window.removeEventListener("message", handleMessage)
	}, [])

	const handleWorkflowPause = () => {
		vscode.postMessage({ type: "pauseWorkflow" })
	}

	const handleWorkflowResume = () => {
		vscode.postMessage({ type: "resumeWorkflow" })
	}

	const handleWorkflowStop = () => {
		vscode.postMessage({ type: "stopWorkflow" })
	}

	const handleStepClick = (stepId: string) => {
		vscode.postMessage({ type: "viewStepDetails", stepId })
	}

	const handleTaskClick = (taskId: string) => {
		vscode.postMessage({ type: "viewTaskDetails", taskId })
	}

	const handleTaskStatusChange = (taskId: string, status: Task['status']) => {
		vscode.postMessage({ type: "updateTaskStatus", taskId, status })
	}

	const handleExportWorkflow = () => {
		vscode.postMessage({ type: "exportWorkflowData" })
	}

	const handleShareWorkflow = () => {
		vscode.postMessage({ type: "shareWorkflow" })
	}

	const handleWorkflowStart = () => {
		vscode.postMessage({ type: "startWorkflow" })
	}

	const handleWorkflowSkip = () => {
		vscode.postMessage({ type: "skipCurrentStep" })
	}

	const handleWorkflowRestart = () => {
		vscode.postMessage({ type: "restartWorkflow" })
	}

	const handleStepJump = (stepId: string) => {
		vscode.postMessage({ type: "jumpToStep", stepId })
	}

	const handleConfigChange = (config: WorkflowControlConfig) => {
		setWorkflowConfig(config)
		vscode.postMessage({ type: "updateWorkflowConfig", config })
	}

	const handleModeSwitch = (request: ModeSwitchRequest) => {
		vscode.postMessage({ type: "switchMode", request })
	}

	const handleModeDelegate = (fromMode: string, toMode: string, task: string) => {
		vscode.postMessage({ type: "delegateTask", fromMode, toMode, task })
	}

	const handleModeConfiguration = (modeId: string, config: Record<string, any>) => {
		vscode.postMessage({ type: "configureModeSettings", modeId, config })
	}

	const handleParameterChange = (parameterId: string, value: any) => {
		setWorkflowParameters(prev => 
			prev.map(param => 
				param.id === parameterId ? { ...param, value } : param
			)
		)
	}

	const handleParametersSave = (parameters: Record<string, any>) => {
		vscode.postMessage({ type: "saveWorkflowParameters", parameters })
	}

	const handleParametersReset = () => {
		setWorkflowParameters(prev => 
			prev.map(param => ({ ...param, value: param.defaultValue }))
		)
		vscode.postMessage({ type: "resetWorkflowParameters" })
	}

	const getActiveMode = () => {
		return modeStatuses.find(mode => mode.status === 'running')?.mode
	}

	const getWorkflowStats = () => {
		const totalTasks = tasks.length
		const completedTasks = tasks.filter(t => t.status === 'completed').length
		const activeModes = modeStatuses.filter(m => m.status === 'running').length
		const recentEvents = timelineEvents.filter(e => 
			Date.now() - e.timestamp.getTime() < 3600000 // Last hour
		).length

		return { totalTasks, completedTasks, activeModes, recentEvents }
	}

	const stats = getWorkflowStats()

	// Show configuration view if requested
	if (showConfiguration) {
		return (
			<WorkflowConfigurationView
				onDone={() => setShowConfiguration(false)}
				className={className}
			/>
		)
	}

	return (
		<div className={cn("flex flex-col h-full", className)}>
			{/* Header */}
			<div className="flex items-center justify-between p-4 border-b">
				<div className="flex items-center gap-3">
					<Button variant="ghost" size="sm" onClick={onDone}>
						<ArrowLeft className="h-4 w-4" />
					</Button>
					<div>
						<h1 className="text-xl font-semibold">Workflow Dashboard</h1>
						<p className="text-sm text-muted-foreground">
							Monitor and control your development workflow
						</p>
					</div>
				</div>
				
				<div className="flex items-center gap-2">
					<Tooltip>
						<TooltipTrigger asChild>
							<Button
								variant="outline"
								size="sm"
								onClick={loadWorkflowData}
								disabled={isLoading}
							>
								<RefreshCw className={cn("h-4 w-4", isLoading && "animate-spin")} />
							</Button>
						</TooltipTrigger>
						<TooltipContent>Refresh data</TooltipContent>
					</Tooltip>
					
					<Tooltip>
						<TooltipTrigger asChild>
							<Button variant="outline" size="sm" onClick={handleExportWorkflow}>
								<Download className="h-4 w-4" />
							</Button>
						</TooltipTrigger>
						<TooltipContent>Export workflow data</TooltipContent>
					</Tooltip>
					
					<Tooltip>
						<TooltipTrigger asChild>
							<Button variant="outline" size="sm" onClick={handleShareWorkflow}>
								<Share className="h-4 w-4" />
							</Button>
						</TooltipTrigger>
						<TooltipContent>Share workflow</TooltipContent>
					</Tooltip>
					
					<Tooltip>
						<TooltipTrigger asChild>
							<Button variant="outline" size="sm" onClick={() => setShowConfiguration(true)}>
								<Settings className="h-4 w-4" />
							</Button>
						</TooltipTrigger>
						<TooltipContent>Configure workflow</TooltipContent>
					</Tooltip>
				</div>
			</div>

			{/* Quick Stats */}
			<div className="p-4 border-b">
				<div className="grid grid-cols-4 gap-4">
					<Card>
						<CardContent className="p-3">
							<div className="flex items-center justify-between">
								<div>
									<p className="text-sm text-muted-foreground">Tasks</p>
									<p className="text-lg font-semibold">
										{stats.completedTasks}/{stats.totalTasks}
									</p>
								</div>
								<Target className="h-5 w-5 text-muted-foreground" />
							</div>
						</CardContent>
					</Card>
					
					<Card>
						<CardContent className="p-3">
							<div className="flex items-center justify-between">
								<div>
									<p className="text-sm text-muted-foreground">Active Modes</p>
									<p className="text-lg font-semibold">{stats.activeModes}</p>
								</div>
								<Bot className="h-5 w-5 text-muted-foreground" />
							</div>
						</CardContent>
					</Card>
					
					<Card>
						<CardContent className="p-3">
							<div className="flex items-center justify-between">
								<div>
									<p className="text-sm text-muted-foreground">Recent Events</p>
									<p className="text-lg font-semibold">{stats.recentEvents}</p>
								</div>
								<Activity className="h-5 w-5 text-muted-foreground" />
							</div>
						</CardContent>
					</Card>
					
					<Card>
						<CardContent className="p-3">
							<div className="flex items-center justify-between">
								<div>
									<p className="text-sm text-muted-foreground">Last Update</p>
									<p className="text-sm font-medium">
										{lastRefresh.toLocaleTimeString([], { 
											hour: '2-digit', 
											minute: '2-digit' 
										})}
									</p>
								</div>
								<Clock className="h-5 w-5 text-muted-foreground" />
							</div>
						</CardContent>
					</Card>
				</div>
			</div>

			{/* Main Content */}
			<div className="flex-1 p-4">
				<Tabs value={activeTab} onValueChange={setActiveTab} className="h-full">
					<TabsList className="grid w-full grid-cols-6">
						<TabsTrigger value="overview" className="flex items-center gap-2">
							<Activity className="h-4 w-4" />
							Overview
						</TabsTrigger>
						<TabsTrigger value="control" className="flex items-center gap-2">
							<Settings className="h-4 w-4" />
							Control
						</TabsTrigger>
						<TabsTrigger value="timeline" className="flex items-center gap-2">
							<Clock className="h-4 w-4" />
							Timeline
						</TabsTrigger>
						<TabsTrigger value="modes" className="flex items-center gap-2">
							<Bot className="h-4 w-4" />
							Modes
						</TabsTrigger>
						<TabsTrigger value="tasks" className="flex items-center gap-2">
							<Target className="h-4 w-4" />
							Tasks
						</TabsTrigger>
						<TabsTrigger value="parameters" className="flex items-center gap-2">
							<Settings className="h-4 w-4" />
							Parameters
						</TabsTrigger>
					</TabsList>

					<TabsContent value="overview" className="mt-4 space-y-4">
						<div className="grid gap-4">
							{/* Workflow Status */}
							<WorkflowStatusDisplay
								workflow={workflow}
								onPause={handleWorkflowPause}
								onResume={handleWorkflowResume}
								onStop={handleWorkflowStop}
								onStepClick={handleStepClick}
							/>
							
							{/* Mode Status - Compact View */}
							<ModeStatusIndicator
								modes={modeStatuses}
								activeMode={getActiveMode()}
								compact={true}
							/>
						</div>
					</TabsContent>

					<TabsContent value="control" className="mt-4 space-y-4">
						<div className="grid gap-4">
							{/* Workflow Control Panel */}
							<WorkflowControlPanel
								workflowId={workflow?.id}
								status={workflow?.status || 'idle'}
								progress={workflow?.totalProgress || 0}
								currentStep={workflow?.currentStep}
								config={workflowConfig}
								onConfigChange={handleConfigChange}
								onStart={handleWorkflowStart}
								onPause={handleWorkflowPause}
								onResume={handleWorkflowResume}
								onStop={handleWorkflowStop}
								onSkip={handleWorkflowSkip}
								onRestart={handleWorkflowRestart}
								onStepJump={handleStepJump}
							/>
							
							{/* Mode Switching Interface */}
							<ModeSwitchingInterface
								modes={modeInfos}
								currentMode={getActiveMode()}
								onModeSwitch={handleModeSwitch}
								onModeDelegate={handleModeDelegate}
								onModeConfiguration={handleModeConfiguration}
							/>
						</div>
					</TabsContent>

					<TabsContent value="timeline" className="mt-4">
						<WorkflowTimeline
							events={timelineEvents}
							maxEvents={100}
						/>
					</TabsContent>

					<TabsContent value="modes" className="mt-4">
						<ModeStatusIndicator
							modes={modeStatuses}
							activeMode={getActiveMode()}
							compact={false}
						/>
					</TabsContent>

					<TabsContent value="tasks" className="mt-4">
						<TaskCompletionTracker
							tasks={tasks}
							onTaskClick={handleTaskClick}
							onTaskStatusChange={handleTaskStatusChange}
							showFilters={true}
							showSubtasks={true}
						/>
					</TabsContent>

					<TabsContent value="parameters" className="mt-4">
						<WorkflowParameterAdjustment
							parameters={workflowParameters}
							onParameterChange={handleParameterChange}
							onParametersSave={handleParametersSave}
							onParametersReset={handleParametersReset}
							showAdvanced={true}
						/>
					</TabsContent>
				</Tabs>
			</div>
		</div>
	)
}

export default WorkflowView