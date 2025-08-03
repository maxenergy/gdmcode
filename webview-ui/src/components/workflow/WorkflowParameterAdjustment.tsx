import React, { useState, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "../ui/card"
import { Button } from "../ui/button"
import { Badge } from "../ui/badge"
import { Input } from "../ui/input"
import { Label } from "../ui/label"
import { Textarea } from "../ui/textarea"
import { Slider } from "../ui/slider"
import { Switch } from "../ui/switch"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../ui/select"
import { Tooltip, TooltipContent, TooltipTrigger } from "../ui/tooltip"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "../ui/collapsible"
import { Alert, AlertDescription } from "../ui/alert"
import { 
	Sliders,
	ChevronDown,
	ChevronRight,
	Save,
	RotateCcw,
	AlertTriangle,
	Info,
	Settings,
	Zap,
	Clock,
	Target,
	Gauge,
	Shield,
	Bell
} from "lucide-react"
import { cn } from "../../lib/utils"
import { vscode } from "../../utils/vscode"

export interface WorkflowParameter {
	id: string
	name: string
	description: string
	type: 'string' | 'number' | 'boolean' | 'select' | 'range' | 'json'
	value: any
	defaultValue: any
	category: 'performance' | 'behavior' | 'security' | 'notification' | 'advanced'
	required: boolean
	validation?: {
		min?: number
		max?: number
		pattern?: string
		options?: string[]
		customValidator?: string
	}
	impact: 'low' | 'medium' | 'high' | 'critical'
	requiresRestart?: boolean
	sensitive?: boolean
	metadata?: Record<string, any>
}

export interface ParameterGroup {
	category: WorkflowParameter['category']
	name: string
	description: string
	icon: React.ComponentType<{ className?: string }>
	parameters: WorkflowParameter[]
}

export interface WorkflowParameterAdjustmentProps {
	parameters: WorkflowParameter[]
	onParameterChange: (parameterId: string, value: any) => void
	onParametersSave: (parameters: Record<string, any>) => void
	onParametersReset: () => void
	className?: string
	disabled?: boolean
	showAdvanced?: boolean
}

const categoryIcons = {
	performance: Gauge,
	behavior: Settings,
	security: Shield,
	notification: Bell,
	advanced: Sliders
}

const categoryColors = {
	performance: "border-blue-200 bg-blue-50 dark:border-blue-800 dark:bg-blue-950/20",
	behavior: "border-green-200 bg-green-50 dark:border-green-800 dark:bg-green-950/20",
	security: "border-red-200 bg-red-50 dark:border-red-800 dark:bg-red-950/20",
	notification: "border-yellow-200 bg-yellow-50 dark:border-yellow-800 dark:bg-yellow-950/20",
	advanced: "border-purple-200 bg-purple-50 dark:border-purple-800 dark:bg-purple-950/20"
}

const impactColors = {
	low: "bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200",
	medium: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
	high: "bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200",
	critical: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200"
}

export const WorkflowParameterAdjustment: React.FC<WorkflowParameterAdjustmentProps> = ({
	parameters,
	onParameterChange,
	onParametersSave,
	onParametersReset,
	className,
	disabled = false,
	showAdvanced = false
}) => {
	const [expandedGroups, setExpandedGroups] = useState<Set<string>>(new Set(['performance', 'behavior']))
	const [changedParameters, setChangedParameters] = useState<Set<string>>(new Set())
	const [validationErrors, setValidationErrors] = useState<Record<string, string>>({})
	const [searchTerm, setSearchTerm] = useState("")

	// Group parameters by category
	const parameterGroups: ParameterGroup[] = [
		{
			category: 'performance',
			name: 'Performance',
			description: 'Settings that affect workflow execution speed and resource usage',
			icon: categoryIcons.performance,
			parameters: parameters.filter(p => p.category === 'performance')
		},
		{
			category: 'behavior',
			name: 'Behavior',
			description: 'Settings that control how the workflow behaves',
			icon: categoryIcons.behavior,
			parameters: parameters.filter(p => p.category === 'behavior')
		},
		{
			category: 'security',
			name: 'Security',
			description: 'Security-related settings and permissions',
			icon: categoryIcons.security,
			parameters: parameters.filter(p => p.category === 'security')
		},
		{
			category: 'notification',
			name: 'Notifications',
			description: 'Settings for alerts and notifications',
			icon: categoryIcons.notification,
			parameters: parameters.filter(p => p.category === 'notification')
		},
		{
			category: 'advanced',
			name: 'Advanced',
			description: 'Advanced settings for power users',
			icon: categoryIcons.advanced,
			parameters: parameters.filter(p => p.category === 'advanced')
		}
	].filter(group => group.parameters.length > 0)

	// Filter parameters based on search term
	const filteredGroups = parameterGroups.map(group => ({
		...group,
		parameters: group.parameters.filter(param =>
			param.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
			param.description.toLowerCase().includes(searchTerm.toLowerCase())
		)
	})).filter(group => group.parameters.length > 0)

	const toggleGroupExpansion = (category: string) => {
		setExpandedGroups(prev => {
			const newSet = new Set(prev)
			if (newSet.has(category)) {
				newSet.delete(category)
			} else {
				newSet.add(category)
			}
			return newSet
		})
	}

	const handleParameterChange = (parameter: WorkflowParameter, value: any) => {
		// Validate the value
		const error = validateParameter(parameter, value)
		setValidationErrors(prev => ({
			...prev,
			[parameter.id]: error || ""
		}))

		// Track changed parameters
		setChangedParameters(prev => new Set(prev).add(parameter.id))

		// Call the change handler
		onParameterChange(parameter.id, value)
	}

	const validateParameter = (parameter: WorkflowParameter, value: any): string | null => {
		if (parameter.required && (value === null || value === undefined || value === "")) {
			return "This parameter is required"
		}

		if (parameter.validation) {
			const { min, max, pattern, options } = parameter.validation

			if (parameter.type === 'number') {
				const numValue = Number(value)
				if (isNaN(numValue)) return "Must be a valid number"
				if (min !== undefined && numValue < min) return `Must be at least ${min}`
				if (max !== undefined && numValue > max) return `Must be at most ${max}`
			}

			if (parameter.type === 'string' && pattern) {
				const regex = new RegExp(pattern)
				if (!regex.test(value)) return "Invalid format"
			}

			if (parameter.type === 'select' && options) {
				if (!options.includes(value)) return "Invalid option selected"
			}
		}

		return null
	}

	const handleSave = () => {
		// Check for validation errors
		const hasErrors = Object.values(validationErrors).some(error => error)
		if (hasErrors) {
			vscode.postMessage({
				type: "showError",
				message: "Please fix validation errors before saving"
			})
			return
		}

		// Collect all parameter values
		const parameterValues = parameters.reduce((acc, param) => {
			acc[param.id] = param.value
			return acc
		}, {} as Record<string, any>)

		onParametersSave(parameterValues)
		setChangedParameters(new Set())

		vscode.postMessage({
			type: "showInfo",
			message: "Workflow parameters saved successfully"
		})
	}

	const handleReset = () => {
		onParametersReset()
		setChangedParameters(new Set())
		setValidationErrors({})

		vscode.postMessage({
			type: "showInfo",
			message: "Workflow parameters reset to defaults"
		})
	}

	const hasChanges = changedParameters.size > 0
	const hasErrors = Object.values(validationErrors).some(error => error)

	const ParameterInput: React.FC<{ parameter: WorkflowParameter }> = ({ parameter }) => {
		const error = validationErrors[parameter.id]
		const hasChanged = changedParameters.has(parameter.id)

		const renderInput = () => {
			switch (parameter.type) {
				case 'boolean':
					return (
						<Switch
							checked={parameter.value}
							onCheckedChange={(checked) => handleParameterChange(parameter, checked)}
							disabled={disabled}
						/>
					)

				case 'number':
					return (
						<Input
							type="number"
							value={parameter.value}
							onChange={(e) => handleParameterChange(parameter, Number(e.target.value))}
							min={parameter.validation?.min}
							max={parameter.validation?.max}
							disabled={disabled}
							className={error ? "border-red-500" : ""}
						/>
					)

				case 'range':
					return (
						<div className="space-y-2">
							<div className="flex items-center justify-between">
								<span className="text-sm">{parameter.validation?.min || 0}</span>
								<span className="text-sm font-medium">{parameter.value}</span>
								<span className="text-sm">{parameter.validation?.max || 100}</span>
							</div>
							<Slider
								value={[parameter.value]}
								onValueChange={([value]) => handleParameterChange(parameter, value)}
								min={parameter.validation?.min || 0}
								max={parameter.validation?.max || 100}
								step={1}
								disabled={disabled}
								className="w-full"
							/>
						</div>
					)

				case 'select':
					return (
						<Select
							value={parameter.value}
							onValueChange={(value) => handleParameterChange(parameter, value)}
							disabled={disabled}
						>
							<SelectTrigger className={error ? "border-red-500" : ""}>
								<SelectValue />
							</SelectTrigger>
							<SelectContent>
								{parameter.validation?.options?.map(option => (
									<SelectItem key={option} value={option}>
										{option}
									</SelectItem>
								))}
							</SelectContent>
						</Select>
					)

				case 'json':
					return (
						<Textarea
							value={typeof parameter.value === 'string' ? parameter.value : JSON.stringify(parameter.value, null, 2)}
							onChange={(e) => {
								try {
									const parsed = JSON.parse(e.target.value)
									handleParameterChange(parameter, parsed)
								} catch {
									handleParameterChange(parameter, e.target.value)
								}
							}}
							rows={4}
							disabled={disabled}
							className={cn("font-mono text-sm", error && "border-red-500")}
							placeholder="Enter valid JSON..."
						/>
					)

				default: // string
					return (
						<Input
							value={parameter.value}
							onChange={(e) => handleParameterChange(parameter, e.target.value)}
							disabled={disabled}
							className={error ? "border-red-500" : ""}
						/>
					)
			}
		}

		return (
			<div className="space-y-2">
				<div className="flex items-center justify-between">
					<div className="flex items-center gap-2">
						<Label className="text-sm font-medium">
							{parameter.name}
							{parameter.required && <span className="text-red-500">*</span>}
						</Label>
						{hasChanged && (
							<Badge variant="outline" className="text-xs">
								Modified
							</Badge>
						)}
						<Badge variant="outline" className={cn("text-xs", impactColors[parameter.impact])}>
							{parameter.impact} impact
						</Badge>
						{parameter.requiresRestart && (
							<Tooltip>
								<TooltipTrigger>
									<Badge variant="outline" className="text-xs text-orange-600">
										Restart required
									</Badge>
								</TooltipTrigger>
								<TooltipContent>
									This parameter requires a workflow restart to take effect
								</TooltipContent>
							</Tooltip>
						)}
					</div>
					{parameter.sensitive && (
						<Tooltip>
							<TooltipTrigger>
								<Shield className="h-4 w-4 text-orange-500" />
							</TooltipTrigger>
							<TooltipContent>Sensitive parameter</TooltipContent>
						</Tooltip>
					)}
				</div>

				<p className="text-sm text-muted-foreground">{parameter.description}</p>

				{renderInput()}

				{error && (
					<div className="flex items-center gap-2 text-sm text-red-600">
						<AlertTriangle className="h-4 w-4" />
						{error}
					</div>
				)}

				{parameter.metadata?.hint && (
					<div className="flex items-center gap-2 text-sm text-blue-600">
						<Info className="h-4 w-4" />
						{parameter.metadata.hint}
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
						<Sliders className="h-5 w-5" />
						Workflow Parameters
					</CardTitle>
					<div className="flex items-center gap-2">
						{hasChanges && (
							<Badge variant="outline" className="text-orange-600">
								{changedParameters.size} changes
							</Badge>
						)}
						{hasErrors && (
							<Badge variant="destructive">
								Validation errors
							</Badge>
						)}
					</div>
				</div>

				{/* Search */}
				<div className="flex items-center gap-2">
					<Input
						placeholder="Search parameters..."
						value={searchTerm}
						onChange={(e) => setSearchTerm(e.target.value)}
						className="max-w-sm"
					/>
				</div>
			</CardHeader>

			<CardContent className="space-y-4">
				{/* Action Buttons */}
				<div className="flex items-center justify-between">
					<div className="flex gap-2">
						<Button
							onClick={handleSave}
							disabled={disabled || !hasChanges || hasErrors}
							className="flex items-center gap-2"
						>
							<Save className="h-4 w-4" />
							Save Changes
						</Button>
						<Button
							variant="outline"
							onClick={handleReset}
							disabled={disabled || !hasChanges}
							className="flex items-center gap-2"
						>
							<RotateCcw className="h-4 w-4" />
							Reset
						</Button>
					</div>
				</div>

				{/* Parameter Groups */}
				<div className="space-y-4">
					{filteredGroups.length === 0 ? (
						<div className="text-center text-muted-foreground py-8">
							<Sliders className="h-8 w-8 mx-auto mb-2" />
							<p>No parameters found matching your search</p>
						</div>
					) : (
						filteredGroups.map(group => {
							const GroupIcon = group.icon
							const isExpanded = expandedGroups.has(group.category)
							const groupHasChanges = group.parameters.some(p => changedParameters.has(p.id))
							const groupHasErrors = group.parameters.some(p => validationErrors[p.id])

							// Don't show advanced parameters unless explicitly requested
							if (group.category === 'advanced' && !showAdvanced) {
								return null
							}

							return (
								<Card key={group.category} className={categoryColors[group.category]}>
									<Collapsible open={isExpanded} onOpenChange={() => toggleGroupExpansion(group.category)}>
										<CollapsibleTrigger asChild>
											<CardHeader className="cursor-pointer hover:bg-background/50 transition-colors">
												<div className="flex items-center justify-between">
													<div className="flex items-center gap-3">
														{isExpanded ? (
															<ChevronDown className="h-4 w-4" />
														) : (
															<ChevronRight className="h-4 w-4" />
														)}
														<GroupIcon className="h-5 w-5" />
														<div>
															<CardTitle className="text-base">{group.name}</CardTitle>
															<p className="text-sm text-muted-foreground mt-1">
																{group.description}
															</p>
														</div>
													</div>
													<div className="flex items-center gap-2">
														{groupHasChanges && (
															<Badge variant="outline" className="text-xs">
																Modified
															</Badge>
														)}
														{groupHasErrors && (
															<Badge variant="destructive" className="text-xs">
																Errors
															</Badge>
														)}
														<Badge variant="secondary" className="text-xs">
															{group.parameters.length} parameters
														</Badge>
													</div>
												</div>
											</CardHeader>
										</CollapsibleTrigger>

										<CollapsibleContent>
											<CardContent className="pt-0">
												<div className="space-y-6">
													{group.parameters.map(parameter => (
														<ParameterInput key={parameter.id} parameter={parameter} />
													))}
												</div>
											</CardContent>
										</CollapsibleContent>
									</Collapsible>
								</Card>
							)
						})
					)}
				</div>

				{/* Warnings */}
				{hasChanges && (
					<Alert>
						<AlertTriangle className="h-4 w-4" />
						<AlertDescription>
							You have unsaved changes. Don't forget to save your parameter adjustments.
							{changedParameters.size > 0 && parameters.some(p => changedParameters.has(p.id) && p.requiresRestart) && (
								<> Some changes require a workflow restart to take effect.</>
							)}
						</AlertDescription>
					</Alert>
				)}
			</CardContent>
		</Card>
	)
}

export default WorkflowParameterAdjustment