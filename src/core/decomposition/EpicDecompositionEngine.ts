import { TodoItem } from "@roo-code/types"

export interface Epic {
	id: string
	title: string
	description: string
	priority: 'high' | 'medium' | 'low'
	status: 'planned' | 'in-progress' | 'completed' | 'blocked'
	estimatedEffort: number // in story points or hours
	dependencies: string[]
	requirements: string[] // References to requirement IDs
	tasks: Task[]
	acceptanceCriteria: string[]
	createdAt: Date
	updatedAt: Date
}

export interface Task {
	id: string
	epicId: string
	title: string
	description: string
	type: 'development' | 'testing' | 'documentation' | 'research' | 'design'
	priority: 'high' | 'medium' | 'low'
	status: 'todo' | 'in-progress' | 'completed' | 'blocked'
	assignedMode?: string // Which mode should handle this task
	estimatedEffort: number
	dependencies: string[]
	requirements: string[]
	subtasks: Subtask[]
	acceptanceCriteria: string[]
	createdAt: Date
	updatedAt: Date
}

export interface Subtask {
	id: string
	taskId: string
	title: string
	description: string
	status: 'todo' | 'in-progress' | 'completed'
	estimatedEffort: number
	assignedMode?: string
	createdAt: Date
	updatedAt: Date
}

export interface DecompositionContext {
	projectName: string
	requirements: any[] // Requirements from RequirementsManager
	constraints: string[]
	timeline?: {
		startDate: Date
		endDate?: Date
		milestones: Milestone[]
	}
	resources: {
		availableModes: string[]
		preferences: Record<string, any>
	}
}

export interface Milestone {
	id: string
	name: string
	description: string
	targetDate: Date
	epics: string[]
	status: 'planned' | 'in-progress' | 'completed' | 'delayed'
}

export class EpicDecompositionEngine {
	private epics: Map<string, Epic> = new Map()
	private tasks: Map<string, Task> = new Map()
	private subtasks: Map<string, Subtask> = new Map()

	/**
	 * Decompose requirements into epics using gpt-pilot's hierarchical approach
	 */
	public decomposeRequirementsIntoEpics(
		requirements: any[],
		context: DecompositionContext
	): Epic[] {
		const epics: Epic[] = []

		// Group requirements by functional area
		const functionalAreas = this.groupRequirementsByFunctionalArea(requirements)

		for (const [area, areaRequirements] of functionalAreas.entries()) {
			const epic = this.createEpicFromFunctionalArea(area, areaRequirements, context)
			epics.push(epic)
			this.epics.set(epic.id, epic)
		}

		// Add cross-cutting concerns as separate epics
		const crossCuttingEpics = this.createCrossCuttingEpics(requirements, context)
		epics.push(...crossCuttingEpics)

		crossCuttingEpics.forEach(epic => {
			this.epics.set(epic.id, epic)
		})

		return epics
	}

	/**
	 * Decompose an epic into detailed tasks
	 */
	public decomposeEpicIntoTasks(epicId: string, context: DecompositionContext): Task[] {
		const epic = this.epics.get(epicId)
		if (!epic) {
			throw new Error(`Epic ${epicId} not found`)
		}

		const tasks: Task[] = []

		// Create tasks based on epic requirements and type
		const taskTemplates = this.getTaskTemplatesForEpic(epic)

		for (const template of taskTemplates) {
			const task = this.createTaskFromTemplate(epic, template, context)
			tasks.push(task)
			this.tasks.set(task.id, task)
		}

		// Update epic with tasks
		epic.tasks = tasks
		epic.updatedAt = new Date()

		return tasks
	}

	/**
	 * Decompose a task into subtasks
	 */
	public decomposeTaskIntoSubtasks(taskId: string, context: DecompositionContext): Subtask[] {
		const task = this.tasks.get(taskId)
		if (!task) {
			throw new Error(`Task ${taskId} not found`)
		}

		const subtasks: Subtask[] = []

		// Create subtasks based on task type and complexity
		const subtaskTemplates = this.getSubtaskTemplatesForTask(task)

		for (const template of subtaskTemplates) {
			const subtask = this.createSubtaskFromTemplate(task, template, context)
			subtasks.push(subtask)
			this.subtasks.set(subtask.id, subtask)
		}

		// Update task with subtasks
		task.subtasks = subtasks
		task.updatedAt = new Date()

		return subtasks
	}

