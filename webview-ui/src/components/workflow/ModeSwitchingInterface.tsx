import React, { useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "../ui/card"
import { Button } from "../ui/button"
import { Badge } from "../ui/badge"
import { Input } from "../ui/input"
import { Label } from "../ui/label"
import { Textarea } from "../ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../ui/select"
import { Tooltip, TooltipContent, TooltipTrigger } from "../ui/tooltip"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "../ui/dialog"
import { Alert, AlertDescription } from "../ui/alert"
import { 
	User,
	Bot,
	Zap,
	AlertCircle,
	ArrowRight,
	Settings,
	Play,
	Pause,
	Clock,
	CheckCircle,
	XCircle,
	RefreshCw,
	MessageSquare,
	Code,
	Search,
	Wrench
} from "lucide-react"
import { cn } from "../../lib/utils"
import { vscode } from "../../utils/vscode"

export interface ModeInfo {
	id: 'orchestrator' | 'architect' | 'code' | 'debug' | 'ask' | 'custom'
	name: string
	description: string
	status: 'idle' | 'running' | 'paused' | 'completed' | 'failed' | 'waiting'
	currentTask?: string
	capabilities: string[]
	estimatedTime?: number
	lastUsed?: Date
	successRate?: number
	isAvailable: boolean
	metadata?: Record<string, any>
}

export interface ModeSwitchRequest {
	fromMode: string
	toMode: string
	reason: string
	context?: Record<string, any>
	preserveState?: boolean
	priority: 'low' | 'medium' | 'high' | 'urgent'
}

export interface ModeSwitchingInterfaceProps {
	modes: ModeInfo[]
	currentMode?: string
	onModeSwitch: (request: ModeSwitchRequest) => void
	onModeDelegate: (fromMode: string, toMode: string, task: string) => void
	onModeConfiguration: (modeId: string, config: Record<string, any>) => void
	className?: string
	disabled?: boolean
}

const modeIcons = {
	orchestrator: Zap,
	architect: User,
	code: Code,
	debug: Wrench,
	ask: MessageSquare,
	custom: Bot
}

const modeColors = {
	orchestrator: "border-purple-200 bg-purple-50 dark:border-purple-800 dark:bg-purple-950/20",
	architect: "border-blue-200 bg-blue-50 dark:border-blue-800 dark:bg-blue-950/20",
	code: "border-green-200 bg-green-50 dark:border-green-800 dark:bg-green-950/20",
	debug: "border-red-200 bg-red-50 dark:border-red-800 dark:bg-red-950/20",
	ask: "border-yellow-200 bg-yellow-50 dark:border-yellow-800 dark:bg-yellow-950/20",
	custom: "border-gray-200 bg-gray-50 dark:border-gray-800 dark:bg-gray-950/20"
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
	idle: "text-muted-foreground",
	running: "text-blue-500",
	paused: "text-orange-500",
	completed: "text-green-500",
	failed: "text-red-500",
	waiting: "text-yellow-500"
}

const priorityColors = {
	low: "bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200",
	medium: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
	high: "bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200",
	urgent: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200"
}

export const ModeSwitchingInterface: React.FC<ModeSwitchingInterfaceProps> = ({
	modes,
	currentMode,
	onModeSwitch,
	onModeDelegate,
	onModeConfiguration,
	className,
	disabled = false
}) => {
	const [showSwitchDialog, setShowSwitchDialog] = useState(false)
	const [showDelegateDialog, setShowDelegateDialog] = useState(false)
	const [selectedMode, setSelectedMode] = useState<string>("")
	const [switchReason, setSwitchReason] = useState("")
	const [switchPriority, setSwitchPriority] = useState<ModeSwitchRequest['priority']>('medium')
	const [preserveState, setPreserveState] = useState(true)
	const [delegateTask, setDelegateTask] = useState("")
	const [delegateToMode, setDelegateToMode] = useState("")

	const currentModeInfo = modes.find(m => m.id === currentMode)
	const availableModes = modes.filter(m => m.isAvailable && m.id !== currentMode)

	const handleModeSwitch = () => {
		if (!selectedMode || !switchReason.trim()) return

		const request: ModeSwitchRequest = {
			fromMode: currentMode || 'none',
			toMode: selectedMode,
			reason: switchReason.trim(),
			preserveState,
			priority: switchPriority,
			context: {
				timestamp: new Date().toISOString(),
				userInitiated: true
			}
		}

		onModeSwitch(request)
		setShowSwitchDialog(false)
		resetSwitchForm()
	}

	const handleModeDelegate = () => {
		if (!delegateToMode || !delegateTask.trim()) return

		onModeDelegate(currentMode || 'none', delegateToMode, delegateTask.trim())
		setShowDelegateDialog(false)
		resetDelegateForm()
	}

	const resetSwitchForm = () => {
		setSelectedMode("")
		setSwitchReason("")
		setSwitchPriority('medium')
		setPreserveState(true)
	}

	const resetDelegateForm = () => {
		setDelegateToMode("")
		setDelegateTask("")
	}

	const formatLastUsed = (date?: Date) => {
		if (!date) return "Never"
		const now = new Date()
		const diff = now.getTime() - date.getTime()
		
		if (diff < 60000) return "Just now"
		if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`
		if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`
		return date.toLocaleDateString()
	}

	const formatEstimatedTime = (minutes?: number) => {
		if (!minutes) return "Unknown"
		if (minutes < 60) return `${minutes}m`
		return `${Math.floor(minutes / 60)}h ${minutes % 60}m`
	}

	const ModeCard: React.FC<{ mode: ModeInfo; isCurrent?: boolean }> = ({ mode, isCurrent = false }) => {
		const ModeIcon = modeIcons[mode.id]
		const StatusIcon = statusIcons[mode.status]

		return (
			<div className={cn(
				"p-4 rounded-lg border transition-all cursor-pointer hover:shadow-md",
				modeColors[mode.id],
				isCurrent && "ring-2 ring-blue-500 ring-offset-2",
				!mode.isAvailable && "opacity-50 cursor-not-allowed"
			)}>
				<div className="flex items-start justify-between mb-3">
					<div className="flex items-center gap-3">
						<ModeIcon className="h-6 w-6" />
						<div>
							<h3 className="font-medium flex items-center gap-2">
								{mode.name}
								{isCurrent && (
									<Badge variant="default" className="text-xs">
										Current
									</Badge>
								)}
							</h3>
							<p className="text-sm text-muted-foreground mt-1">
								{mode.description}
							</p>
						</div>
					</div>
					<div className="flex items-center gap-2">
						<Badge variant="outline" className={cn("text-xs", statusColors[mode.status])}>
							<StatusIcon className="h-3 w-3 mr-1" />
							{mode.status}
						</Badge>
						{mode.successRate !== undefined && (
							<Tooltip>
								<TooltipTrigger>
									<Badge variant="secondary" className="text-xs">
										{mode.successRate}%
									</Badge>
								</TooltipTrigger>
								<TooltipContent>Success rate</TooltipContent>
							</Tooltip>
						)}
					</div>
				</div>

				{/* Current Task */}
				{mode.currentTask && (
					<div className="mb-3 p-2 bg-background/50 rounded text-sm">
						<span className="font-medium">Current Task:</span>
						<p className="text-muted-foreground mt-1">{mode.currentTask}</p>
					</div>
				)}

				{/* Capabilities */}
				<div className="mb-3">
					<span className="text-sm font-medium">Capabilities:</span>
					<div className="flex flex-wrap gap-1 mt-1">
						{mode.capabilities.slice(0, 3).map(capability => (
							<Badge key={capability} variant="secondary" className="text-xs">
								{capability}
							</Badge>
						))}
						{mode.capabilities.length > 3 && (
							<Tooltip>
								<TooltipTrigger>
									<Badge variant="secondary" className="text-xs">
										+{mode.capabilities.length - 3} more
									</Badge>
								</TooltipTrigger>
								<TooltipContent>
									<div className="space-y-1">
										{mode.capabilities.slice(3).map(capability => (
											<div key={capability} className="text-xs">{capability}</div>
										))}
									</div>
								</TooltipContent>
							</Tooltip>
						)}
					</div>
				</div>

				{/* Metadata */}
				<div className="flex items-center justify-between text-xs text-muted-foreground">
					<span>Last used: {formatLastUsed(mode.lastUsed)}</span>
					{mode.estimatedTime && (
						<span>Est. time: {formatEstimatedTime(mode.estimatedTime)}</span>
					)}
				</div>

				{/* Actions */}
				{!isCurrent && mode.isAvailable && (
					<div className="flex gap-2 mt-3 pt-3 border-t">
						<Button
							size="sm"
							onClick={() => {
								setSelectedMode(mode.id)
								setShowSwitchDialog(true)
							}}
							disabled={disabled}
							className="flex-1"
						>
							<ArrowRight className="h-3 w-3 mr-1" />
							Switch
						</Button>
						<Button
							variant="outline"
							size="sm"
							onClick={() => {
								setDelegateToMode(mode.id)
								setShowDelegateDialog(true)
							}}
							disabled={disabled}
						>
							Delegate
						</Button>
						<Tooltip>
							<TooltipTrigger asChild>
								<Button
									variant="outline"
									size="sm"
									onClick={() => onModeConfiguration(mode.id, {})}
									disabled={disabled}
								>
									<Settings className="h-3 w-3" />
								</Button>
							</TooltipTrigger>
							<TooltipContent>Configure mode</TooltipContent>
						</Tooltip>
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
						<RefreshCw className="h-5 w-5" />
						Mode Switching
					</CardTitle>
					{currentModeInfo && (
						<div className="flex items-center gap-2">
							<span className="text-sm text-muted-foreground">Current:</span>
							<Badge variant="default">{currentModeInfo.name}</Badge>
						</div>
					)}
				</div>
			</CardHeader>

			<CardContent className="space-y-4">
				{/* Current Mode */}
				{currentModeInfo && (
					<div>
						<Label className="text-sm font-medium mb-2 block">Current Mode</Label>
						<ModeCard mode={currentModeInfo} isCurrent={true} />
					</div>
				)}

				{/* Available Modes */}
				<div>
					<Label className="text-sm font-medium mb-2 block">Available Modes</Label>
					{availableModes.length === 0 ? (
						<div className="text-center text-muted-foreground py-8">
							<Bot className="h-8 w-8 mx-auto mb-2" />
							<p>No other modes available</p>
						</div>
					) : (
						<div className="grid gap-3">
							{availableModes.map(mode => (
								<ModeCard key={mode.id} mode={mode} />
							))}
						</div>
					)}
				</div>

				{/* Mode Switch Dialog */}
				<Dialog open={showSwitchDialog} onOpenChange={setShowSwitchDialog}>
					<DialogContent>
						<DialogHeader>
							<DialogTitle>Switch Mode</DialogTitle>
						</DialogHeader>
						<div className="space-y-4">
							<div>
								<Label htmlFor="target-mode">Target Mode</Label>
								<Select value={selectedMode} onValueChange={setSelectedMode}>
									<SelectTrigger>
										<SelectValue placeholder="Select mode to switch to" />
									</SelectTrigger>
									<SelectContent>
										{availableModes.map(mode => (
											<SelectItem key={mode.id} value={mode.id}>
												{mode.name}
											</SelectItem>
										))}
									</SelectContent>
								</Select>
							</div>

							<div>
								<Label htmlFor="switch-reason">Reason for Switch</Label>
								<Textarea
									id="switch-reason"
									value={switchReason}
									onChange={(e) => setSwitchReason(e.target.value)}
									placeholder="Explain why you're switching modes..."
									rows={3}
								/>
							</div>

							<div className="grid grid-cols-2 gap-4">
								<div>
									<Label htmlFor="switch-priority">Priority</Label>
									<Select 
										value={switchPriority} 
										onValueChange={(value: ModeSwitchRequest['priority']) => 
											setSwitchPriority(value)
										}
									>
										<SelectTrigger>
											<SelectValue />
										</SelectTrigger>
										<SelectContent>
											<SelectItem value="low">Low</SelectItem>
											<SelectItem value="medium">Medium</SelectItem>
											<SelectItem value="high">High</SelectItem>
											<SelectItem value="urgent">Urgent</SelectItem>
										</SelectContent>
									</Select>
								</div>

								<div className="flex items-center space-x-2 pt-6">
									<input
										type="checkbox"
										id="preserve-state"
										checked={preserveState}
										onChange={(e) => setPreserveState(e.target.checked)}
									/>
									<Label htmlFor="preserve-state" className="text-sm">
										Preserve current state
									</Label>
								</div>
							</div>

							<Alert>
								<AlertCircle className="h-4 w-4" />
								<AlertDescription>
									Switching modes will interrupt the current workflow. 
									Make sure this is necessary.
								</AlertDescription>
							</Alert>
						</div>
						<DialogFooter>
							<Button variant="outline" onClick={() => setShowSwitchDialog(false)}>
								Cancel
							</Button>
							<Button 
								onClick={handleModeSwitch}
								disabled={!selectedMode || !switchReason.trim()}
							>
								Switch Mode
							</Button>
						</DialogFooter>
					</DialogContent>
				</Dialog>

				{/* Mode Delegate Dialog */}
				<Dialog open={showDelegateDialog} onOpenChange={setShowDelegateDialog}>
					<DialogContent>
						<DialogHeader>
							<DialogTitle>Delegate Task</DialogTitle>
						</DialogHeader>
						<div className="space-y-4">
							<div>
								<Label htmlFor="delegate-mode">Delegate To</Label>
								<Select value={delegateToMode} onValueChange={setDelegateToMode}>
									<SelectTrigger>
										<SelectValue placeholder="Select mode to delegate to" />
									</SelectTrigger>
									<SelectContent>
										{availableModes.map(mode => (
											<SelectItem key={mode.id} value={mode.id}>
												{mode.name}
											</SelectItem>
										))}
									</SelectContent>
								</Select>
							</div>

							<div>
								<Label htmlFor="delegate-task">Task Description</Label>
								<Textarea
									id="delegate-task"
									value={delegateTask}
									onChange={(e) => setDelegateTask(e.target.value)}
									placeholder="Describe the task to delegate..."
									rows={4}
								/>
							</div>

							<Alert>
								<AlertCircle className="h-4 w-4" />
								<AlertDescription>
									The task will be added to the target mode's queue. 
									The current mode will continue running.
								</AlertDescription>
							</Alert>
						</div>
						<DialogFooter>
							<Button variant="outline" onClick={() => setShowDelegateDialog(false)}>
								Cancel
							</Button>
							<Button 
								onClick={handleModeDelegate}
								disabled={!delegateToMode || !delegateTask.trim()}
							>
								Delegate Task
							</Button>
						</DialogFooter>
					</DialogContent>
				</Dialog>
			</CardContent>
		</Card>
	)
}

export default ModeSwitchingInterface