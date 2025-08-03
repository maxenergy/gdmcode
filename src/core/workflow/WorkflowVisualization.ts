import { WorkflowTemplate, WorkflowPhase, WorkflowTask } from "./WorkflowTemplateSystem"
import { WorkflowExecution, PhaseExecution, TaskExecution } from "./WorkflowMonitoringControl"

export interface WorkflowDiagram {
	id: string
	type: DiagramType
	title: string
	description: string
	nodes: DiagramNode[]
	edges: DiagramEdge[]
	layout: DiagramLayout
	styling: DiagramStyling
	metadata: DiagramMetadata
}

export interface DiagramNode {
	id: string
	type: NodeType
	label: string
	description: string
	position: Position
	size: Size
	status?: NodeStatus
	data: Record<string, any>
	styling: NodeStyling
}

export interface DiagramEdge {
	id: string
	type: EdgeType
	source: string
	target: string
	label?: string
	condition?: string
	styling: EdgeStyling
}

export interface Position {
	x: number
	y: number
}

export interface Size {
	width: number
	height: number
}

export interface DiagramLayout {
	type: LayoutType
	direction: LayoutDirection
	spacing: Spacing
	alignment: Alignment
}

export interface Spacing {
	horizontal: number
	vertical: number
	padding: number
}

export interface Alignment {
	horizontal: 'left' | 'center' | 'right'
	vertical: 'top' | 'middle' | 'bottom'
}

export interface DiagramStyling {
	theme: 'light' | 'dark' | 'auto'
	colors: ColorScheme
	fonts: FontScheme
	borders: BorderScheme
}

export interface NodeStyling {
	backgroundColor: string
	borderColor: string
	textColor: string
	borderWidth: number
	borderRadius: number
	opacity: number
}

export interface EdgeStyling {
	color: string
	width: number
	style: 'solid' | 'dashed' | 'dotted'
	arrowType: 'none' | 'arrow' | 'diamond'
}

export interface ColorScheme {
	primary: string
	secondary: string
	success: string
	warning: string
	error: string
	info: string
	background: string
	text: string
}

export interface FontScheme {
	family: string
	size: number
	weight: 'normal' | 'bold'
}

export interface BorderScheme {
	width: number
	radius: number
	style: 'solid' | 'dashed' | 'dotted'
}

export interface DiagramMetadata {
	createdAt: Date
	updatedAt: Date
	version: string
	author: string
	tags: string[]
}

export interface VisualizationOptions {
	showProgress?: boolean
	showTimings?: boolean
	showDependencies?: boolean
	showConditions?: boolean
	highlightCriticalPath?: boolean
	groupByMode?: boolean
	layout?: LayoutType
	theme?: 'light' | 'dark' | 'auto'
}

export enum DiagramType {
	Flowchart = 'flowchart',
	Timeline = 'timeline',
	Gantt = 'gantt',
	Network = 'network',
	Swimlane = 'swimlane'
}

export enum NodeType {
	Start = 'start',
	End = 'end',
	Phase = 'phase',
	Task = 'task',
	Decision = 'decision',
	Parallel = 'parallel',
	Merge = 'merge'
}

export enum EdgeType {
	Flow = 'flow',
	Dependency = 'dependency',
	Condition = 'condition',
	Parallel = 'parallel'
}

export enum NodeStatus {
	Pending = 'pending',
	Running = 'running',
	Completed = 'completed',
	Failed = 'failed',
	Skipped = 'skipped'
}

export enum LayoutType {
	Hierarchical = 'hierarchical',
	Force = 'force',
	Grid = 'grid',
	Circular = 'circular',
	Manual = 'manual'
}

export enum LayoutDirection {
	TopToBottom = 'top-to-bottom',
	BottomToTop = 'bottom-to-top',
	LeftToRight = 'left-to-right',
	RightToLeft = 'right-to-left'
}

export class WorkflowVisualization {
	private static instance: WorkflowVisualization

	private constructor() {}

	public static getInstance(): WorkflowVisualization {
		if (!WorkflowVisualization.instance) {
			WorkflowVisualization.instance = new WorkflowVisualization()
		}
		return WorkflowVisualization.instance
	}