	/**
	 * Convert decomposed structure to TodoItems for kilocode's todo system
	 */
	public convertToTodoItems(): TodoItem[] {
		const todoItems: TodoItem[] = []

		for (const epic of this.epics.values()) {
			// Add epic as top-level todo item
			const epicTodo: TodoItem = {
				id: epic.id,
				text: `Epic: ${epic.title}`,
				description: epic.description,
				completed: epic.status === 'completed',
				priority: epic.priority,
				estimatedEffort: epic.estimatedEffort,
				dependencies: epic.dependencies,
				metadata: {
					type: 'epic',
					requirements: epic.requirements,
					acceptanceCriteria: epic.acceptanceCriteria
				}
			}
			todoItems.push(epicTodo)

			// Add tasks as sub-items
			for (const task of epic.tasks) {
				const taskTodo: TodoItem = {
					id: task.id,
					text: `Task: ${task.title}`,
					description: task.description,
					completed: task.status === 'completed',
					priority: task.priority,
					estimatedEffort: task.estimatedEffort,
					dependencies: task.dependencies,
					metadata: {
						type: 'task',
						epicId: epic.id,
						taskType: task.type,
						assignedMode: task.assignedMode,
						requirements: task.requirements,
						acceptanceCriteria: task.acceptanceCriteria
					}
				}
				todoItems.push(taskTodo)

				// Add subtasks
				for (const subtask of task.subtasks) {
					const subtaskTodo: TodoItem = {
						id: subtask.id,
						text: `Subtask: ${subtask.title}`,
						description: subtask.description,
						completed: subtask.status === 'completed',
						priority: 'medium', // Subtasks inherit from parent task
						estimatedEffort: subtask.estimatedEffort,
						dependencies: [],
						metadata: {
							type: 'subtask',
							taskId: task.id,
							epicId: epic.id,
							assignedMode: subtask.assignedMode
						}
					}
					todoItems.push(subtaskTodo)
				}
			}
		}

		return todoItems
	}

	/**
	 * Generate implementation sequence based on dependencies
	 */
	public generateImplementationSequence(): {
		phases: ImplementationPhase[]
		criticalPath: string[]
		estimatedDuration: number
	} {
		const phases: ImplementationPhase[] = []
		const allTasks = Array.from(this.tasks.values())
		
		// Topological sort based on dependencies
		const sortedTasks = this.topologicalSort(allTasks)
		
		// Group tasks into phases
		let currentPhase: ImplementationPhase = {
			id: this.generateId(),
			name: 'Phase 1: Foundation',
			description: 'Core infrastructure and setup',
			tasks: [],
			estimatedDuration: 0,
			dependencies: []
		}

		let phaseTaskCount = 0
		const maxTasksPerPhase = 5

		for (const task of sortedTasks) {
			if (phaseTaskCount >= maxTasksPerPhase) {
				phases.push(currentPhase)
				phaseTaskCount = 0
				currentPhase = {
					id: this.generateId(),
					name: `Phase ${phases.length + 1}`,
					description: `Implementation phase ${phases.length + 1}`,
					tasks: [],
					estimatedDuration: 0,
					dependencies: phases.length > 0 ? [phases[phases.length - 1].id] : []
				}
			}

			currentPhase.tasks.push(task.id)
			currentPhase.estimatedDuration += task.estimatedEffort
			phaseTaskCount++
		}

		if (currentPhase.tasks.length > 0) {
			phases.push(currentPhase)
		}

		// Calculate critical path
		const criticalPath = this.calculateCriticalPath(allTasks)
		const totalDuration = phases.reduce((sum, phase) => sum + phase.estimatedDuration, 0)

		return {
			phases,
			criticalPath,
			estimatedDuration: totalDuration
		}
	}

	private groupRequirementsByFunctionalArea(requirements: any[]): Map<string, any[]> {
		const areas = new Map<string, any[]>()

		for (const req of requirements) {
			const area = this.determineFunctionalArea(req)
			if (!areas.has(area)) {
				areas.set(area, [])
			}
			areas.get(area)!.push(req)
		}

		return areas
	}

	private determineFunctionalArea(requirement: any): string {
		// Simple categorization logic - can be enhanced with ML/NLP
		const description = requirement.description?.toLowerCase() || ''
		
		if (description.includes('user') || description.includes('auth') || description.includes('login')) {
			return 'User Management'
		}
		if (description.includes('data') || description.includes('database') || description.includes('storage')) {
			return 'Data Management'
		}
		if (description.includes('api') || description.includes('service') || description.includes('endpoint')) {
			return 'API & Services'
		}
		if (description.includes('ui') || description.includes('interface') || description.includes('frontend')) {
			return 'User Interface'
		}
		if (description.includes('security') || description.includes('permission') || description.includes('access')) {
			return 'Security'
		}
		if (description.includes('performance') || description.includes('scale') || description.includes('optimization')) {
			return 'Performance & Scalability'
		}
		
		return 'Core Functionality'
	}

