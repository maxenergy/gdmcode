import React, { useState, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "../ui/card"
import { Button } from "../ui/button"
import { Badge } from "../ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../ui/tabs"
import { Tooltip, TooltipContent, TooltipTrigger } from "../ui/tooltip"
import { Alert, AlertDescription } from "../ui/alert"
import { 
	ArrowLeft,
	Settings,
	Template,
	GitBranch,
	Palette,
	Download,
	Upload,
	Save,
	RotateCcw,
	Info,
	AlertTriangle,
	CheckCircle
} from "lucide-react"
import { cn } from "../../lib/utils"
import { vscode } from "../../utils/vscode"

import WorkflowTemplateManager, { WorkflowTemplate } from "./WorkflowTemplateManager"
import WorkflowPatternEditor, { WorkflowPattern } from "./WorkflowPatternEditor"
import WorkflowParameterAdjustment, { WorkflowParameter } from "./WorkflowParameterAdjustment"

export interface WorkflowTheme {
	id: string
	name: string
	description: string
	colors: {
		primary: string
		secondary: string
		success: string
		warning: string
		error: string
		background: string
		foreground: string
	}
	fonts: {
		primary: string
		secondary: string
		mono: string
	}
	spacing: {
		compact: boolean
		borderRadius: number
		shadowIntensity: number
	}
}

export interface WorkflowConfigurationViewProps {
	onDone: () => void
	className?: string
}

export const WorkflowConfigurationView: React.FC<WorkflowConfigurationViewProps> = ({
	onDone,
	className
}) => {
	const [activeTab, setActiveTab] = useState<string>("templates")
	const [templates, setTemplates] = useState<WorkflowTemplate[]>([])
	const [patterns, setPatterns] = useState<WorkflowPattern[]>([])
	const [parameters, setParameters] = useState<WorkflowParameter[]>([])
	const [themes, setThemes] = useState<WorkflowTheme[]>([])
	const [selectedTheme, setSelectedTheme] = useState<string>("")
	const [isLoading, setIsLoading] = useState(true)
	const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false)
	const [showPatternEditor, setShowPatternEditor] = useState(false)
	const [editingPattern, setEditingPattern] = useState<WorkflowPattern | undefined>()

	// Load configuration data
	useEffect(() => {
		loadConfigurationData()
	}, [])

	const loadConfigurationData = async () => {
		try {
			setIsLoading(true)
			
			// Request configuration data from extension
			vscode.postMessage({ type: "getWorkflowTemplates" })
			vscode.postMessage({ type: "getWorkflowPatterns" })
			vscode.postMessage({ type: "getWorkflowParameters" })
			vscode.postMessage({ type: "getWorkflowThemes" })
			vscode.postMessage({ type: "getCurrentTheme" })
		} catch (error) {
			console.error("Failed to load configuration data:", error)
		} finally {
			setIsLoading(false)
		}
	}

	// Listen for messages from extension
	useEffect(() => {
		const handleMessage = (event: MessageEvent) => {
			const message = event.data
			
			switch (message.type) {
				case "workflowTemplatesUpdate":
					setTemplates(message.templates)
					break
				case "workflowPatternsUpdate":
					setPatterns(message.patterns)
					break
				case "workflowParametersUpdate":
					setParameters(message.parameters)
					break
				case "workflowThemesUpdate":
					setThemes(message.themes)
					break
				case "currentThemeUpdate":
					setSelectedTheme(message.themeId)
					break
			}
		}

		window.addEventListener("message", handleMessage)
		return () => window.removeEventListener("message", handleMessage)
	}, [])

	// Template handlers
	const handleTemplateSelect = (template: WorkflowTemplate) => {
		vscode.postMessage({ 
			type: "selectWorkflowTemplate", 
			templateId: template.id 
		})
	}

	const handleTemplateCreate = (template: Omit<WorkflowTemplate, 'id' | 'createdAt' | 'updatedAt'>) => {
		vscode.postMessage({ 
			type: "createWorkflowTemplate", 
			template 
		})
		setHasUnsavedChanges(true)
	}

	const handleTemplateUpdate = (templateId: string, template: Partial<WorkflowTemplate>) => {
		vscode.postMessage({ 
			type: "updateWorkflowTemplate", 
			templateId, 
			template 
		})
		setHasUnsavedChanges(true)
	}

	const handleTemplateDelete = (templateId: string) => {
		vscode.postMessage({ 
			type: "deleteWorkflowTemplate", 
			templateId 
		})
		setHasUnsavedChanges(true)
	}

	const handleTemplateImport = (templateData: string) => {
		vscode.postMessage({ 
			type: "importWorkflowTemplate", 
			templateData 
		})
		setHasUnsavedChanges(true)
	}

	const handleTemplateExport = (templateId: string) => {
		vscode.postMessage({ 
			type: "exportWorkflowTemplate", 
			templateId 
		})
	}

	// Pattern handlers
	const handlePatternSave = (pattern: WorkflowPattern) => {
		if (editingPattern) {
			vscode.postMessage({ 
				type: "updateWorkflowPattern", 
				patternId: pattern.id, 
				pattern 
			})
		} else {
			vscode.postMessage({ 
				type: "createWorkflowPattern", 
				pattern 
			})
		}
		setShowPatternEditor(false)
		setEditingPattern(undefined)
		setHasUnsavedChanges(true)
	}

	const handlePatternEdit = (pattern: WorkflowPattern) => {
		setEditingPattern(pattern)
		setShowPatternEditor(true)
	}

	const handlePatternDelete = (patternId: string) => {
		vscode.postMessage({ 
			type: "deleteWorkflowPattern", 
			patternId 
		})
		setHasUnsavedChanges(true)
	}

	// Parameter handlers
	const handleParameterChange = (parameterId: string, value: any) => {
		setParameters(prev => 
			prev.map(param => 
				param.id === parameterId ? { ...param, value } : param
			)
		)
		setHasUnsavedChanges(true)
	}

	const handleParametersSave = (parameters: Record<string, any>) => {
		vscode.postMessage({ 
			type: "saveWorkflowParameters", 
			parameters 
		})
		setHasUnsavedChanges(false)
	}

	const handleParametersReset = () => {
		setParameters(prev => 
			prev.map(param => ({ ...param, value: param.defaultValue }))
		)
		vscode.postMessage({ type: "resetWorkflowParameters" })
		setHasUnsavedChanges(false)
	}

	// Theme handlers
	const handleThemeChange = (themeId: string) => {
		setSelectedTheme(themeId)
		vscode.postMessage({ 
			type: "setWorkflowTheme", 
			themeId 
		})
		setHasUnsavedChanges(true)
	}

	// Configuration management
	const handleExportConfiguration = () => {
		vscode.postMessage({ type: "exportWorkflowConfiguration" })
	}

	const handleImportConfiguration = () => {
		vscode.postMessage({ type: "importWorkflowConfiguration" })
	}

	const handleSaveAll = () => {
		vscode.postMessage({ type: "saveAllWorkflowConfiguration" })
		setHasUnsavedChanges(false)
	}

	const handleResetAll = () => {
		vscode.postMessage({ type: "resetAllWorkflowConfiguration" })
		setHasUnsavedChanges(false)
		loadConfigurationData()
	}

	if (showPatternEditor) {
		return (
			<div className={cn("flex flex-col h-full", className)}>
				<WorkflowPatternEditor
					pattern={editingPattern}
					onSave={handlePatternSave}
					onCancel={() => {
						setShowPatternEditor(false)
						setEditingPattern(undefined)
					}}
				/>
			</div>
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
						<h1 className="text-xl font-semibold">Workflow Configuration</h1>
						<p className="text-sm text-muted-foreground">
							Customize templates, patterns, and settings
						</p>
					</div>
				</div>
				
				<div className="flex items-center gap-2">
					{hasUnsavedChanges && (
						<Badge variant="outline" className="text-orange-600">
							Unsaved changes
						</Badge>
					)}
					
					<Tooltip>
						<TooltipTrigger asChild>
							<Button variant="outline" size="sm" onClick={handleExportConfiguration}>
								<Download className="h-4 w-4" />
							</Button>
						</TooltipTrigger>
						<TooltipContent>Export configuration</TooltipContent>
					</Tooltip>
					
					<Tooltip>
						<TooltipTrigger asChild>
							<Button variant="outline" size="sm" onClick={handleImportConfiguration}>
								<Upload className="h-4 w-4" />
							</Button>
						</TooltipTrigger>
						<TooltipContent>Import configuration</TooltipContent>
					</Tooltip>

					<Button onClick={handleSaveAll} disabled={!hasUnsavedChanges}>
						<Save className="h-4 w-4 mr-2" />
						Save All
					</Button>
				</div>
			</div>

			{/* Warning for unsaved changes */}
			{hasUnsavedChanges && (
				<Alert className="m-4 mb-0">
					<AlertTriangle className="h-4 w-4" />
					<AlertDescription>
						You have unsaved changes. Don't forget to save your configuration.
					</AlertDescription>
				</Alert>
			)}

			{/* Main Content */}
			<div className="flex-1 p-4">
				<Tabs value={activeTab} onValueChange={setActiveTab} className="h-full">
					<TabsList className="grid w-full grid-cols-4">
						<TabsTrigger value="templates" className="flex items-center gap-2">
							<Template className="h-4 w-4" />
							Templates
						</TabsTrigger>
						<TabsTrigger value="patterns" className="flex items-center gap-2">
							<GitBranch className="h-4 w-4" />
							Patterns
						</TabsTrigger>
						<TabsTrigger value="parameters" className="flex items-center gap-2">
							<Settings className="h-4 w-4" />
							Parameters
						</TabsTrigger>
						<TabsTrigger value="themes" className="flex items-center gap-2">
							<Palette className="h-4 w-4" />
							Themes
						</TabsTrigger>
					</TabsList>

					<TabsContent value="templates" className="mt-4">
						<WorkflowTemplateManager
							templates={templates}
							onTemplateSelect={handleTemplateSelect}
							onTemplateCreate={handleTemplateCreate}
							onTemplateUpdate={handleTemplateUpdate}
							onTemplateDelete={handleTemplateDelete}
							onTemplateImport={handleTemplateImport}
							onTemplateExport={handleTemplateExport}
						/>
					</TabsContent>

					<TabsContent value="patterns" className="mt-4">
						<Card>
							<CardHeader>
								<div className="flex items-center justify-between">
									<CardTitle className="flex items-center gap-2">
										<GitBranch className="h-5 w-5" />
										Workflow Patterns
									</CardTitle>
									<Button onClick={() => setShowPatternEditor(true)}>
										<GitBranch className="h-4 w-4 mr-2" />
										Create Pattern
									</Button>
								</div>
							</CardHeader>
							<CardContent>
								{patterns.length === 0 ? (
									<div className="text-center text-muted-foreground py-12">
										<GitBranch className="h-12 w-12 mx-auto mb-4" />
										<h3 className="text-lg font-medium mb-2">No patterns created</h3>
										<p className="text-sm mb-4">
											Create workflow patterns to define reusable execution flows
										</p>
										<Button onClick={() => setShowPatternEditor(true)}>
											Create Your First Pattern
										</Button>
									</div>
								) : (
									<div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
										{patterns.map(pattern => (
											<Card key={pattern.id} className="hover:shadow-md transition-shadow">
												<CardHeader className="pb-3">
													<div className="flex items-start justify-between">
														<div>
															<CardTitle className="text-base">{pattern.name}</CardTitle>
															<p className="text-sm text-muted-foreground mt-1">
																{pattern.description}
															</p>
														</div>
														<Badge variant="outline">
															{pattern.type}
														</Badge>
													</div>
												</CardHeader>
												<CardContent className="pt-0">
													<div className="flex items-center justify-between text-sm text-muted-foreground mb-3">
														<span>{pattern.nodes.length} nodes</span>
														<span>{pattern.connections.length} connections</span>
														<Badge variant="secondary" className="text-xs">
															{pattern.metadata.complexity}
														</Badge>
													</div>
													<div className="flex gap-2">
														<Button
															size="sm"
															onClick={() => handlePatternEdit(pattern)}
															className="flex-1"
														>
															Edit
														</Button>
														<Button
															variant="outline"
															size="sm"
															onClick={() => handlePatternDelete(pattern.id)}
														>
															Delete
														</Button>
													</div>
												</CardContent>
											</Card>
										))}
									</div>
								)}
							</CardContent>
						</Card>
					</TabsContent>

					<TabsContent value="parameters" className="mt-4">
						<WorkflowParameterAdjustment
							parameters={parameters}
							onParameterChange={handleParameterChange}
							onParametersSave={handleParametersSave}
							onParametersReset={handleParametersReset}
							showAdvanced={true}
						/>
					</TabsContent>

					<TabsContent value="themes" className="mt-4">
						<Card>
							<CardHeader>
								<CardTitle className="flex items-center gap-2">
									<Palette className="h-5 w-5" />
									Workflow Themes
								</CardTitle>
							</CardHeader>
							<CardContent>
								{themes.length === 0 ? (
									<div className="text-center text-muted-foreground py-12">
										<Palette className="h-12 w-12 mx-auto mb-4" />
										<h3 className="text-lg font-medium mb-2">No themes available</h3>
										<p className="text-sm">
											Themes will be loaded automatically
										</p>
									</div>
								) : (
									<div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
										{themes.map(theme => (
											<Card 
												key={theme.id} 
												className={cn(
													"cursor-pointer transition-all hover:shadow-md",
													selectedTheme === theme.id && "ring-2 ring-blue-500"
												)}
												onClick={() => handleThemeChange(theme.id)}
											>
												<CardHeader className="pb-3">
													<div className="flex items-center justify-between">
														<CardTitle className="text-base">{theme.name}</CardTitle>
														{selectedTheme === theme.id && (
															<CheckCircle className="h-5 w-5 text-green-500" />
														)}
													</div>
													<p className="text-sm text-muted-foreground">
														{theme.description}
													</p>
												</CardHeader>
												<CardContent className="pt-0">
													{/* Color Preview */}
													<div className="flex gap-2 mb-3">
														<div 
															className="w-6 h-6 rounded border"
															style={{ backgroundColor: theme.colors.primary }}
														/>
														<div 
															className="w-6 h-6 rounded border"
															style={{ backgroundColor: theme.colors.secondary }}
														/>
														<div 
															className="w-6 h-6 rounded border"
															style={{ backgroundColor: theme.colors.success }}
														/>
														<div 
															className="w-6 h-6 rounded border"
															style={{ backgroundColor: theme.colors.warning }}
														/>
														<div 
															className="w-6 h-6 rounded border"
															style={{ backgroundColor: theme.colors.error }}
														/>
													</div>
													
													<div className="text-xs text-muted-foreground">
														<div>Font: {theme.fonts.primary}</div>
														<div>Spacing: {theme.spacing.compact ? 'Compact' : 'Normal'}</div>
													</div>
												</CardContent>
											</Card>
										))}
									</div>
								)}
							</CardContent>
						</Card>
					</TabsContent>
				</Tabs>
			</div>

			{/* Footer */}
			<div className="border-t p-4">
				<div className="flex items-center justify-between">
					<div className="flex items-center gap-4 text-sm text-muted-foreground">
						<span>{templates.length} templates</span>
						<span>{patterns.length} patterns</span>
						<span>{parameters.length} parameters</span>
						<span>{themes.length} themes</span>
					</div>
					
					<div className="flex items-center gap-2">
						<Button
							variant="outline"
							onClick={handleResetAll}
							disabled={!hasUnsavedChanges}
						>
							<RotateCcw className="h-4 w-4 mr-2" />
							Reset All
						</Button>
						
						{hasUnsavedChanges && (
							<Alert className="inline-flex items-center gap-2 p-2 h-auto">
								<Info className="h-4 w-4" />
								<span className="text-sm">Remember to save your changes</span>
							</Alert>
						)}
					</div>
				</div>
			</div>
		</div>
	)
}

export default WorkflowConfigurationView