	/**
	 * Generate workflow diagram from template
	 */
	public generateTemplateDiagram(
		template: WorkflowTemplate,
		options: VisualizationOptions = {}
	): WorkflowDiagram {
		const nodes: DiagramNode[] = []
		const edges: DiagramEdge[] = []

		// Add start node
		nodes.push({
			id: 'start',
			type: NodeType.Start,
			label: 'Start',
			description: 'Workflow start',
			position: { x: 0, y: 0 },
			size: { width: 80, height: 40 },
			data: {},
			styling: this.getNodeStyling(NodeType.Start, options.theme)
		})

		let previousNodeId = 'start'
		let yPosition = 100

		// Add phase and task nodes
		for (const phase of template.phases) {
			const phaseNodeId = `phase_${phase.id}`
			
			// Add phase node
			nodes.push({
				id: phaseNodeId,
				type: NodeType.Phase,
				label: phase.name,
				description: phase.description,
				position: { x: 0, y: yPosition },
				size: { width: 200, height: 60 },
				data: {
					mode: phase.mode,
					estimatedDuration: phase.estimatedDuration,
					required: phase.required
				},
				styling: this.getNodeStyling(NodeType.Phase, options.theme)
			})

			// Add edge from previous node to phase
			edges.push({
				id: `edge_${previousNodeId}_${phaseNodeId}`,
				type: EdgeType.Flow,
				source: previousNodeId,
				target: phaseNodeId,
				styling: this.getEdgeStyling(EdgeType.Flow, options.theme)
			})

			let xPosition = 300
			let previousTaskId = phaseNodeId

			// Add task nodes
			for (const task of phase.tasks) {
				const taskNodeId = `task_${task.id}`
				
				nodes.push({
					id: taskNodeId,
					type: NodeType.Task,
					label: task.name,
					description: task.description,
					position: { x: xPosition, y: yPosition },
					size: { width: 150, height: 50 },
					data: {
						type: task.type,
						action: task.action,
						estimatedDuration: task.estimatedDuration,
						dependencies: task.dependencies
					},
					styling: this.getNodeStyling(NodeType.Task, options.theme)
				})

				// Add edge from phase to first task or from previous task
				if (task === phase.tasks[0]) {
					edges.push({
						id: `edge_${phaseNodeId}_${taskNodeId}`,
						type: EdgeType.Flow,
						source: phaseNodeId,
						target: taskNodeId,
						styling: this.getEdgeStyling(EdgeType.Flow, options.theme)
					})
				} else {
					edges.push({
						id: `edge_${previousTaskId}_${taskNodeId}`,
						type: EdgeType.Flow,
						source: previousTaskId,
						target: taskNodeId,
						styling: this.getEdgeStyling(EdgeType.Flow, options.theme)
					})
				}

				// Add dependency edges if requested
				if (options.showDependencies && task.dependencies.length > 0) {
					for (const depId of task.dependencies) {
						const depNodeId = `task_${depId}`
						if (nodes.some(n => n.id === depNodeId)) {
							edges.push({
								id: `dep_${depNodeId}_${taskNodeId}`,
								type: EdgeType.Dependency,
								source: depNodeId,
								target: taskNodeId,
								label: 'depends on',
								styling: this.getEdgeStyling(EdgeType.Dependency, options.theme)
							})
						}
					}
				}

				previousTaskId = taskNodeId
				xPosition += 200
			}

			previousNodeId = phase.tasks.length > 0 ? `task_${phase.tasks[phase.tasks.length - 1].id}` : phaseNodeId
			yPosition += 150
		}

		// Add end node
		const endNodeId = 'end'
		nodes.push({
			id: endNodeId,
			type: NodeType.End,
			label: 'End',
			description: 'Workflow end',
			position: { x: 0, y: yPosition },
			size: { width: 80, height: 40 },
			data: {},
			styling: this.getNodeStyling(NodeType.End, options.theme)
		})

		// Add edge from last node to end
		edges.push({
			id: `edge_${previousNodeId}_${endNodeId}`,
			type: EdgeType.Flow,
			source: previousNodeId,
			target: endNodeId,
			styling: this.getEdgeStyling(EdgeType.Flow, options.theme)
		})

		// Apply layout
		this.applyLayout(nodes, edges, options.layout || LayoutType.Hierarchical)

		return {
			id: `diagram_${template.id}`,
			type: DiagramType.Flowchart,
			title: `${template.name} Workflow`,
			description: template.description,
			nodes,
			edges,
			layout: {
				type: options.layout || LayoutType.Hierarchical,
				direction: LayoutDirection.TopToBottom,
				spacing: { horizontal: 200, vertical: 150, padding: 50 },
				alignment: { horizontal: 'center', vertical: 'top' }
			},
			styling: this.getDefaultStyling(options.theme),
			metadata: {
				createdAt: new Date(),
				updatedAt: new Date(),
				version: '1.0.0',
				author: 'system',
				tags: ['workflow', 'template']
			}
		}
	}

