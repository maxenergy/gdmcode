import React, { useState, useCallback } from "react"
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
	Plus,
	Trash2,
	Edit,
	Save,
	ArrowRight,
	ArrowDown,
	GitBranch,
	Repeat,
	Play,
	Pause,
	Square,
	Settings,
	Zap,
	Code,
	Bug,
	MessageSquare,
	Users,
	Clock,
	Target,
	AlertTriangle,
	Info,
	Move,
	Copy
} from "lucide-react"
import { cn } from "../../lib/utils"
import { vscode } from "../../utils/vscode"

export interface WorkflowPattern {
	id: string
	name: string
	description: string
	type: 'sequential' | 'parallel' | 'conditional' | 'loop' | 'custom'
	nodes: WorkflowNode[]
	connections: WorkflowConnection[]
	variables: WorkflowVariable[]
	metadata: {
		author: string
		version: string
		tags: string[]
		estimatedDuration: number
		complexity: 'simple' | 'moderate' | 'complex' | 'advanced'
	}
}

export interface WorkflowNode {
	id: string
	type: 'start' | 'end' | 'task' | 'decision' | 'parallel' | 'merge' | 'delay'
	name: string
	description?: string
	position: { x: number; y: number }
	mode?: 'orchestrator' | 'architect' | 'code' | 'debug' | 'ask' | 'custom'
	action?: string
	parameters: Record<string, any>
	conditions?: WorkflowCondition[]
	timeout?: number
	retryPolicy?: {
		maxRetries: number
		delay: number
		backoff: 'linear' | 'exponential'
	}
}

export interface WorkflowConnection {
	id: string
	from: string
	to: string
	condition?: string
	label?: string
	type: 'success' | 'failure' | 'conditional' | 'default'
}

export interface WorkflowVariable {
	id: string
	name: string
	type: 'string' | 'number' | 'boolean' | 'object'
	defaultValue: any
	description?: string
	required: boolean
}

export interface WorkflowCondition {
	id: string
	expression: string
	description?: string
}

export interface WorkflowPatternEditorProps {
	pattern?: WorkflowPattern
	onSave: (pattern: WorkflowPattern) => void
	onCancel: () => void
	className?: string
}

const nodeTypeIcons = {
	start: Play,
	end: Square,
	task: Settings,
	decision: GitBranch,
	parallel: ArrowDown,
	merge: Target,
	delay: Clock
}

const nodeTypeColors = {
	start: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
	end: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
	task: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
	decision: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200",
	parallel: "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200",
	merge: "bg-indigo-100 text-indigo-800 dark:bg-indigo-900 dark:text-indigo-200",
	delay: "bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200"
}

const modeIcons = {
	orchestrator: Zap,
	architect: Users,
	code: Code,
	debug: Bug,
	ask: MessageSquare,
	custom: Settings
}

const connectionTypeColors = {
	success: "stroke-green-500",
	failure: "stroke-red-500",
	conditional: "stroke-yellow-500",
	default: "stroke-gray-500"
}

