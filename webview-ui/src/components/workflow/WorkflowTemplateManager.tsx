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
	Template,
	Plus,
	Edit,
	Trash2,
	Copy,
	Download,
	Upload,
	Star,
	Clock,
	Users,
	Zap,
	Code,
	Bug,
	MessageSquare,
	Settings,
	Search,
	Filter
} from "lucide-react"
import { cn } from "../../lib/utils"
import { vscode } from "../../utils/vscode"

export interface WorkflowTemplate {
	id: string
	name: string
	description: string
	category: 'development' | 'testing' | 'deployment' | 'maintenance' | 'custom'
	tags: string[]
	steps: WorkflowTemplateStep[]
	estimatedDuration: number
	difficulty: 'beginner' | 'intermediate' | 'advanced' | 'expert'
	popularity: number
	rating: number
	author: string
	version: string
	createdAt: Date
	updatedAt: Date
	isBuiltIn: boolean
	isPublic: boolean
	usageCount: number
	metadata?: Record<string, any>
}

export interface WorkflowTemplateStep {
	id: string
	name: string
	description: string
	mode: 'orchestrator' | 'architect' | 'code' | 'debug' | 'ask' | 'custom'
	action: string
	parameters: Record<string, any>
	dependencies: string[]
	optional: boolean
	estimatedDuration: number
	successCriteria: string[]
}

export interface WorkflowTemplateManagerProps {
	templates: WorkflowTemplate[]
	onTemplateSelect: (template: WorkflowTemplate) => void
	onTemplateCreate: (template: Omit<WorkflowTemplate, 'id' | 'createdAt' | 'updatedAt'>) => void
	onTemplateUpdate: (templateId: string, template: Partial<WorkflowTemplate>) => void
	onTemplateDelete: (templateId: string) => void
	onTemplateImport: (templateData: string) => void
	onTemplateExport: (templateId: string) => void
	className?: string
}

const categoryIcons = {
	development: Code,
	testing: Bug,
	deployment: Zap,
	maintenance: Settings,
	custom: Template
}

const categoryColors = {
	development: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
	testing: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
	deployment: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
	maintenance: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200",
	custom: "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200"
}

const difficultyColors = {
	beginner: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
	intermediate: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200",
	advanced: "bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200",
	expert: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200"
}

const modeIcons = {
	orchestrator: Zap,
	architect: Users,
	code: Code,
	debug: Bug,
	ask: MessageSquare,
	custom: Settings
}