	/**
	 * Generate execution progress diagram
	 */
	public generateExecutionDiagram(
		execution: WorkflowExecution,
		template: WorkflowTemplate,
		options: VisualizationOptions = {}
	): WorkflowDiagram {
		const baseDiagram = this.generateTemplateDiagram(template, options)
		
		// Update node statuses based on execution
		for (const node of baseDiagram.nodes) {
			if (node.type === NodeType.Phase) {
				const phaseId = node.id.replace('phase_', '')
				const phaseExecution = execution.timeline.phases.find(p => p.phaseId === phaseId)
				if (phaseExecution) {
					node.status = this.mapPhaseStatusToNodeStatus(phaseExecution.status)
					node.styling = this.getNodeStyling(node.type, options.theme, node.status)
					
					if (options.showProgress) {
						const progress = execution.progress.phaseProgress[phaseId] || 0
						node.label += ` (${progress}%)`
					}
					
					if (options.showTimings && phaseExecution.duration) {
						node.data.actualDuration = phaseExecution.duration
					}
				}
			} else if (node.type === NodeType.Task) {
				const taskId = node.id.replace('task_', '')
				const taskExecution = this.findTaskExecution(execution, taskId)
				if (taskExecution) {
					node.status = this.mapTaskStatusToNodeStatus(taskExecution.status)
					node.styling = this.getNodeStyling(node.type, options.theme, node.status)
					
					if (options.showTimings && taskExecution.duration) {
						node.data.actualDuration = taskExecution.duration
					}
				}
			}
		}

		// Highlight current phase/task
		if (execution.currentPhase) {
			const currentPhaseNode = baseDiagram.nodes.find(n => n.id === `phase_${execution.currentPhase}`)
			if (currentPhaseNode) {
				currentPhaseNode.styling.borderColor = '#ff6b35'
				currentPhaseNode.styling.borderWidth = 3
			}
		}

		if (execution.currentTask) {
			const currentTaskNode = baseDiagram.nodes.find(n => n.id === `task_${execution.currentTask}`)
			if (currentTaskNode) {
				currentTaskNode.styling.borderColor = '#ff6b35'
				currentTaskNode.styling.borderWidth = 3
			}
		}

		baseDiagram.title = `${template.name} Execution (${execution.progress.overallProgress}%)`
		baseDiagram.metadata.tags.push('execution', 'progress')

		return baseDiagram
	}

	/**
	 * Generate timeline diagram
	 */
	public generateTimelineDiagram(
		execution: WorkflowExecution,
		options: VisualizationOptions = {}
	): WorkflowDiagram {
		const nodes: DiagramNode[] = []
		const edges: DiagramEdge[] = []

		let xPosition = 0
		const yPosition = 100

		// Add timeline nodes for each phase
		for (const phase of execution.timeline.phases) {
			const duration = phase.duration || 0
			const width = Math.max(100, duration / 1000) // Scale based on duration

			nodes.push({
				id: `timeline_${phase.phaseId}`,
				type: NodeType.Phase,
				label: phase.name,
				description: `Duration: ${this.formatDuration(duration)}`,
				position: { x: xPosition, y: yPosition },
				size: { width, height: 60 },
				status: this.mapPhaseStatusToNodeStatus(phase.status),
				data: {
					startTime: phase.startTime,
					endTime: phase.endTime,
					duration: phase.duration
				},
				styling: this.getNodeStyling(NodeType.Phase, options.theme, this.mapPhaseStatusToNodeStatus(phase.status))
			})

			xPosition += width + 20
		}

		return {
			id: `timeline_${execution.id}`,
			type: DiagramType.Timeline,
			title: `${execution.name} Timeline`,
			description: 'Execution timeline visualization',
			nodes,
			edges,
			layout: {
				type: LayoutType.Manual,
				direction: LayoutDirection.LeftToRight,
				spacing: { horizontal: 20, vertical: 0, padding: 50 },
				alignment: { horizontal: 'left', vertical: 'middle' }
			},
			styling: this.getDefaultStyling(options.theme),
			metadata: {
				createdAt: new Date(),
				updatedAt: new Date(),
				version: '1.0.0',
				author: 'system',
				tags: ['timeline', 'execution']
			}
		}
	}

	/**
	 * Export diagram to various formats
	 */
	public exportDiagram(diagram: WorkflowDiagram, format: 'svg' | 'png' | 'json' | 'mermaid'): string {
		switch (format) {
			case 'json':
				return JSON.stringify(diagram, null, 2)
			case 'mermaid':
				return this.convertToMermaid(diagram)
			case 'svg':
				return this.convertToSVG(diagram)
			default:
				throw new Error(`Export format ${format} not supported`)
		}
	}