export const WorkflowPatternEditor: React.FC<WorkflowPatternEditorProps> = ({
	pattern,
	onSave,
	onCancel,
	className
}) => {
	const [currentPattern, setCurrentPattern] = useState<WorkflowPattern>(
		pattern || {
			id: `pattern_${Date.now()}`,
			name: "New Pattern",
			description: "",
			type: 'sequential',
			nodes: [
				{
					id: 'start',
					type: 'start',
					name: 'Start',
					position: { x: 100, y: 100 },
					parameters: {}
				},
				{
					id: 'end',
					type: 'end',
					name: 'End',
					position: { x: 500, y: 100 },
					parameters: {}
				}
			],
			connections: [],
			variables: [],
			metadata: {
				author: 'User',
				version: '1.0.0',
				tags: [],
				estimatedDuration: 0,
				complexity: 'simple'
			}
		}
	)

	const [selectedNode, setSelectedNode] = useState<WorkflowNode | null>(null)
	const [selectedConnection, setSelectedConnection] = useState<WorkflowConnection | null>(null)
	const [showNodeDialog, setShowNodeDialog] = useState(false)
	const [showConnectionDialog, setShowConnectionDialog] = useState(false)
	const [showVariableDialog, setShowVariableDialog] = useState(false)
	const [draggedNode, setDraggedNode] = useState<string | null>(null)

	const [newNode, setNewNode] = useState<Partial<WorkflowNode>>({
		type: 'task',
		name: '',
		description: '',
		mode: 'code',
		parameters: {}
	})

	const [newConnection, setNewConnection] = useState<Partial<WorkflowConnection>>({
		from: '',
		to: '',
		type: 'success',
		condition: '',
		label: ''
	})

	const [newVariable, setNewVariable] = useState<Partial<WorkflowVariable>>({
		name: '',
		type: 'string',
		defaultValue: '',
		description: '',
		required: false
	})

	const addNode = useCallback(() => {
		if (!newNode.name || !newNode.type) return

		const node: WorkflowNode = {
			id: `node_${Date.now()}`,
			type: newNode.type as WorkflowNode['type'],
			name: newNode.name,
			description: newNode.description,
			position: { x: 200 + Math.random() * 200, y: 200 + Math.random() * 200 },
			mode: newNode.mode,
			action: newNode.action,
			parameters: newNode.parameters || {},
			timeout: newNode.timeout,
			retryPolicy: newNode.retryPolicy
		}

		setCurrentPattern(prev => ({
			...prev,
			nodes: [...prev.nodes, node]
		}))

		setShowNodeDialog(false)
		setNewNode({
			type: 'task',
			name: '',
			description: '',
			mode: 'code',
			parameters: {}
		})
	}, [newNode])

	const updateNode = useCallback((nodeId: string, updates: Partial<WorkflowNode>) => {
		setCurrentPattern(prev => ({
			...prev,
			nodes: prev.nodes.map(node =>
				node.id === nodeId ? { ...node, ...updates } : node
			)
		}))
	}, [])

	const deleteNode = useCallback((nodeId: string) => {
		setCurrentPattern(prev => ({
			...prev,
			nodes: prev.nodes.filter(node => node.id !== nodeId),
			connections: prev.connections.filter(conn => 
				conn.from !== nodeId && conn.to !== nodeId
			)
		}))
	}, [])

	const addConnection = useCallback(() => {
		if (!newConnection.from || !newConnection.to) return

		const connection: WorkflowConnection = {
			id: `conn_${Date.now()}`,
			from: newConnection.from,
			to: newConnection.to,
			type: newConnection.type as WorkflowConnection['type'],
			condition: newConnection.condition,
			label: newConnection.label
		}

		setCurrentPattern(prev => ({
			...prev,
			connections: [...prev.connections, connection]
		}))

		setShowConnectionDialog(false)
		setNewConnection({
			from: '',
			to: '',
			type: 'success',
			condition: '',
			label: ''
		})
	}, [newConnection])

	const deleteConnection = useCallback((connectionId: string) => {
		setCurrentPattern(prev => ({
			...prev,
			connections: prev.connections.filter(conn => conn.id !== connectionId)
		}))
	}, [])

	const addVariable = useCallback(() => {
		if (!newVariable.name) return

		const variable: WorkflowVariable = {
			id: `var_${Date.now()}`,
			name: newVariable.name,
			type: newVariable.type as WorkflowVariable['type'],
			defaultValue: newVariable.defaultValue,
			description: newVariable.description,
			required: newVariable.required || false
		}

		setCurrentPattern(prev => ({
			...prev,
			variables: [...prev.variables, variable]
		}))

		setShowVariableDialog(false)
		setNewVariable({
			name: '',
			type: 'string',
			defaultValue: '',
			description: '',
			required: false
		})
	}, [newVariable])

	const handleSave = () => {
		onSave(currentPattern)
	}

	const NodeComponent: React.FC<{ node: WorkflowNode }> = ({ node }) => {
		const NodeIcon = nodeTypeIcons[node.type]
		const ModeIcon = node.mode ? modeIcons[node.mode] : null

		return (
			<div
				className={cn(
					"absolute border-2 rounded-lg p-3 bg-white dark:bg-gray-800 shadow-md cursor-move min-w-32",
					selectedNode?.id === node.id && "border-blue-500",
					nodeTypeColors[node.type]
				)}
				style={{
					left: node.position.x,
					top: node.position.y
				}}
				onClick={() => setSelectedNode(node)}
				onMouseDown={() => setDraggedNode(node.id)}
			>
				<div className="flex items-center gap-2 mb-2">
					<NodeIcon className="h-4 w-4" />
					{ModeIcon && <ModeIcon className="h-3 w-3" />}
					<span className="text-sm font-medium">{node.name}</span>
				</div>
				
				{node.description && (
					<p className="text-xs text-muted-foreground mb-2">
						{node.description}
					</p>
				)}

				<div className="flex gap-1">
					<Button
						variant="ghost"
						size="sm"
						onClick={(e) => {
							e.stopPropagation()
							setSelectedNode(node)
							setNewNode(node)
							setShowNodeDialog(true)
						}}
						className="h-6 w-6 p-0"
					>
						<Edit className="h-3 w-3" />
					</Button>
					{node.type !== 'start' && node.type !== 'end' && (
						<Button
							variant="ghost"
							size="sm"
							onClick={(e) => {
								e.stopPropagation()
								deleteNode(node.id)
							}}
							className="h-6 w-6 p-0"
						>
							<Trash2 className="h-3 w-3" />
						</Button>
					)}
				</div>
			</div>
		)
	}

	const ConnectionComponent: React.FC<{ connection: WorkflowConnection }> = ({ connection }) => {
		const fromNode = currentPattern.nodes.find(n => n.id === connection.from)
		const toNode = currentPattern.nodes.find(n => n.id === connection.to)

		if (!fromNode || !toNode) return null

		const startX = fromNode.position.x + 64
		const startY = fromNode.position.y + 32
		const endX = toNode.position.x
		const endY = toNode.position.y + 32

		return (
			<g>
				<line
					x1={startX}
					y1={startY}
					x2={endX}
					y2={endY}
					className={cn("stroke-2", connectionTypeColors[connection.type])}
					markerEnd="url(#arrowhead)"
				/>
				{connection.label && (
					<text
						x={(startX + endX) / 2}
						y={(startY + endY) / 2 - 5}
						className="text-xs fill-current"
						textAnchor="middle"
					>
						{connection.label}
					</text>
				)}
			</g>
		)
	}

	return (
		<Card className={cn("w-full h-full", className)}>
			<CardHeader>
				<div className="flex items-center justify-between">
					<div>
						<CardTitle className="flex items-center gap-2">
							<GitBranch className="h-5 w-5" />
							Pattern Editor
						</CardTitle>
						<Input
							value={currentPattern.name}
							onChange={(e) => setCurrentPattern(prev => ({
								...prev,
								name: e.target.value
							}))}
							className="mt-2 font-medium"
							placeholder="Pattern name"
						/>
					</div>
					<div className="flex items-center gap-2">
						<Button variant="outline" onClick={onCancel}>
							Cancel
						</Button>
						<Button onClick={handleSave}>
							<Save className="h-4 w-4 mr-2" />
							Save Pattern
						</Button>
					</div>
				</div>

				{/* Pattern Description */}
				<Textarea
					value={currentPattern.description}
					onChange={(e) => setCurrentPattern(prev => ({
						...prev,
						description: e.target.value
					}))}
					placeholder="Describe this workflow pattern..."
					rows={2}
				/>

				{/* Toolbar */}
				<div className="flex items-center gap-2">
					<Dialog open={showNodeDialog} onOpenChange={setShowNodeDialog}>
						<DialogTrigger asChild>
							<Button variant="outline" size="sm">
								<Plus className="h-4 w-4 mr-2" />
								Add Node
							</Button>
						</DialogTrigger>
						<DialogContent>
							<DialogHeader>
								<DialogTitle>Add Node</DialogTitle>
							</DialogHeader>
							<div className="space-y-4">
								<div className="grid grid-cols-2 gap-4">
									<div>
										<Label htmlFor="node-type">Type</Label>
										<Select
											value={newNode.type}
											onValueChange={(value: WorkflowNode['type']) =>
												setNewNode({ ...newNode, type: value })
											}
										>
											<SelectTrigger>
												<SelectValue />
											</SelectTrigger>
											<SelectContent>
												<SelectItem value="task">Task</SelectItem>
												<SelectItem value="decision">Decision</SelectItem>
												<SelectItem value="parallel">Parallel</SelectItem>
												<SelectItem value="merge">Merge</SelectItem>
												<SelectItem value="delay">Delay</SelectItem>
											</SelectContent>
										</Select>
									</div>
									<div>
										<Label htmlFor="node-mode">Mode</Label>
										<Select
											value={newNode.mode}
											onValueChange={(value: WorkflowNode['mode']) =>
												setNewNode({ ...newNode, mode: value })
											}
										>
											<SelectTrigger>
												<SelectValue />
											</SelectTrigger>
											<SelectContent>
												<SelectItem value="orchestrator">Orchestrator</SelectItem>
												<SelectItem value="architect">Architect</SelectItem>
												<SelectItem value="code">Code</SelectItem>
												<SelectItem value="debug">Debug</SelectItem>
												<SelectItem value="ask">Ask</SelectItem>
												<SelectItem value="custom">Custom</SelectItem>
											</SelectContent>
										</Select>
									</div>
								</div>

								<div>
									<Label htmlFor="node-name">Name</Label>
									<Input
										id="node-name"
										value={newNode.name || ""}
										onChange={(e) => setNewNode({ ...newNode, name: e.target.value })}
										placeholder="Node name"
									/>
								</div>

								<div>
									<Label htmlFor="node-description">Description</Label>
									<Textarea
										id="node-description"
										value={newNode.description || ""}
										onChange={(e) => setNewNode({ ...newNode, description: e.target.value })}
										placeholder="Node description"
										rows={2}
									/>
								</div>

								<div>
									<Label htmlFor="node-action">Action</Label>
									<Input
										id="node-action"
										value={newNode.action || ""}
										onChange={(e) => setNewNode({ ...newNode, action: e.target.value })}
										placeholder="Action to perform"
									/>
								</div>
							</div>
							<DialogFooter>
								<Button variant="outline" onClick={() => setShowNodeDialog(false)}>
									Cancel
								</Button>
								<Button onClick={addNode}>
									Add Node
								</Button>
							</DialogFooter>
						</DialogContent>
					</Dialog>

					<Dialog open={showConnectionDialog} onOpenChange={setShowConnectionDialog}>
						<DialogTrigger asChild>
							<Button variant="outline" size="sm">
								<ArrowRight className="h-4 w-4 mr-2" />
								Add Connection
							</Button>
						</DialogTrigger>
						<DialogContent>
							<DialogHeader>
								<DialogTitle>Add Connection</DialogTitle>
							</DialogHeader>
							<div className="space-y-4">
								<div className="grid grid-cols-2 gap-4">
									<div>
										<Label htmlFor="conn-from">From Node</Label>
										<Select
											value={newConnection.from}
											onValueChange={(value) =>
												setNewConnection({ ...newConnection, from: value })
											}
										>
											<SelectTrigger>
												<SelectValue placeholder="Select source node" />
											</SelectTrigger>
											<SelectContent>
												{currentPattern.nodes.map(node => (
													<SelectItem key={node.id} value={node.id}>
														{node.name}
													</SelectItem>
												))}
											</SelectContent>
										</Select>
									</div>
									<div>
										<Label htmlFor="conn-to">To Node</Label>
										<Select
											value={newConnection.to}
											onValueChange={(value) =>
												setNewConnection({ ...newConnection, to: value })
											}
										>
											<SelectTrigger>
												<SelectValue placeholder="Select target node" />
											</SelectTrigger>
											<SelectContent>
												{currentPattern.nodes.map(node => (
													<SelectItem key={node.id} value={node.id}>
														{node.name}
													</SelectItem>
												))}
											</SelectContent>
										</Select>
									</div>
								</div>

								<div>
									<Label htmlFor="conn-type">Connection Type</Label>
									<Select
										value={newConnection.type}
										onValueChange={(value: WorkflowConnection['type']) =>
											setNewConnection({ ...newConnection, type: value })
										}
									>
										<SelectTrigger>
											<SelectValue />
										</SelectTrigger>
										<SelectContent>
											<SelectItem value="success">Success</SelectItem>
											<SelectItem value="failure">Failure</SelectItem>
											<SelectItem value="conditional">Conditional</SelectItem>
											<SelectItem value="default">Default</SelectItem>
										</SelectContent>
									</Select>
								</div>

								<div>
									<Label htmlFor="conn-label">Label</Label>
									<Input
										id="conn-label"
										value={newConnection.label || ""}
										onChange={(e) => setNewConnection({ ...newConnection, label: e.target.value })}
										placeholder="Connection label"
									/>
								</div>

								{newConnection.type === 'conditional' && (
									<div>
										<Label htmlFor="conn-condition">Condition</Label>
										<Input
											id="conn-condition"
											value={newConnection.condition || ""}
											onChange={(e) => setNewConnection({ ...newConnection, condition: e.target.value })}
											placeholder="Condition expression"
										/>
									</div>
								)}
							</div>
							<DialogFooter>
								<Button variant="outline" onClick={() => setShowConnectionDialog(false)}>
									Cancel
								</Button>
								<Button onClick={addConnection}>
									Add Connection
								</Button>
							</DialogFooter>
						</DialogContent>
					</Dialog>

					<Dialog open={showVariableDialog} onOpenChange={setShowVariableDialog}>
						<DialogTrigger asChild>
							<Button variant="outline" size="sm">
								<Settings className="h-4 w-4 mr-2" />
								Variables
							</Button>
						</DialogTrigger>
						<DialogContent>
							<DialogHeader>
								<DialogTitle>Workflow Variables</DialogTitle>
							</DialogHeader>
							<div className="space-y-4">
								{/* Existing Variables */}
								{currentPattern.variables.length > 0 && (
									<div>
										<Label className="text-sm font-medium">Existing Variables</Label>
										<div className="space-y-2 mt-2">
											{currentPattern.variables.map(variable => (
												<div key={variable.id} className="flex items-center justify-between p-2 border rounded">
													<div>
														<span className="font-medium">{variable.name}</span>
														<Badge variant="outline" className="ml-2 text-xs">
															{variable.type}
														</Badge>
														{variable.required && (
															<Badge variant="secondary" className="ml-1 text-xs">
																Required
															</Badge>
														)}
													</div>
													<Button
														variant="ghost"
														size="sm"
														onClick={() => {
															setCurrentPattern(prev => ({
																...prev,
																variables: prev.variables.filter(v => v.id !== variable.id)
															}))
														}}
													>
														<Trash2 className="h-3 w-3" />
													</Button>
												</div>
											))}
										</div>
									</div>
								)}

								{/* Add New Variable */}
								<div className="border-t pt-4">
									<Label className="text-sm font-medium">Add New Variable</Label>
									<div className="grid grid-cols-2 gap-4 mt-2">
										<div>
											<Label htmlFor="var-name">Name</Label>
											<Input
												id="var-name"
												value={newVariable.name || ""}
												onChange={(e) => setNewVariable({ ...newVariable, name: e.target.value })}
												placeholder="Variable name"
											/>
										</div>
										<div>
											<Label htmlFor="var-type">Type</Label>
											<Select
												value={newVariable.type}
												onValueChange={(value: WorkflowVariable['type']) =>
													setNewVariable({ ...newVariable, type: value })
												}
											>
												<SelectTrigger>
													<SelectValue />
												</SelectTrigger>
												<SelectContent>
													<SelectItem value="string">String</SelectItem>
													<SelectItem value="number">Number</SelectItem>
													<SelectItem value="boolean">Boolean</SelectItem>
													<SelectItem value="object">Object</SelectItem>
												</SelectContent>
											</Select>
										</div>
									</div>

									<div className="mt-2">
										<Label htmlFor="var-description">Description</Label>
										<Input
											id="var-description"
											value={newVariable.description || ""}
											onChange={(e) => setNewVariable({ ...newVariable, description: e.target.value })}
											placeholder="Variable description"
										/>
									</div>

									<div className="flex items-center space-x-2 mt-2">
										<input
											type="checkbox"
											id="var-required"
											checked={newVariable.required || false}
											onChange={(e) => setNewVariable({ ...newVariable, required: e.target.checked })}
										/>
										<Label htmlFor="var-required" className="text-sm">
											Required
										</Label>
									</div>

									<Button onClick={addVariable} className="mt-2" size="sm">
										Add Variable
									</Button>
								</div>
							</div>
							<DialogFooter>
								<Button onClick={() => setShowVariableDialog(false)}>
									Done
								</Button>
							</DialogFooter>
						</DialogContent>
					</Dialog>
				</div>
			</CardHeader>

			<CardContent className="flex-1 relative overflow-hidden">
				{/* Canvas */}
				<div className="relative w-full h-96 border rounded-lg bg-gray-50 dark:bg-gray-900 overflow-auto">
					{/* SVG for connections */}
					<svg className="absolute inset-0 w-full h-full pointer-events-none">
						<defs>
							<marker
								id="arrowhead"
								markerWidth="10"
								markerHeight="7"
								refX="9"
								refY="3.5"
								orient="auto"
							>
								<polygon
									points="0 0, 10 3.5, 0 7"
									className="fill-current"
								/>
							</marker>
						</defs>
						{currentPattern.connections.map(connection => (
							<ConnectionComponent key={connection.id} connection={connection} />
						))}
					</svg>

					{/* Nodes */}
					{currentPattern.nodes.map(node => (
						<NodeComponent key={node.id} node={node} />
					))}
				</div>

				{/* Pattern Info */}
				<div className="mt-4 grid grid-cols-3 gap-4">
					<div>
						<Label className="text-sm font-medium">Pattern Type</Label>
						<Select
							value={currentPattern.type}
							onValueChange={(value: WorkflowPattern['type']) =>
								setCurrentPattern(prev => ({ ...prev, type: value }))
							}
						>
							<SelectTrigger>
								<SelectValue />
							</SelectTrigger>
							<SelectContent>
								<SelectItem value="sequential">Sequential</SelectItem>
								<SelectItem value="parallel">Parallel</SelectItem>
								<SelectItem value="conditional">Conditional</SelectItem>
								<SelectItem value="loop">Loop</SelectItem>
								<SelectItem value="custom">Custom</SelectItem>
							</SelectContent>
						</Select>
					</div>

					<div>
						<Label className="text-sm font-medium">Complexity</Label>
						<Select
							value={currentPattern.metadata.complexity}
							onValueChange={(value: any) =>
								setCurrentPattern(prev => ({
									...prev,
									metadata: { ...prev.metadata, complexity: value }
								}))
							}
						>
							<SelectTrigger>
								<SelectValue />
							</SelectTrigger>
							<SelectContent>
								<SelectItem value="simple">Simple</SelectItem>
								<SelectItem value="moderate">Moderate</SelectItem>
								<SelectItem value="complex">Complex</SelectItem>
								<SelectItem value="advanced">Advanced</SelectItem>
							</SelectContent>
						</Select>
					</div>

					<div>
						<Label className="text-sm font-medium">Version</Label>
						<Input
							value={currentPattern.metadata.version}
							onChange={(e) => setCurrentPattern(prev => ({
								...prev,
								metadata: { ...prev.metadata, version: e.target.value }
							}))}
							placeholder="1.0.0"
						/>
					</div>
				</div>

				{/* Statistics */}
				<div className="mt-4 flex items-center gap-4 text-sm text-muted-foreground">
					<span>{currentPattern.nodes.length} nodes</span>
					<span>{currentPattern.connections.length} connections</span>
					<span>{currentPattern.variables.length} variables</span>
				</div>
			</CardContent>
		</Card>
	)
}

export default WorkflowPatternEditor