export const WorkflowTemplateManager: React.FC<WorkflowTemplateManagerProps> = ({
	templates,
	onTemplateSelect,
	onTemplateCreate,
	onTemplateUpdate,
	onTemplateDelete,
	onTemplateImport,
	onTemplateExport,
	className
}) => {
	const [searchTerm, setSearchTerm] = useState("")
	const [categoryFilter, setCategoryFilter] = useState<WorkflowTemplate['category'] | 'all'>('all')
	const [difficultyFilter, setDifficultyFilter] = useState<WorkflowTemplate['difficulty'] | 'all'>('all')
	const [sortBy, setSortBy] = useState<'name' | 'popularity' | 'rating' | 'recent'>('popularity')
	const [showCreateDialog, setShowCreateDialog] = useState(false)
	const [showEditDialog, setShowEditDialog] = useState(false)
	const [showImportDialog, setShowImportDialog] = useState(false)
	const [selectedTemplate, setSelectedTemplate] = useState<WorkflowTemplate | null>(null)
	const [importData, setImportData] = useState("")

	// New template form state
	const [newTemplate, setNewTemplate] = useState<Partial<WorkflowTemplate>>({
		name: "",
		description: "",
		category: 'custom',
		tags: [],
		steps: [],
		difficulty: 'beginner',
		isPublic: false
	})

	// Filter and sort templates
	const filteredTemplates = templates
		.filter(template => {
			const matchesSearch = template.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
								template.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
								template.tags.some(tag => tag.toLowerCase().includes(searchTerm.toLowerCase()))
			
			const matchesCategory = categoryFilter === 'all' || template.category === categoryFilter
			const matchesDifficulty = difficultyFilter === 'all' || template.difficulty === difficultyFilter
			
			return matchesSearch && matchesCategory && matchesDifficulty
		})
		.sort((a, b) => {
			switch (sortBy) {
				case 'name':
					return a.name.localeCompare(b.name)
				case 'popularity':
					return b.popularity - a.popularity
				case 'rating':
					return b.rating - a.rating
				case 'recent':
					return b.updatedAt.getTime() - a.updatedAt.getTime()
				default:
					return 0
			}
		})

	const handleCreateTemplate = () => {
		if (!newTemplate.name || !newTemplate.description) return

		const template: Omit<WorkflowTemplate, 'id' | 'createdAt' | 'updatedAt'> = {
			name: newTemplate.name,
			description: newTemplate.description,
			category: newTemplate.category || 'custom',
			tags: newTemplate.tags || [],
			steps: newTemplate.steps || [],
			estimatedDuration: 0,
			difficulty: newTemplate.difficulty || 'beginner',
			popularity: 0,
			rating: 0,
			author: 'User',
			version: '1.0.0',
			isBuiltIn: false,
			isPublic: newTemplate.isPublic || false,
			usageCount: 0
		}

		onTemplateCreate(template)
		setShowCreateDialog(false)
		resetNewTemplate()
	}

	const handleEditTemplate = () => {
		if (!selectedTemplate) return

		onTemplateUpdate(selectedTemplate.id, newTemplate)
		setShowEditDialog(false)
		setSelectedTemplate(null)
		resetNewTemplate()
	}

	const handleImportTemplate = () => {
		if (!importData.trim()) return

		try {
			onTemplateImport(importData.trim())
			setShowImportDialog(false)
			setImportData("")
		} catch (error) {
			vscode.postMessage({
				type: "showError",
				message: "Invalid template format"
			})
		}
	}

	const resetNewTemplate = () => {
		setNewTemplate({
			name: "",
			description: "",
			category: 'custom',
			tags: [],
			steps: [],
			difficulty: 'beginner',
			isPublic: false
		})
	}

	const openEditDialog = (template: WorkflowTemplate) => {
		setSelectedTemplate(template)
		setNewTemplate({
			name: template.name,
			description: template.description,
			category: template.category,
			tags: template.tags,
			steps: template.steps,
			difficulty: template.difficulty,
			isPublic: template.isPublic
		})
		setShowEditDialog(true)
	}

	const formatDuration = (minutes: number) => {
		if (minutes < 60) return `${minutes}m`
		const hours = Math.floor(minutes / 60)
		const mins = minutes % 60
		return `${hours}h ${mins}m`
	}

	const renderStars = (rating: number) => {
		return Array.from({ length: 5 }, (_, i) => (
			<Star
				key={i}
				className={cn(
					"h-3 w-3",
					i < Math.floor(rating) ? "fill-yellow-400 text-yellow-400" : "text-gray-300"
				)}
			/>
		))
	}

	const TemplateCard: React.FC<{ template: WorkflowTemplate }> = ({ template }) => {
		const CategoryIcon = categoryIcons[template.category]

		return (
			<Card className="hover:shadow-md transition-shadow cursor-pointer">
				<CardHeader className="pb-3">
					<div className="flex items-start justify-between">
						<div className="flex items-center gap-3">
							<CategoryIcon className="h-6 w-6" />
							<div>
								<CardTitle className="text-base">{template.name}</CardTitle>
								<p className="text-sm text-muted-foreground mt-1">
									{template.description}
								</p>
							</div>
						</div>
						<div className="flex items-center gap-1">
							{renderStars(template.rating)}
						</div>
					</div>

					<div className="flex flex-wrap gap-2 mt-3">
						<Badge variant="outline" className={categoryColors[template.category]}>
							{template.category}
						</Badge>
						<Badge variant="outline" className={difficultyColors[template.difficulty]}>
							{template.difficulty}
						</Badge>
						{template.isBuiltIn && (
							<Badge variant="secondary">Built-in</Badge>
						)}
						{template.isPublic && (
							<Badge variant="secondary">Public</Badge>
						)}
					</div>
				</CardHeader>

				<CardContent className="pt-0">
					{/* Tags */}
					{template.tags.length > 0 && (
						<div className="mb-3">
							<div className="flex flex-wrap gap-1">
								{template.tags.slice(0, 3).map(tag => (
									<Badge key={tag} variant="secondary" className="text-xs">
										{tag}
									</Badge>
								))}
								{template.tags.length > 3 && (
									<Badge variant="secondary" className="text-xs">
										+{template.tags.length - 3}
									</Badge>
								)}
							</div>
						</div>
					)}

					{/* Steps Preview */}
					<div className="mb-3">
						<span className="text-sm font-medium">Steps ({template.steps.length}):</span>
						<div className="flex items-center gap-1 mt-1">
							{template.steps.slice(0, 5).map(step => {
								const StepIcon = modeIcons[step.mode]
								return (
									<Tooltip key={step.id}>
										<TooltipTrigger>
											<div className="w-6 h-6 rounded border flex items-center justify-center">
												<StepIcon className="h-3 w-3" />
											</div>
										</TooltipTrigger>
										<TooltipContent>
											{step.name} ({step.mode})
										</TooltipContent>
									</Tooltip>
								)
							})}
							{template.steps.length > 5 && (
								<span className="text-xs text-muted-foreground">
									+{template.steps.length - 5}
								</span>
							)}
						</div>
					</div>

					{/* Metadata */}
					<div className="flex items-center justify-between text-xs text-muted-foreground mb-3">
						<div className="flex items-center gap-3">
							<span className="flex items-center gap-1">
								<Clock className="h-3 w-3" />
								{formatDuration(template.estimatedDuration)}
							</span>
							<span className="flex items-center gap-1">
								<Users className="h-3 w-3" />
								{template.usageCount}
							</span>
						</div>
						<span>v{template.version}</span>
					</div>

					{/* Actions */}
					<div className="flex gap-2">
						<Button
							size="sm"
							onClick={() => onTemplateSelect(template)}
							className="flex-1"
						>
							Use Template
						</Button>
						<Tooltip>
							<TooltipTrigger asChild>
								<Button
									variant="outline"
									size="sm"
									onClick={() => openEditDialog(template)}
									disabled={template.isBuiltIn}
								>
									<Edit className="h-3 w-3" />
								</Button>
							</TooltipTrigger>
							<TooltipContent>Edit template</TooltipContent>
						</Tooltip>
						<Tooltip>
							<TooltipTrigger asChild>
								<Button
									variant="outline"
									size="sm"
									onClick={() => onTemplateExport(template.id)}
								>
									<Download className="h-3 w-3" />
								</Button>
							</TooltipTrigger>
							<TooltipContent>Export template</TooltipContent>
						</Tooltip>
						{!template.isBuiltIn && (
							<Tooltip>
								<TooltipTrigger asChild>
									<Button
										variant="outline"
										size="sm"
										onClick={() => onTemplateDelete(template.id)}
									>
										<Trash2 className="h-3 w-3" />
									</Button>
								</TooltipTrigger>
								<TooltipContent>Delete template</TooltipContent>
							</Tooltip>
						)}
					</div>
				</CardContent>
			</Card>
		)
	}

	return (
		<Card className={cn("w-full", className)}>
			<CardHeader>
				<div className="flex items-center justify-between">
					<CardTitle className="flex items-center gap-2">
						<Template className="h-5 w-5" />
						Workflow Templates
					</CardTitle>
					<div className="flex items-center gap-2">
						<Dialog open={showImportDialog} onOpenChange={setShowImportDialog}>
							<DialogTrigger asChild>
								<Button variant="outline" size="sm">
									<Upload className="h-4 w-4 mr-2" />
									Import
								</Button>
							</DialogTrigger>
							<DialogContent>
								<DialogHeader>
									<DialogTitle>Import Template</DialogTitle>
								</DialogHeader>
								<div className="space-y-4">
									<div>
										<Label htmlFor="import-data">Template Data (JSON)</Label>
										<Textarea
											id="import-data"
											value={importData}
											onChange={(e) => setImportData(e.target.value)}
											placeholder="Paste template JSON data here..."
											rows={10}
											className="font-mono text-sm"
										/>
									</div>
								</div>
								<DialogFooter>
									<Button variant="outline" onClick={() => setShowImportDialog(false)}>
										Cancel
									</Button>
									<Button onClick={handleImportTemplate}>
										Import
									</Button>
								</DialogFooter>
							</DialogContent>
						</Dialog>

						<Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
							<DialogTrigger asChild>
								<Button size="sm">
									<Plus className="h-4 w-4 mr-2" />
									Create Template
								</Button>
							</DialogTrigger>
							<DialogContent className="max-w-2xl">
								<DialogHeader>
									<DialogTitle>Create New Template</DialogTitle>
								</DialogHeader>
								<div className="space-y-4 max-h-96 overflow-y-auto">
									<div className="grid grid-cols-2 gap-4">
										<div>
											<Label htmlFor="template-name">Name</Label>
											<Input
												id="template-name"
												value={newTemplate.name || ""}
												onChange={(e) => setNewTemplate({
													...newTemplate,
													name: e.target.value
												})}
												placeholder="Template name"
											/>
										</div>
										<div>
											<Label htmlFor="template-category">Category</Label>
											<Select
												value={newTemplate.category}
												onValueChange={(value: WorkflowTemplate['category']) =>
													setNewTemplate({ ...newTemplate, category: value })
												}
											>
												<SelectTrigger>
													<SelectValue />
												</SelectTrigger>
												<SelectContent>
													<SelectItem value="development">Development</SelectItem>
													<SelectItem value="testing">Testing</SelectItem>
													<SelectItem value="deployment">Deployment</SelectItem>
													<SelectItem value="maintenance">Maintenance</SelectItem>
													<SelectItem value="custom">Custom</SelectItem>
												</SelectContent>
											</Select>
										</div>
									</div>

									<div>
										<Label htmlFor="template-description">Description</Label>
										<Textarea
											id="template-description"
											value={newTemplate.description || ""}
											onChange={(e) => setNewTemplate({
												...newTemplate,
												description: e.target.value
											})}
											placeholder="Describe what this template does..."
											rows={3}
										/>
									</div>

									<div className="grid grid-cols-2 gap-4">
										<div>
											<Label htmlFor="template-difficulty">Difficulty</Label>
											<Select
												value={newTemplate.difficulty}
												onValueChange={(value: WorkflowTemplate['difficulty']) =>
													setNewTemplate({ ...newTemplate, difficulty: value })
												}
											>
												<SelectTrigger>
													<SelectValue />
												</SelectTrigger>
												<SelectContent>
													<SelectItem value="beginner">Beginner</SelectItem>
													<SelectItem value="intermediate">Intermediate</SelectItem>
													<SelectItem value="advanced">Advanced</SelectItem>
													<SelectItem value="expert">Expert</SelectItem>
												</SelectContent>
											</Select>
										</div>
										<div className="flex items-center space-x-2 pt-6">
											<input
												type="checkbox"
												id="template-public"
												checked={newTemplate.isPublic || false}
												onChange={(e) => setNewTemplate({
													...newTemplate,
													isPublic: e.target.checked
												})}
											/>
											<Label htmlFor="template-public" className="text-sm">
												Make public
											</Label>
										</div>
									</div>

									<Alert>
										<Template className="h-4 w-4" />
										<AlertDescription>
											You can add steps and configure the template after creation.
										</AlertDescription>
									</Alert>
								</div>
								<DialogFooter>
									<Button variant="outline" onClick={() => setShowCreateDialog(false)}>
										Cancel
									</Button>
									<Button 
										onClick={handleCreateTemplate}
										disabled={!newTemplate.name || !newTemplate.description}
									>
										Create Template
									</Button>
								</DialogFooter>
							</DialogContent>
						</Dialog>
					</div>
				</div>

				{/* Filters and Search */}
				<div className="flex flex-wrap items-center gap-4 mt-4">
					<div className="flex items-center gap-2">
						<Search className="h-4 w-4" />
						<Input
							placeholder="Search templates..."
							value={searchTerm}
							onChange={(e) => setSearchTerm(e.target.value)}
							className="w-64"
						/>
					</div>

					<div className="flex items-center gap-2">
						<Filter className="h-4 w-4" />
						<Select value={categoryFilter} onValueChange={(value: any) => setCategoryFilter(value)}>
							<SelectTrigger className="w-32">
								<SelectValue />
							</SelectTrigger>
							<SelectContent>
								<SelectItem value="all">All Categories</SelectItem>
								<SelectItem value="development">Development</SelectItem>
								<SelectItem value="testing">Testing</SelectItem>
								<SelectItem value="deployment">Deployment</SelectItem>
								<SelectItem value="maintenance">Maintenance</SelectItem>
								<SelectItem value="custom">Custom</SelectItem>
							</SelectContent>
						</Select>
					</div>

					<Select value={difficultyFilter} onValueChange={(value: any) => setDifficultyFilter(value)}>
						<SelectTrigger className="w-32">
							<SelectValue />
						</SelectTrigger>
						<SelectContent>
							<SelectItem value="all">All Levels</SelectItem>
							<SelectItem value="beginner">Beginner</SelectItem>
							<SelectItem value="intermediate">Intermediate</SelectItem>
							<SelectItem value="advanced">Advanced</SelectItem>
							<SelectItem value="expert">Expert</SelectItem>
						</SelectContent>
					</Select>

					<Select value={sortBy} onValueChange={(value: any) => setSortBy(value)}>
						<SelectTrigger className="w-32">
							<SelectValue />
						</SelectTrigger>
						<SelectContent>
							<SelectItem value="popularity">Popular</SelectItem>
							<SelectItem value="rating">Rating</SelectItem>
							<SelectItem value="recent">Recent</SelectItem>
							<SelectItem value="name">Name</SelectItem>
						</SelectContent>
					</Select>
				</div>
			</CardHeader>

			<CardContent>
				{filteredTemplates.length === 0 ? (
					<div className="text-center text-muted-foreground py-12">
						<Template className="h-12 w-12 mx-auto mb-4" />
						<h3 className="text-lg font-medium mb-2">No templates found</h3>
						<p className="text-sm">
							{searchTerm || categoryFilter !== 'all' || difficultyFilter !== 'all'
								? "Try adjusting your search or filters"
								: "Create your first workflow template to get started"
							}
						</p>
					</div>
				) : (
					<div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
						{filteredTemplates.map(template => (
							<TemplateCard key={template.id} template={template} />
						))}
					</div>
				)}
			</CardContent>

			{/* Edit Template Dialog */}
			<Dialog open={showEditDialog} onOpenChange={setShowEditDialog}>
				<DialogContent className="max-w-2xl">
					<DialogHeader>
						<DialogTitle>Edit Template</DialogTitle>
					</DialogHeader>
					<div className="space-y-4 max-h-96 overflow-y-auto">
						<div className="grid grid-cols-2 gap-4">
							<div>
								<Label htmlFor="edit-template-name">Name</Label>
								<Input
									id="edit-template-name"
									value={newTemplate.name || ""}
									onChange={(e) => setNewTemplate({
										...newTemplate,
										name: e.target.value
									})}
								/>
							</div>
							<div>
								<Label htmlFor="edit-template-category">Category</Label>
								<Select
									value={newTemplate.category}
									onValueChange={(value: WorkflowTemplate['category']) =>
										setNewTemplate({ ...newTemplate, category: value })
									}
								>
									<SelectTrigger>
										<SelectValue />
									</SelectTrigger>
									<SelectContent>
										<SelectItem value="development">Development</SelectItem>
										<SelectItem value="testing">Testing</SelectItem>
										<SelectItem value="deployment">Deployment</SelectItem>
										<SelectItem value="maintenance">Maintenance</SelectItem>
										<SelectItem value="custom">Custom</SelectItem>
									</SelectContent>
								</Select>
							</div>
						</div>

						<div>
							<Label htmlFor="edit-template-description">Description</Label>
							<Textarea
								id="edit-template-description"
								value={newTemplate.description || ""}
								onChange={(e) => setNewTemplate({
									...newTemplate,
									description: e.target.value
								})}
								rows={3}
							/>
						</div>

						<div className="grid grid-cols-2 gap-4">
							<div>
								<Label htmlFor="edit-template-difficulty">Difficulty</Label>
								<Select
									value={newTemplate.difficulty}
									onValueChange={(value: WorkflowTemplate['difficulty']) =>
										setNewTemplate({ ...newTemplate, difficulty: value })
									}
								>
									<SelectTrigger>
										<SelectValue />
									</SelectTrigger>
									<SelectContent>
										<SelectItem value="beginner">Beginner</SelectItem>
										<SelectItem value="intermediate">Intermediate</SelectItem>
										<SelectItem value="advanced">Advanced</SelectItem>
										<SelectItem value="expert">Expert</SelectItem>
									</SelectContent>
								</Select>
							</div>
							<div className="flex items-center space-x-2 pt-6">
								<input
									type="checkbox"
									id="edit-template-public"
									checked={newTemplate.isPublic || false}
									onChange={(e) => setNewTemplate({
										...newTemplate,
										isPublic: e.target.checked
									})}
								/>
								<Label htmlFor="edit-template-public" className="text-sm">
									Make public
								</Label>
							</div>
						</div>
					</div>
					<DialogFooter>
						<Button variant="outline" onClick={() => setShowEditDialog(false)}>
							Cancel
						</Button>
						<Button onClick={handleEditTemplate}>
							Save Changes
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>
		</Card>
	)
}

export default WorkflowTemplateManager