	private applyLayout(nodes: DiagramNode[], edges: DiagramEdge[], layoutType: LayoutType): void {
		switch (layoutType) {
			case LayoutType.Hierarchical:
				this.applyHierarchicalLayout(nodes, edges)
				break
			case LayoutType.Grid:
				this.applyGridLayout(nodes)
				break
			case LayoutType.Force:
				this.applyForceLayout(nodes, edges)
				break
			default:
				// Keep manual positions
				break
		}
	}

	private applyHierarchicalLayout(nodes: DiagramNode[], edges: DiagramEdge[]): void {
		// Simple hierarchical layout - arrange nodes in levels
		const levels: DiagramNode[][] = []
		const visited = new Set<string>()
		
		// Find root nodes (no incoming edges)
		const rootNodes = nodes.filter(node => 
			!edges.some(edge => edge.target === node.id)
		)

		// BFS to assign levels
		let currentLevel = rootNodes
		let levelIndex = 0

		while (currentLevel.length > 0) {
			levels[levelIndex] = currentLevel
			const nextLevel: DiagramNode[] = []

			for (const node of currentLevel) {
				visited.add(node.id)
				
				// Find children
				const children = edges
					.filter(edge => edge.source === node.id)
					.map(edge => nodes.find(n => n.id === edge.target))
					.filter(n => n && !visited.has(n.id)) as DiagramNode[]

				nextLevel.push(...children)
			}

			currentLevel = nextLevel
			levelIndex++
		}

		// Position nodes
		levels.forEach((level, levelIdx) => {
			const y = levelIdx * 150 + 50
			level.forEach((node, nodeIdx) => {
				const x = (nodeIdx - level.length / 2) * 250 + 400
				node.position = { x, y }
			})
		})
	}

	private applyGridLayout(nodes: DiagramNode[]): void {
		const cols = Math.ceil(Math.sqrt(nodes.length))
		nodes.forEach((node, index) => {
			const row = Math.floor(index / cols)
			const col = index % cols
			node.position = {
				x: col * 200 + 100,
				y: row * 150 + 100
			}
		})
	}

	private applyForceLayout(nodes: DiagramNode[], edges: DiagramEdge[]): void {
		// Simplified force-directed layout
		// In a real implementation, you'd use a proper force simulation
		nodes.forEach((node, index) => {
			const angle = (index / nodes.length) * 2 * Math.PI
			const radius = 200
			node.position = {
				x: Math.cos(angle) * radius + 400,
				y: Math.sin(angle) * radius + 300
			}
		})
	}

	private getNodeStyling(type: NodeType, theme?: string, status?: NodeStatus): NodeStyling {
		const baseColors = this.getColorScheme(theme)
		
		let backgroundColor = baseColors.background
		let borderColor = baseColors.primary
		let textColor = baseColors.text

		// Apply type-specific styling
		switch (type) {
			case NodeType.Start:
			case NodeType.End:
				backgroundColor = baseColors.success
				textColor = '#ffffff'
				break
			case NodeType.Phase:
				backgroundColor = baseColors.primary
				textColor = '#ffffff'
				break
			case NodeType.Task:
				backgroundColor = baseColors.secondary
				break
		}

		// Apply status-specific styling
		if (status) {
			switch (status) {
				case NodeStatus.Running:
					borderColor = baseColors.info
					break
				case NodeStatus.Completed:
					borderColor = baseColors.success
					break
				case NodeStatus.Failed:
					borderColor = baseColors.error
					break
				case NodeStatus.Skipped:
					backgroundColor = '#f0f0f0'
					textColor = '#666666'
					break
			}
		}

		return {
			backgroundColor,
			borderColor,
			textColor,
			borderWidth: 2,
			borderRadius: 8,
			opacity: 1
		}
	}

	private getEdgeStyling(type: EdgeType, theme?: string): EdgeStyling {
		const colors = this.getColorScheme(theme)
		
		switch (type) {
			case EdgeType.Dependency:
				return {
					color: colors.warning,
					width: 2,
					style: 'dashed',
					arrowType: 'arrow'
				}
			case EdgeType.Condition:
				return {
					color: colors.info,
					width: 2,
					style: 'dotted',
					arrowType: 'diamond'
				}
			default:
				return {
					color: colors.text,
					width: 2,
					style: 'solid',
					arrowType: 'arrow'
				}
		}
	}

	private getDefaultStyling(theme?: string): DiagramStyling {
		return {
			theme: theme || 'light',
			colors: this.getColorScheme(theme),
			fonts: {
				family: 'Arial, sans-serif',
				size: 12,
				weight: 'normal'
			},
			borders: {
				width: 2,
				radius: 8,
				style: 'solid'
			}
		}
	}