	private createEpicFromFunctionalArea(area: string, requirements: any[], context: DecompositionContext): Epic {
		return {
			id: this.generateId(),
			title: area,
			description: `Implementation of ${area.toLowerCase()} functionality`,
			priority: this.calculateEpicPriority(requirements),
			status: 'planned',
			estimatedEffort: this.calculateEpicEffort(requirements),
			dependencies: [],
			requirements: requirements.map(r => r.id),
			tasks: [],
			acceptanceCriteria: this.generateEpicAcceptanceCriteria(requirements),
			createdAt: new Date(),
			updatedAt: new Date()
		}
	}

	private createCrossCuttingEpics(requirements: any[], context: DecompositionContext): Epic[] {
		const epics: Epic[] = []

		// Testing Epic
		epics.push({
			id: this.generateId(),
			title: 'Testing & Quality Assurance',
			description: 'Comprehensive testing strategy and implementation',
			priority: 'high',
			status: 'planned',
			estimatedEffort: Math.ceil(requirements.length * 0.3), // 30% of total effort
			dependencies: [],
			requirements: requirements.map(r => r.id),
			tasks: [],
			acceptanceCriteria: [
				'All features have unit tests',
				'Integration tests cover critical workflows',
				'End-to-end tests validate user journeys',
				'Code coverage meets quality standards'
			],
			createdAt: new Date(),
			updatedAt: new Date()
		})

		// Documentation Epic
		epics.push({
			id: this.generateId(),
			title: 'Documentation & Deployment',
			description: 'Technical documentation and deployment setup',
			priority: 'medium',
			status: 'planned',
			estimatedEffort: Math.ceil(requirements.length * 0.2), // 20% of total effort
			dependencies: [],
			requirements: requirements.map(r => r.id),
			tasks: [],
			acceptanceCriteria: [
				'API documentation is complete and accurate',
				'User documentation covers all features',
				'Deployment process is documented and automated',
				'Monitoring and logging are configured'
			],
			createdAt: new Date(),
			updatedAt: new Date()
		})

		return epics
	}

	private getTaskTemplatesForEpic(epic: Epic): TaskTemplate[] {
		const templates: TaskTemplate[] = []

		// Standard development tasks for any epic
		templates.push(
			{
				type: 'design',
				title: `Design ${epic.title} Architecture`,
				description: `Create detailed technical design for ${epic.title}`,
				assignedMode: 'architect',
				estimatedEffort: 3
			},
			{
				type: 'development',
				title: `Implement ${epic.title} Core`,
				description: `Develop core functionality for ${epic.title}`,
				assignedMode: 'code',
				estimatedEffort: 8
			},
			{
				type: 'testing',
				title: `Test ${epic.title}`,
				description: `Create and execute tests for ${epic.title}`,
				assignedMode: 'debug',
				estimatedEffort: 5
			}
		)

		// Add specific templates based on epic type
		if (epic.title.includes('API')) {
			templates.push({
				type: 'documentation',
				title: `Document ${epic.title} API`,
				description: `Create API documentation for ${epic.title}`,
				assignedMode: 'code',
				estimatedEffort: 2
			})
		}

		if (epic.title.includes('UI') || epic.title.includes('Interface')) {
			templates.push({
				type: 'design',
				title: `Design ${epic.title} UX`,
				description: `Create user experience design for ${epic.title}`,
				assignedMode: 'architect',
				estimatedEffort: 4
			})
		}

		return templates
	}

	private createTaskFromTemplate(epic: Epic, template: TaskTemplate, context: DecompositionContext): Task {
		return {
			id: this.generateId(),
			epicId: epic.id,
			title: template.title,
			description: template.description,
			type: template.type,
			priority: epic.priority,
			status: 'todo',
			assignedMode: template.assignedMode,
			estimatedEffort: template.estimatedEffort,
			dependencies: [],
			requirements: epic.requirements,
			subtasks: [],
			acceptanceCriteria: this.generateTaskAcceptanceCriteria(template),
			createdAt: new Date(),
			updatedAt: new Date()
		}
	}

