import React, { useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "../ui/card"
import { Button } from "../ui/button"
import { Badge } from "../ui/badge"
import { Progress } from "../ui/progress"
import { Slider } from "../ui/slider"
import { Switch } from "../ui/switch"
import { Label } from "../ui/label"
import { Input } from "../ui/input"
import { Textarea } from "../ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../ui/select"
import { Tooltip, TooltipContent, TooltipTrigger } from "../ui/tooltip"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "../ui/dialog"
import { Alert, AlertDescription } from "../ui/alert"
import { 
	Play, 
	Pause, 
	Square, 
	SkipForward,
	RotateCcw,
	Settings,
	Zap,
	AlertTriangle,
	CheckCircle,
	Clock,
	Target,
	Sliders,
	Save,
	X
} from "lucide-react"
import { cn } from "../../lib/utils"
import { vscode } from "../../utils/vscode"

export interface WorkflowControlConfig {
	autoRetry: boolean
	maxRetries: number
	retryDelay: number
	pauseOnError: boolean
	notifyOnCompletion: boolean
	parallelExecution: boolean
	maxParallelTasks: number
	timeoutMinutes: number
	priority: 'low' | 'medium' | 'high' | 'critical'
	mode: 'development' | 'production' | 'debug'
}

export interface WorkflowControlPanelProps {
	workflowId?: string
	status: 'idle' | 'running' | 'paused' | 'completed' | 'failed' | 'cancelled'
	progress: number
	currentStep?: string
	config: WorkflowControlConfig
	onConfigChange: (config: WorkflowControlConfig) => void
	onStart: () => void
	onPause: () => void
	onResume: () => void
	onStop: () => void
	onSkip: () => void
	onRestart: () => void
	onStepJump: (stepId: string) => void
	className?: string
	disabled?: boolean
}

const statusColors = {
	idle: "text-muted-foreground",
	running: "text-blue-500",
	paused: "text-orange-500",
	completed: "text-green-500",
	failed: "text-red-500",
	cancelled: "text-gray-500"
}

const statusIcons = {
	idle: Clock,
	running: Play,
	paused: Pause,
	completed: CheckCircle,
	failed: AlertTriangle,
	cancelled: Square
}

const priorityColors = {
	low: "bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200",
	medium: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
	high: "bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200",
	critical: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200"
}

export const WorkflowControlPanel: React.FC<WorkflowControlPanelProps> = ({
	workflowId,
	status,
	progress,
	currentStep,
	config,
	onConfigChange,
	onStart,
	onPause,
	onResume,
	onStop,
	onSkip,
	onRestart,
	onStepJump,
	className,
	disabled = false
}) => {
	const [showAdvancedControls, setShowAdvancedControls] = useState(false)
	const [showConfigDialog, setShowConfigDialog] = useState(false)
	const [tempConfig, setTempConfig] = useState<WorkflowControlConfig>(config)
	const [jumpToStep, setJumpToStep] = useState("")
	const [showJumpDialog, setShowJumpDialog] = useState(false)

	const StatusIcon = statusIcons[status]
	const canStart = status === 'idle' || status === 'failed' || status === 'cancelled'
	const canPause = status === 'running'
	const canResume = status === 'paused'
	const canStop = status === 'running' || status === 'paused'
	const canSkip = status === 'running' && currentStep
	const canRestart = status === 'completed' || status === 'failed' || status === 'cancelled'

	const handleConfigSave = () => {
		onConfigChange(tempConfig)
		setShowConfigDialog(false)
		vscode.postMessage({ 
			type: "updateWorkflowConfig", 
			workflowId, 
			config: tempConfig 
		})
	}

	const handleConfigReset = () => {
		setTempConfig(config)
	}

	const handleStepJump = () => {
		if (jumpToStep.trim()) {
			onStepJump(jumpToStep.trim())
			setJumpToStep("")
			setShowJumpDialog(false)
		}
	}

	const getStatusMessage = () => {
		switch (status) {
			case 'idle':
				return "Workflow is ready to start"
			case 'running':
				return currentStep ? `Running: ${currentStep}` : "Workflow is running"
			case 'paused':
				return "Workflow is paused"
			case 'completed':
				return "Workflow completed successfully"
			case 'failed':
				return "Workflow failed"
			case 'cancelled':
				return "Workflow was cancelled"
			default:
				return "Unknown status"
		}
	}

	return (
		<Card className={cn("w-full", className)}>
			<CardHeader>
				<div className="flex items-center justify-between">
					<CardTitle className="flex items-center gap-2">
						<Zap className="h-5 w-5" />
						Workflow Control
					</CardTitle>
					<div className="flex items-center gap-2">
						<Badge variant="outline" className={priorityColors[config.priority]}>
							{config.priority}
						</Badge>
						<Badge variant="outline" className={statusColors[status]}>
							<StatusIcon className="h-3 w-3 mr-1" />
							{status}
						</Badge>
					</div>
				</div>
			</CardHeader>

			<CardContent className="space-y-4">
				{/* Status and Progress */}
				<div className="space-y-2">
					<div className="flex items-center justify-between text-sm">
						<span>{getStatusMessage()}</span>
						<span>{Math.round(progress)}%</span>
					</div>
					<Progress value={progress} className="h-2" />
				</div>

				{/* Main Controls */}
				<div className="flex flex-wrap gap-2">
					{canStart && (
						<Tooltip>
							<TooltipTrigger asChild>
								<Button
									onClick={onStart}
									disabled={disabled}
									className="flex items-center gap-2"
								>
									<Play className="h-4 w-4" />
									Start
								</Button>
							</TooltipTrigger>
							<TooltipContent>Start the workflow</TooltipContent>
						</Tooltip>
					)}

					{canPause && (
						<Tooltip>
							<TooltipTrigger asChild>
								<Button
									variant="outline"
									onClick={onPause}
									disabled={disabled}
									className="flex items-center gap-2"
								>
									<Pause className="h-4 w-4" />
									Pause
								</Button>
							</TooltipTrigger>
							<TooltipContent>Pause the workflow</TooltipContent>
						</Tooltip>
					)}

					{canResume && (
						<Tooltip>
							<TooltipTrigger asChild>
								<Button
									onClick={onResume}
									disabled={disabled}
									className="flex items-center gap-2"
								>
									<Play className="h-4 w-4" />
									Resume
								</Button>
							</TooltipTrigger>
							<TooltipContent>Resume the workflow</TooltipContent>
						</Tooltip>
					)}

					{canStop && (
						<Tooltip>
							<TooltipTrigger asChild>
								<Button
									variant="destructive"
									onClick={onStop}
									disabled={disabled}
									className="flex items-center gap-2"
								>
									<Square className="h-4 w-4" />
									Stop
								</Button>
							</TooltipTrigger>
							<TooltipContent>Stop the workflow</TooltipContent>
						</Tooltip>
					)}

					{canRestart && (
						<Tooltip>
							<TooltipTrigger asChild>
								<Button
									variant="outline"
									onClick={onRestart}
									disabled={disabled}
									className="flex items-center gap-2"
								>
									<RotateCcw className="h-4 w-4" />
									Restart
								</Button>
							</TooltipTrigger>
							<TooltipContent>Restart the workflow from beginning</TooltipContent>
						</Tooltip>
					)}
				</div>

				{/* Advanced Controls Toggle */}
				<div className="flex items-center justify-between pt-2 border-t">
					<Label htmlFor="advanced-controls" className="text-sm font-medium">
						Advanced Controls
					</Label>
					<Switch
						id="advanced-controls"
						checked={showAdvancedControls}
						onCheckedChange={setShowAdvancedControls}
					/>
				</div>

				{/* Advanced Controls */}
				{showAdvancedControls && (
					<div className="space-y-4 pt-2 border-t">
						{/* Step Controls */}
						<div className="space-y-2">
							<Label className="text-sm font-medium">Step Controls</Label>
							<div className="flex gap-2">
								{canSkip && (
									<Tooltip>
										<TooltipTrigger asChild>
											<Button
												variant="outline"
												size="sm"
												onClick={onSkip}
												disabled={disabled}
												className="flex items-center gap-2"
											>
												<SkipForward className="h-4 w-4" />
												Skip Current
											</Button>
										</TooltipTrigger>
										<TooltipContent>Skip the current step</TooltipContent>
									</Tooltip>
								)}

								<Dialog open={showJumpDialog} onOpenChange={setShowJumpDialog}>
									<DialogTrigger asChild>
										<Button
											variant="outline"
											size="sm"
											disabled={disabled || status === 'idle'}
											className="flex items-center gap-2"
										>
											<Target className="h-4 w-4" />
											Jump to Step
										</Button>
									</DialogTrigger>
									<DialogContent>
										<DialogHeader>
											<DialogTitle>Jump to Step</DialogTitle>
										</DialogHeader>
										<div className="space-y-4">
											<div>
												<Label htmlFor="step-id">Step ID or Name</Label>
												<Input
													id="step-id"
													value={jumpToStep}
													onChange={(e) => setJumpToStep(e.target.value)}
													placeholder="Enter step ID or name"
												/>
											</div>
											<Alert>
												<AlertTriangle className="h-4 w-4" />
												<AlertDescription>
													Jumping to a step may skip important dependencies. 
													Use with caution.
												</AlertDescription>
											</Alert>
										</div>
										<DialogFooter>
											<Button
												variant="outline"
												onClick={() => setShowJumpDialog(false)}
											>
												Cancel
											</Button>
											<Button onClick={handleStepJump}>
												Jump
											</Button>
										</DialogFooter>
									</DialogContent>
								</Dialog>
							</div>
						</div>

						{/* Quick Settings */}
						<div className="space-y-3">
							<Label className="text-sm font-medium">Quick Settings</Label>
							
							<div className="grid grid-cols-2 gap-4">
								<div className="flex items-center justify-between">
									<Label htmlFor="auto-retry" className="text-sm">Auto Retry</Label>
									<Switch
										id="auto-retry"
										checked={config.autoRetry}
										onCheckedChange={(checked) => 
											onConfigChange({ ...config, autoRetry: checked })
										}
									/>
								</div>

								<div className="flex items-center justify-between">
									<Label htmlFor="pause-on-error" className="text-sm">Pause on Error</Label>
									<Switch
										id="pause-on-error"
										checked={config.pauseOnError}
										onCheckedChange={(checked) => 
											onConfigChange({ ...config, pauseOnError: checked })
										}
									/>
								</div>

								<div className="flex items-center justify-between">
									<Label htmlFor="parallel-execution" className="text-sm">Parallel Execution</Label>
									<Switch
										id="parallel-execution"
										checked={config.parallelExecution}
										onCheckedChange={(checked) => 
											onConfigChange({ ...config, parallelExecution: checked })
										}
									/>
								</div>

								<div className="flex items-center justify-between">
									<Label htmlFor="notify-completion" className="text-sm">Notify on Completion</Label>
									<Switch
										id="notify-completion"
										checked={config.notifyOnCompletion}
										onCheckedChange={(checked) => 
											onConfigChange({ ...config, notifyOnCompletion: checked })
										}
									/>
								</div>
							</div>

							{/* Priority Selector */}
							<div className="space-y-2">
								<Label className="text-sm">Priority</Label>
								<Select
									value={config.priority}
									onValueChange={(value: WorkflowControlConfig['priority']) =>
										onConfigChange({ ...config, priority: value })
									}
								>
									<SelectTrigger>
										<SelectValue />
									</SelectTrigger>
									<SelectContent>
										<SelectItem value="low">Low</SelectItem>
										<SelectItem value="medium">Medium</SelectItem>
										<SelectItem value="high">High</SelectItem>
										<SelectItem value="critical">Critical</SelectItem>
									</SelectContent>
								</Select>
							</div>

							{/* Timeout Slider */}
							<div className="space-y-2">
								<div className="flex items-center justify-between">
									<Label className="text-sm">Timeout (minutes)</Label>
									<span className="text-sm text-muted-foreground">
										{config.timeoutMinutes}
									</span>
								</div>
								<Slider
									value={[config.timeoutMinutes]}
									onValueChange={([value]) => 
										onConfigChange({ ...config, timeoutMinutes: value })
									}
									max={120}
									min={5}
									step={5}
									className="w-full"
								/>
							</div>
						</div>

						{/* Configuration Dialog */}
						<div className="flex justify-end">
							<Dialog open={showConfigDialog} onOpenChange={setShowConfigDialog}>
								<DialogTrigger asChild>
									<Button variant="outline" size="sm" className="flex items-center gap-2">
										<Settings className="h-4 w-4" />
										Advanced Config
									</Button>
								</DialogTrigger>
								<DialogContent className="max-w-2xl">
									<DialogHeader>
										<DialogTitle>Advanced Workflow Configuration</DialogTitle>
									</DialogHeader>
									<div className="space-y-4 max-h-96 overflow-y-auto">
										{/* Retry Configuration */}
										<div className="space-y-3">
											<Label className="text-sm font-medium">Retry Configuration</Label>
											<div className="grid grid-cols-2 gap-4">
												<div>
													<Label htmlFor="max-retries" className="text-sm">Max Retries</Label>
													<Input
														id="max-retries"
														type="number"
														value={tempConfig.maxRetries}
														onChange={(e) => setTempConfig({
															...tempConfig,
															maxRetries: parseInt(e.target.value) || 0
														})}
														min="0"
														max="10"
													/>
												</div>
												<div>
													<Label htmlFor="retry-delay" className="text-sm">Retry Delay (ms)</Label>
													<Input
														id="retry-delay"
														type="number"
														value={tempConfig.retryDelay}
														onChange={(e) => setTempConfig({
															...tempConfig,
															retryDelay: parseInt(e.target.value) || 0
														})}
														min="0"
														step="1000"
													/>
												</div>
											</div>
										</div>

										{/* Parallel Execution */}
										<div className="space-y-3">
											<Label className="text-sm font-medium">Parallel Execution</Label>
											<div>
												<Label htmlFor="max-parallel" className="text-sm">Max Parallel Tasks</Label>
												<Input
													id="max-parallel"
													type="number"
													value={tempConfig.maxParallelTasks}
													onChange={(e) => setTempConfig({
														...tempConfig,
														maxParallelTasks: parseInt(e.target.value) || 1
													})}
													min="1"
													max="10"
													disabled={!tempConfig.parallelExecution}
												/>
											</div>
										</div>

										{/* Mode Selection */}
										<div className="space-y-2">
											<Label className="text-sm font-medium">Execution Mode</Label>
											<Select
												value={tempConfig.mode}
												onValueChange={(value: WorkflowControlConfig['mode']) =>
													setTempConfig({ ...tempConfig, mode: value })
												}
											>
												<SelectTrigger>
													<SelectValue />
												</SelectTrigger>
												<SelectContent>
													<SelectItem value="development">Development</SelectItem>
													<SelectItem value="production">Production</SelectItem>
													<SelectItem value="debug">Debug</SelectItem>
												</SelectContent>
											</Select>
										</div>

										{/* Additional Settings */}
										<div className="space-y-3">
											<Label className="text-sm font-medium">Additional Settings</Label>
											<div className="space-y-2">
												<div className="flex items-center justify-between">
													<Label htmlFor="temp-auto-retry" className="text-sm">Auto Retry on Failure</Label>
													<Switch
														id="temp-auto-retry"
														checked={tempConfig.autoRetry}
														onCheckedChange={(checked) => 
															setTempConfig({ ...tempConfig, autoRetry: checked })
														}
													/>
												</div>
												<div className="flex items-center justify-between">
													<Label htmlFor="temp-pause-error" className="text-sm">Pause on Error</Label>
													<Switch
														id="temp-pause-error"
														checked={tempConfig.pauseOnError}
														onCheckedChange={(checked) => 
															setTempConfig({ ...tempConfig, pauseOnError: checked })
														}
													/>
												</div>
												<div className="flex items-center justify-between">
													<Label htmlFor="temp-notify" className="text-sm">Notify on Completion</Label>
													<Switch
														id="temp-notify"
														checked={tempConfig.notifyOnCompletion}
														onCheckedChange={(checked) => 
															setTempConfig({ ...tempConfig, notifyOnCompletion: checked })
														}
													/>
												</div>
												<div className="flex items-center justify-between">
													<Label htmlFor="temp-parallel" className="text-sm">Enable Parallel Execution</Label>
													<Switch
														id="temp-parallel"
														checked={tempConfig.parallelExecution}
														onCheckedChange={(checked) => 
															setTempConfig({ ...tempConfig, parallelExecution: checked })
														}
													/>
												</div>
											</div>
										</div>
									</div>
									<DialogFooter>
										<Button variant="outline" onClick={handleConfigReset}>
											Reset
										</Button>
										<Button variant="outline" onClick={() => setShowConfigDialog(false)}>
											Cancel
										</Button>
										<Button onClick={handleConfigSave}>
											<Save className="h-4 w-4 mr-2" />
											Save
										</Button>
									</DialogFooter>
								</DialogContent>
							</Dialog>
						</div>
					</div>
				)}
			</CardContent>
		</Card>
	)
}

export default WorkflowControlPanel