	private getColorScheme(theme?: string): ColorScheme {
		if (theme === 'dark') {
			return {
				primary: '#3b82f6',
				secondary: '#6366f1',
				success: '#10b981',
				warning: '#f59e0b',
				error: '#ef4444',
				info: '#06b6d4',
				background: '#1f2937',
				text: '#f9fafb'
			}
		}
		
		return {
			primary: '#2563eb',
			secondary: '#4f46e5',
			success: '#059669',
			warning: '#d97706',
			error: '#dc2626',
			info: '#0891b2',
			background: '#ffffff',
			text: '#111827'
		}
	}

	private mapPhaseStatusToNodeStatus(status: any): NodeStatus {
		switch (status) {
			case 'running': return NodeStatus.Running
			case 'completed': return NodeStatus.Completed
			case 'failed': return NodeStatus.Failed
			case 'skipped': return NodeStatus.Skipped
			default: return NodeStatus.Pending
		}
	}

	private mapTaskStatusToNodeStatus(status: any): NodeStatus {
		switch (status) {
			case 'running': return NodeStatus.Running
			case 'completed': return NodeStatus.Completed
			case 'failed': return NodeStatus.Failed
			case 'skipped': return NodeStatus.Skipped
			default: return NodeStatus.Pending
		}
	}

	private findTaskExecution(execution: WorkflowExecution, taskId: string): TaskExecution | undefined {
		for (const phase of execution.timeline.phases) {
			const task = phase.tasks.find(t => t.taskId === taskId)
			if (task) return task
		}
		return undefined
	}

	private formatDuration(milliseconds: number): string {
		const seconds = Math.floor(milliseconds / 1000)
		const minutes = Math.floor(seconds / 60)
		const hours = Math.floor(minutes / 60)

		if (hours > 0) {
			return `${hours}h ${minutes % 60}m`
		} else if (minutes > 0) {
			return `${minutes}m ${seconds % 60}s`
		} else {
			return `${seconds}s`
		}
	}

	private convertToMermaid(diagram: WorkflowDiagram): string {
		let mermaid = 'graph TD\n'
		
		// Add nodes
		for (const node of diagram.nodes) {
			const shape = this.getMermaidNodeShape(node.type)
			mermaid += `    ${node.id}${shape[0]}${node.label}${shape[1]}\n`
		}

		// Add edges
		for (const edge of diagram.edges) {
			const arrow = edge.type === EdgeType.Dependency ? '-.->|depends|' : '-->'
			mermaid += `    ${edge.source} ${arrow} ${edge.target}\n`
		}

		return mermaid
	}

	private getMermaidNodeShape(type: NodeType): [string, string] {
		switch (type) {
			case NodeType.Start:
			case NodeType.End:
				return ['((', '))']
			case NodeType.Decision:
				return ['{', '}']
			case NodeType.Phase:
				return ['[', ']']
			default:
				return ['(', ')']
		}
	}

	private convertToSVG(diagram: WorkflowDiagram): string {
		// Basic SVG generation - in a real implementation, you'd use a proper SVG library
		let svg = `<svg width="800" height="600" xmlns="http://www.w3.org/2000/svg">\n`
		
		// Add nodes
		for (const node of diagram.nodes) {
			svg += `  <rect x="${node.position.x}" y="${node.position.y}" width="${node.size.width}" height="${node.size.height}" `
			svg += `fill="${node.styling.backgroundColor}" stroke="${node.styling.borderColor}" stroke-width="${node.styling.borderWidth}" `
			svg += `rx="${node.styling.borderRadius}"/>\n`
			svg += `  <text x="${node.position.x + node.size.width/2}" y="${node.position.y + node.size.height/2}" `
			svg += `text-anchor="middle" dominant-baseline="middle" fill="${node.styling.textColor}">${node.label}</text>\n`
		}

		// Add edges
		for (const edge of diagram.edges) {
			const sourceNode = diagram.nodes.find(n => n.id === edge.source)
			const targetNode = diagram.nodes.find(n => n.id === edge.target)
			
			if (sourceNode && targetNode) {
				const x1 = sourceNode.position.x + sourceNode.size.width / 2
				const y1 = sourceNode.position.y + sourceNode.size.height
				const x2 = targetNode.position.x + targetNode.size.width / 2
				const y2 = targetNode.position.y
				
				svg += `  <line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" `
				svg += `stroke="${edge.styling.color}" stroke-width="${edge.styling.width}" `
				svg += `stroke-dasharray="${edge.styling.style === 'dashed' ? '5,5' : 'none'}"/>\n`
			}
		}

		svg += '</svg>'
		return svg
	}
}