	private getSubtaskTemplatesForTask(task: Task): SubtaskTemplate[] {
		const templates: SubtaskTemplate[] = []

		switch (task.type) {
			case 'development':
				templates.push(
					{
						title: 'Set up project structure',
						description: 'Create necessary files and directories',
						assignedMode: 'code',
						estimatedEffort: 1
					},
					{
						title: 'Implement core logic',
						description: 'Write main functionality',
						assignedMode: 'code',
						estimatedEffort: 3
					},
					{
						title: 'Add error handling',
						description: 'Implement proper error handling',
						assignedMode: 'code',
						estimatedEffort: 1
					}
				)
				break
			case 'testing':
				templates.push(
					{
						title: 'Write unit tests',
						description: 'Create comprehensive unit tests',
						assignedMode: 'debug',
						estimatedEffort: 2
					},
					{
						title: 'Write integration tests',
						description: 'Create integration test suite',
						assignedMode: 'debug',
						estimatedEffort: 2
					}
				)
				break
			case 'design':
				templates.push(
					{
						title: 'Research and analysis',
						description: 'Analyze requirements and constraints',
						assignedMode: 'architect',
						estimatedEffort: 1
					},
					{
						title: 'Create design document',
						description: 'Document the technical design',
						assignedMode: 'architect',
						estimatedEffort: 2
					}
				)
				break
		}

		return templates
	}

	private createSubtaskFromTemplate(task: Task, template: SubtaskTemplate, context: DecompositionContext): Subtask {
		return {
			id: this.generateId(),
			taskId: task.id,
			title: template.title,
			description: template.description,
			status: 'todo',
			estimatedEffort: template.estimatedEffort,
			assignedMode: template.assignedMode,
			createdAt: new Date(),
			updatedAt: new Date()
		}
	}

	private calculateEpicPriority(requirements: any[]): 'high' | 'medium' | 'low' {
		const highPriorityCount = requirements.filter(r => r.priority === 'high').length
		const totalCount = requirements.length
		
		if (highPriorityCount / totalCount > 0.5) return 'high'
		if (highPriorityCount > 0) return 'medium'
		return 'low'
	}

	private calculateEpicEffort(requirements: any[]): number {
		return requirements.reduce((sum, req) => sum + (req.estimatedEffort || 3), 0)
	}

	private generateEpicAcceptanceCriteria(requirements: any[]): string[] {
		return requirements.flatMap(req => req.acceptanceCriteria || [])
	}

	private generateTaskAcceptanceCriteria(template: TaskTemplate): string[] {
		const criteria: string[] = []
		
		switch (template.type) {
			case 'development':
				criteria.push(
					'Code follows project standards and conventions',
					'All functionality is implemented as specified',
					'Code is properly documented'
				)
				break
			case 'testing':
				criteria.push(
					'All test cases pass',
					'Code coverage meets requirements',
					'Edge cases are properly tested'
				)
				break
			case 'design':
				criteria.push(
					'Design addresses all requirements',
					'Architecture is scalable and maintainable',
					'Design is properly documented'
				)
				break
		}

		return criteria
	}

	private topologicalSort(tasks: Task[]): Task[] {
		const visited = new Set<string>()
		const visiting = new Set<string>()
		const result: Task[] = []
		const taskMap = new Map(tasks.map(t => [t.id, t]))

		const visit = (taskId: string) => {
			if (visiting.has(taskId)) {
				throw new Error(`Circular dependency detected involving task ${taskId}`)
			}
			if (visited.has(taskId)) return

			visiting.add(taskId)
			const task = taskMap.get(taskId)
			if (task) {
				for (const depId of task.dependencies) {
					if (taskMap.has(depId)) {
						visit(depId)
					}
				}
				visiting.delete(taskId)
				visited.add(taskId)
				result.push(task)
			}
		}

		for (const task of tasks) {
			if (!visited.has(task.id)) {
				visit(task.id)
			}
		}

		return result
	}

	private calculateCriticalPath(tasks: Task[]): string[] {
		// Simplified critical path calculation
		// In a real implementation, this would use proper CPM algorithm
		const sortedTasks = this.topologicalSort(tasks)
		return sortedTasks
			.filter(task => task.priority === 'high')
			.map(task => task.id)
	}

	private generateId(): string {
		return `${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
	}
}

interface TaskTemplate {
	type: 'development' | 'testing' | 'documentation' | 'research' | 'design'
	title: string
	description: string
	assignedMode?: string
	estimatedEffort: number
}

interface SubtaskTemplate {
	title: string
	description: string
	assignedMode?: string
	estimatedEffort: number
}

interface ImplementationPhase {
	id: string
	name: string
	description: string
	tasks: string[]
	estimatedDuration: number
	dependencies: string[]
}