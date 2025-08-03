import * as vscode from "vscode"
import * as path from "path"
import * as fs from "fs/promises"
import { fileExistsAtPath } from "../../utils/fs"
import { PlanningManager, PlanningSession, SpecificationDocument } from "../planning/PlanningManager"
import { RequirementsManager, RequirementItem } from "../requirements/RequirementsManager"
import { ContextAwareCodeGenerator, GeneratedCode } from "./ContextAwareCodeGenerator"
import { ImplementationProgressTracker, ImplementationProject } from "./ImplementationProgressTracker"
import { EventManager } from "../lifecycle/EventManager"

export interface CodeArtifactLink {
	id: string
	codeId: string
	artifactType: ArtifactType
	artifactId: string
	linkType: LinkType
	confidence: number // 0-100
	metadata: LinkMetadata
	createdAt: Date
	updatedAt: Date
}

export interface LinkMetadata {
	extractedFrom: string[]
	keywords: string[]
	similarity: number
	manuallyVerified: boolean
	lastValidated: Date
}

export interface TraceabilityMatrix {
	projectId: string
	requirements: RequirementTrace[]
	specifications: SpecificationTrace[]
	code: CodeTrace[]
	tests: TestTrace[]
	documentation: DocumentationTrace[]
	generatedAt: Date
}

export interface RequirementTrace {
	requirementId: string
	title: string
	description: string
	linkedSpecifications: string[]
	linkedCode: string[]
	linkedTests: string[]
	implementationStatus: ImplementationStatus
	coverage: number // 0-100
}

export interface SpecificationTrace {
	specificationId: string
	name: string
	type: string
	linkedRequirements: string[]
	linkedCode: string[]
	linkedTests: string[]
	implementationStatus: ImplementationStatus
	coverage: number // 0-100
}

export interface CodeTrace {
	codeId: string
	name: string
	filePath: string
	linkedRequirements: string[]
	linkedSpecifications: string[]
	linkedTests: string[]
	documentation: string[]
	metrics: CodeTraceMetrics
}

export interface TestTrace {
	testId: string
	name: string
	type: string
	linkedCode: string[]
	linkedRequirements: string[]
	coverage: TestCoverage
}

export interface DocumentationTrace {
	documentId: string
	name: string
	type: string
	linkedCode: string[]
	linkedRequirements: string[]
	linkedSpecifications: string[]
	completeness: number // 0-100
}

export interface CodeTraceMetrics {
	linesOfCode: number
	complexity: number
	maintainability: number
	testCoverage: number
	documentationCoverage: number
}

export interface TestCoverage {
	lines: number
	branches: number
	functions: number
	statements: number
}

export interface ImpactAnalysis {
	changeId: string
	changeType: ChangeType
	affectedArtifacts: AffectedArtifact[]
	riskLevel: RiskLevel
	estimatedEffort: number // hours
	recommendations: string[]
	generatedAt: Date
}

export interface AffectedArtifact {
	id: string
	type: ArtifactType
	name: string
	impactType: ImpactType
	severity: ImpactSeverity
	description: string
	requiredActions: string[]
}

export interface CodeDocumentation {
	id: string
	codeId: string
	type: DocumentationType
	content: string
	format: DocumentationFormat
	generatedFrom: string[]
	lastUpdated: Date
	version: number
}

export interface DocumentationTemplate {
	id: string
	name: string
	type: DocumentationType
	template: string
	variables: string[]
	applicableLanguages: string[]
	metadata: TemplateMetadata
}

export interface TemplateMetadata {
	category: string
	complexity: 'simple' | 'medium' | 'complex'
	estimatedTime: number
	requiredData: string[]
}

export enum ArtifactType {
	Requirement = 'requirement',
	Specification = 'specification',
	Code = 'code',
	Test = 'test',
	Documentation = 'documentation'
}

export enum LinkType {
	Implements = 'implements',
	Tests = 'tests',
	Documents = 'documents',
	DependsOn = 'depends_on',
	Validates = 'validates',
	Derives = 'derives'
}

export enum ImplementationStatus {
	NotStarted = 'not_started',
	InProgress = 'in_progress',
	Completed = 'completed',
	Partial = 'partial',
	Outdated = 'outdated'
}

export enum ChangeType {
	RequirementChange = 'requirement_change',
	SpecificationChange = 'specification_change',
	CodeChange = 'code_change',
	TestChange = 'test_change',
	DocumentationChange = 'documentation_change'
}

export enum ImpactType {
	Direct = 'direct',
	Indirect = 'indirect',
	Cascading = 'cascading'
}

export enum ImpactSeverity {
	Low = 'low',
	Medium = 'medium',
	High = 'high',
	Critical = 'critical'
}

export enum RiskLevel {
	Low = 'low',
	Medium = 'medium',
	High = 'high',
	Critical = 'critical'
}

export enum DocumentationType {
	API = 'api',
	UserGuide = 'user_guide',
	TechnicalSpec = 'technical_spec',
	CodeComments = 'code_comments',
	README = 'readme',
	Architecture = 'architecture',
	Deployment = 'deployment'
}

export enum DocumentationFormat {
	Markdown = 'markdown',
	HTML = 'html',
	PDF = 'pdf',
	JSON = 'json',
	OpenAPI = 'openapi'
}

export class CodePlanningIntegration {
	private static instance: CodePlanningIntegration
	private workspaceRoot: string
	private planningManager: PlanningManager
	private requirementsManager: RequirementsManager
	private codeGenerator: ContextAwareCodeGenerator
	private progressTracker: ImplementationProgressTracker
	private eventManager: EventManager
	private links: Map<string, CodeArtifactLink> = new Map()
	private documentationTemplates: Map<string, DocumentationTemplate> = new Map()

	private constructor(workspaceRoot: string, context: vscode.ExtensionContext) {
		this.workspaceRoot = workspaceRoot
		this.planningManager = PlanningManager.getInstance(context, workspaceRoot)
		this.requirementsManager = RequirementsManager.getInstance(workspaceRoot)
		this.codeGenerator = ContextAwareCodeGenerator.getInstance(workspaceRoot, context)
		this.progressTracker = ImplementationProgressTracker.getInstance(workspaceRoot, context)
		this.eventManager = EventManager.getInstance()
		
		this.initializeDocumentationTemplates()
	}

	public static getInstance(workspaceRoot: string, context: vscode.ExtensionContext): CodePlanningIntegration {
		if (!CodePlanningIntegration.instance) {
			CodePlanningIntegration.instance = new CodePlanningIntegration(workspaceRoot, context)
		}
		return CodePlanningIntegration.instance
	}

	/**
	 * Create automatic links between code and planning artifacts
	 */
	public async createAutomaticLinks(codeId: string): Promise<CodeArtifactLink[]> {
		const generatedCode = await this.getGeneratedCode(codeId)
		if (!generatedCode) {
			throw new Error(`Generated code ${codeId} not found`)
		}

		const links: CodeArtifactLink[] = []

		// Link to requirements
		const requirementLinks = await this.linkToRequirements(generatedCode)
		links.push(...requirementLinks)

		// Link to specifications
		const specificationLinks = await this.linkToSpecifications(generatedCode)
		links.push(...specificationLinks)

		// Store links
		for (const link of links) {
			this.links.set(link.id, link)
			await this.persistLink(link)
		}

		this.eventManager.emitLifecycleEvent('code:links_created', {
			codeId,
			linkCount: links.length,
			requirementLinks: requirementLinks.length,
			specificationLinks: specificationLinks.length
		}, 'code_integration')

		return links
	}

	/**
	 * Generate traceability matrix for a project
	 */
	public async generateTraceabilityMatrix(projectId: string): Promise<TraceabilityMatrix> {
		const project = await this.getImplementationProject(projectId)
		if (!project) {
			throw new Error(`Implementation project ${projectId} not found`)
		}

		const matrix: TraceabilityMatrix = {
			projectId,
			requirements: [],
			specifications: [],
			code: [],
			tests: [],
			documentation: [],
			generatedAt: new Date()
		}

		// Build requirement traces
		if (project.requirementsSessionId) {
			const reqSession = await this.requirementsManager.getSession(project.requirementsSessionId)
			if (reqSession) {
				matrix.requirements = await this.buildRequirementTraces(reqSession.requirements, project)
			}
		}

		// Build specification traces
		if (project.planningSessionId) {
			const planningSession = await this.planningManager.getSession(project.planningSessionId)
			if (planningSession) {
				matrix.specifications = await this.buildSpecificationTraces(planningSession.specifications, project)
			}
		}

		// Build code traces
		matrix.code = await this.buildCodeTraces(project)

		// Build test traces
		matrix.tests = await this.buildTestTraces(project)

		// Build documentation traces
		matrix.documentation = await this.buildDocumentationTraces(project)

		return matrix
	}

	/**
	 * Perform impact analysis for changes
	 */
	public async performImpactAnalysis(
		changeType: ChangeType,
		artifactId: string,
		changeDescription: string
	): Promise<ImpactAnalysis> {
		const analysis: ImpactAnalysis = {
			changeId: this.generateChangeId(),
			changeType,
			affectedArtifacts: [],
			riskLevel: RiskLevel.Low,
			estimatedEffort: 0,
			recommendations: [],
			generatedAt: new Date()
		}

		// Find all links related to the changed artifact
		const relatedLinks = Array.from(this.links.values()).filter(link =>
			link.artifactId === artifactId ||
			(link.artifactType === ArtifactType.Code && link.codeId === artifactId)
		)

		// Analyze impact on each linked artifact
		for (const link of relatedLinks) {
			const affectedArtifact = await this.analyzeArtifactImpact(link, changeType, changeDescription)
			if (affectedArtifact) {
				analysis.affectedArtifacts.push(affectedArtifact)
			}
		}

		// Calculate overall risk level
		analysis.riskLevel = this.calculateOverallRisk(analysis.affectedArtifacts)

		// Estimate effort
		analysis.estimatedEffort = this.estimateChangeEffort(analysis.affectedArtifacts)

		// Generate recommendations
		analysis.recommendations = this.generateChangeRecommendations(analysis)

		this.eventManager.emitLifecycleEvent('code:impact_analysis', {
			changeId: analysis.changeId,
			changeType,
			affectedCount: analysis.affectedArtifacts.length,
			riskLevel: analysis.riskLevel
		}, 'code_integration')

		return analysis
	}

	/**
	 * Generate documentation from code and planning artifacts
	 */
	public async generateDocumentation(
		codeId: string,
		templateId: string,
		outputPath: string
	): Promise<CodeDocumentation> {
		const template = this.documentationTemplates.get(templateId)
		if (!template) {
			throw new Error(`Documentation template ${templateId} not found`)
		}

		const generatedCode = await this.getGeneratedCode(codeId)
		if (!generatedCode) {
			throw new Error(`Generated code ${codeId} not found`)
		}

		// Gather data for documentation generation
		const documentationData = await this.gatherDocumentationData(generatedCode)

		// Process template
		const content = await this.processDocumentationTemplate(template, documentationData)

		const documentation: CodeDocumentation = {
			id: this.generateDocumentationId(),
			codeId,
			type: template.type,
			content,
			format: DocumentationFormat.Markdown,
			generatedFrom: [templateId, codeId],
			lastUpdated: new Date(),
			version: 1
		}

		// Write documentation to file
		await this.writeDocumentation(documentation, outputPath)

		this.eventManager.emitLifecycleEvent('code:documentation_generated', {
			documentationId: documentation.id,
			codeId,
			templateId,
			type: template.type
		}, 'code_integration')

		return documentation
	}

	/**
	 * Update code documentation when planning artifacts change
	 */
	public async updateDocumentationFromChanges(
		artifactType: ArtifactType,
		artifactId: string
	): Promise<CodeDocumentation[]> {
		const updatedDocs: CodeDocumentation[] = []

		// Find all code linked to the changed artifact
		const relatedLinks = Array.from(this.links.values()).filter(link =>
			link.artifactType === artifactType && link.artifactId === artifactId
		)

		for (const link of relatedLinks) {
			// Find documentation for this code
			const existingDocs = await this.findDocumentationForCode(link.codeId)
			
			for (const doc of existingDocs) {
				// Regenerate documentation
				const updatedDoc = await this.regenerateDocumentation(doc)
				updatedDocs.push(updatedDoc)
			}
		}

		return updatedDocs
	}

	/**
	 * Validate code against specifications
	 */
	public async validateCodeAgainstSpecifications(codeId: string): Promise<{
		valid: boolean
		violations: SpecificationViolation[]
		coverage: number
	}> {
		const generatedCode = await this.getGeneratedCode(codeId)
		if (!generatedCode) {
			throw new Error(`Generated code ${codeId} not found`)
		}

		const violations: SpecificationViolation[] = []
		let totalChecks = 0
		let passedChecks = 0

		// Find linked specifications
		const specLinks = Array.from(this.links.values()).filter(link =>
			link.codeId === codeId && link.artifactType === ArtifactType.Specification
		)

		for (const link of specLinks) {
			const specification = await this.getSpecification(link.artifactId)
			if (specification) {
				const specViolations = await this.validateAgainstSpecification(generatedCode, specification)
				violations.push(...specViolations)
				
				totalChecks += 10 // Assume 10 checks per specification
				passedChecks += (10 - specViolations.length)
			}
		}

		const coverage = totalChecks > 0 ? (passedChecks / totalChecks) * 100 : 0

		return {
			valid: violations.length === 0,
			violations,
			coverage
		}
	}

	/**
	 * Get code coverage for requirements
	 */
	public async getRequirementCoverage(requirementId: string): Promise<{
		coverage: number
		implementedBy: string[]
		testedBy: string[]
		documentedBy: string[]
	}> {
		const implementedBy: string[] = []
		const testedBy: string[] = []
		const documentedBy: string[] = []

		// Find all links to this requirement
		const links = Array.from(this.links.values()).filter(link =>
			link.artifactType === ArtifactType.Requirement && link.artifactId === requirementId
		)

		for (const link of links) {
			switch (link.linkType) {
				case LinkType.Implements:
					implementedBy.push(link.codeId)
					break
				case LinkType.Tests:
					testedBy.push(link.codeId)
					break
				case LinkType.Documents:
					documentedBy.push(link.codeId)
					break
			}
		}

		// Calculate coverage based on implementation, testing, and documentation
		const implementationScore = implementedBy.length > 0 ? 40 : 0
		const testingScore = testedBy.length > 0 ? 35 : 0
		const documentationScore = documentedBy.length > 0 ? 25 : 0
		const coverage = implementationScore + testingScore + documentationScore

		return {
			coverage,
			implementedBy,
			testedBy,
			documentedBy
		}
	}

	private async linkToRequirements(generatedCode: GeneratedCode): Promise<CodeArtifactLink[]> {
		const links: CodeArtifactLink[] = []

		// Use the requirements already linked in metadata
		for (const requirementId of generatedCode.metadata.requirements) {
			const link: CodeArtifactLink = {
				id: this.generateLinkId(),
				codeId: generatedCode.id,
				artifactType: ArtifactType.Requirement,
				artifactId: requirementId,
				linkType: LinkType.Implements,
				confidence: 90, // High confidence since it was explicitly generated
				metadata: {
					extractedFrom: ['generation_metadata'],
					keywords: [],
					similarity: 90,
					manuallyVerified: false,
					lastValidated: new Date()
				},
				createdAt: new Date(),
				updatedAt: new Date()
			}
			links.push(link)
		}

		return links
	}

	private async linkToSpecifications(generatedCode: GeneratedCode): Promise<CodeArtifactLink[]> {
		const links: CodeArtifactLink[] = []

		// Use the specifications already linked in metadata
		for (const specificationId of generatedCode.metadata.specifications) {
			const link: CodeArtifactLink = {
				id: this.generateLinkId(),
				codeId: generatedCode.id,
				artifactType: ArtifactType.Specification,
				artifactId: specificationId,
				linkType: LinkType.Implements,
				confidence: 95, // Very high confidence since it was explicitly generated
				metadata: {
					extractedFrom: ['generation_metadata'],
					keywords: [],
					similarity: 95,
					manuallyVerified: false,
					lastValidated: new Date()
				},
				createdAt: new Date(),
				updatedAt: new Date()
			}
			links.push(link)
		}

		return links
	}

	private async buildRequirementTraces(
		requirements: RequirementItem[],
		project: ImplementationProject
	): Promise<RequirementTrace[]> {
		const traces: RequirementTrace[] = []

		for (const requirement of requirements) {
			const coverage = await this.getRequirementCoverage(requirement.id)
			
			const trace: RequirementTrace = {
				requirementId: requirement.id,
				title: requirement.title || requirement.description.substring(0, 50),
				description: requirement.description,
				linkedSpecifications: await this.findLinkedSpecifications(requirement.id),
				linkedCode: coverage.implementedBy,
				linkedTests: coverage.testedBy,
				implementationStatus: this.determineImplementationStatus(coverage.coverage),
				coverage: coverage.coverage
			}
			traces.push(trace)
		}

		return traces
	}

	private async buildSpecificationTraces(
		specifications: SpecificationDocument[],
		project: ImplementationProject
	): Promise<SpecificationTrace[]> {
		const traces: SpecificationTrace[] = []

		for (const specification of specifications) {
			const linkedCode = await this.findLinkedCode(ArtifactType.Specification, specification.id)
			const linkedRequirements = await this.findLinkedRequirements(specification.id)
			const linkedTests = await this.findLinkedTests(ArtifactType.Specification, specification.id)
			
			const coverage = this.calculateSpecificationCoverage(linkedCode, linkedTests)
			
			const trace: SpecificationTrace = {
				specificationId: specification.id,
				name: specification.name,
				type: specification.type,
				linkedRequirements,
				linkedCode,
				linkedTests,
				implementationStatus: this.determineImplementationStatus(coverage),
				coverage
			}
			traces.push(trace)
		}

		return traces
	}

	private async buildCodeTraces(project: ImplementationProject): Promise<CodeTrace[]> {
		const traces: CodeTrace[] = []

		for (const component of project.components) {
			for (const codeId of component.generatedCode) {
				const generatedCode = await this.getGeneratedCode(codeId)
				if (generatedCode) {
					const trace: CodeTrace = {
						codeId,
						name: generatedCode.name,
						filePath: generatedCode.filePath,
						linkedRequirements: generatedCode.metadata.requirements,
						linkedSpecifications: generatedCode.metadata.specifications,
						linkedTests: generatedCode.tests?.map(t => t.id) || [],
						documentation: generatedCode.documentation ? [generatedCode.documentation] : [],
						metrics: {
							linesOfCode: generatedCode.metadata.linesOfCode,
							complexity: generatedCode.metadata.estimatedComplexity,
							maintainability: generatedCode.metadata.maintainabilityIndex,
							testCoverage: generatedCode.metadata.testCoverage || 0,
							documentationCoverage: generatedCode.documentation ? 100 : 0
						}
					}
					traces.push(trace)
				}
			}
		}

		return traces
	}

	private async buildTestTraces(project: ImplementationProject): Promise<TestTrace[]> {
		const traces: TestTrace[] = []

		for (const component of project.components) {
			for (const testSuite of component.tests) {
				const trace: TestTrace = {
					testId: testSuite.id,
					name: testSuite.name,
					type: testSuite.type,
					linkedCode: component.generatedCode,
					linkedRequirements: component.requirements,
					coverage: {
						lines: testSuite.coverage,
						branches: testSuite.coverage * 0.8, // Estimate
						functions: testSuite.coverage * 0.9, // Estimate
						statements: testSuite.coverage
					}
				}
				traces.push(trace)
			}
		}

		return traces
	}

	private async buildDocumentationTraces(project: ImplementationProject): Promise<DocumentationTrace[]> {
		const traces: DocumentationTrace[] = []

		for (const component of project.components) {
			if (component.documentation) {
				const trace: DocumentationTrace = {
					documentId: `doc_${component.id}`,
					name: `${component.name} Documentation`,
					type: 'component',
					linkedCode: component.generatedCode,
					linkedRequirements: component.requirements,
					linkedSpecifications: component.specifications,
					completeness: component.documentation.length > 100 ? 80 : 40 // Simple heuristic
				}
				traces.push(trace)
			}
		}

		return traces
	}

	private async analyzeArtifactImpact(
		link: CodeArtifactLink,
		changeType: ChangeType,
		changeDescription: string
	): Promise<AffectedArtifact | null> {
		// Determine impact based on link type and change type
		let impactType: ImpactType = ImpactType.Indirect
		let severity: ImpactSeverity = ImpactSeverity.Low

		if (link.linkType === LinkType.Implements) {
			impactType = ImpactType.Direct
			severity = ImpactSeverity.Medium
		}

		if (changeType === ChangeType.RequirementChange && link.artifactType === ArtifactType.Requirement) {
			severity = ImpactSeverity.High
		}

		const artifact = await this.getArtifactInfo(link.artifactType, link.artifactId)
		if (!artifact) {
			return null
		}

		return {
			id: link.artifactId,
			type: link.artifactType,
			name: artifact.name,
			impactType,
			severity,
			description: `${changeType} may affect this ${link.artifactType}`,
			requiredActions: this.generateRequiredActions(impactType, severity, link.linkType)
		}
	}

	private calculateOverallRisk(affectedArtifacts: AffectedArtifact[]): RiskLevel {
		if (affectedArtifacts.some(a => a.severity === ImpactSeverity.Critical)) {
			return RiskLevel.Critical
		}
		if (affectedArtifacts.some(a => a.severity === ImpactSeverity.High)) {
			return RiskLevel.High
		}
		if (affectedArtifacts.some(a => a.severity === ImpactSeverity.Medium)) {
			return RiskLevel.Medium
		}
		return RiskLevel.Low
	}

	private estimateChangeEffort(affectedArtifacts: AffectedArtifact[]): number {
		let totalHours = 0

		for (const artifact of affectedArtifacts) {
			switch (artifact.severity) {
				case ImpactSeverity.Critical:
					totalHours += 16
					break
				case ImpactSeverity.High:
					totalHours += 8
					break
				case ImpactSeverity.Medium:
					totalHours += 4
					break
				case ImpactSeverity.Low:
					totalHours += 1
					break
			}
		}

		return totalHours
	}

	private generateChangeRecommendations(analysis: ImpactAnalysis): string[] {
		const recommendations: string[] = []

		if (analysis.riskLevel === RiskLevel.Critical) {
			recommendations.push('Consider breaking this change into smaller, incremental changes')
			recommendations.push('Conduct thorough testing before deployment')
		}

		if (analysis.affectedArtifacts.length > 10) {
			recommendations.push('Review the scope of this change - it affects many artifacts')
		}

		const codeArtifacts = analysis.affectedArtifacts.filter(a => a.type === ArtifactType.Code)
		if (codeArtifacts.length > 0) {
			recommendations.push('Update unit tests for affected code components')
			recommendations.push('Update documentation for modified components')
		}

		return recommendations
	}

	private async gatherDocumentationData(generatedCode: GeneratedCode): Promise<Record<string, any>> {
		const data: Record<string, any> = {
			name: generatedCode.name,
			language: generatedCode.language,
			framework: generatedCode.framework,
			filePath: generatedCode.filePath,
			content: generatedCode.content,
			dependencies: generatedCode.dependencies,
			createdAt: generatedCode.createdAt,
			updatedAt: generatedCode.updatedAt
		}

		// Add linked requirements
		const requirements = await this.getLinkedRequirements(generatedCode.id)
		data.requirements = requirements

		// Add linked specifications
		const specifications = await this.getLinkedSpecifications(generatedCode.id)
		data.specifications = specifications

		// Add code metrics
		data.metrics = generatedCode.metadata

		return data
	}

	private async processDocumentationTemplate(
		template: DocumentationTemplate,
		data: Record<string, any>
	): Promise<string> {
		let content = template.template

		// Replace variables
		for (const variable of template.variables) {
			const regex = new RegExp(`\\{\\{${variable}\\}\\}`, 'g')
			const value = data[variable] || ''
			content = content.replace(regex, this.formatDocumentationValue(value))
		}

		// Process conditional blocks
		content = this.processDocumentationConditionals(content, data)

		// Process loops
		content = this.processDocumentationLoops(content, data)

		return content
	}

	private processDocumentationConditionals(content: string, data: Record<string, any>): string {
		const conditionalRegex = /\{\{#if\s+(.+?)\}\}([\s\S]*?)\{\{\/if\}\}/g
		
		return content.replace(conditionalRegex, (match, condition, block) => {
			try {
				const result = this.evaluateDocumentationCondition(condition, data)
				return result ? block : ''
			} catch (error) {
				console.warn(`Failed to evaluate documentation condition: ${condition}`, error)
				return ''
			}
		})
	}

	private processDocumentationLoops(content: string, data: Record<string, any>): string {
		const loopRegex = /\{\{#each\s+(.+?)\s+as\s+(.+?)\}\}([\s\S]*?)\{\{\/each\}\}/g
		
		return content.replace(loopRegex, (match, arrayName, itemName, block) => {
			try {
				const array = data[arrayName]
				if (!Array.isArray(array)) {
					return ''
				}

				return array.map(item => {
					const itemData = { ...data, [itemName]: item }
					return this.processDocumentationTemplate({ template: block } as DocumentationTemplate, itemData)
				}).join('')
			} catch (error) {
				console.warn(`Failed to process documentation loop: ${arrayName}`, error)
				return ''
			}
		})
	}

	private evaluateDocumentationCondition(condition: string, data: Record<string, any>): boolean {
		try {
			const processedCondition = condition.replace(/\b(\w+)\b/g, (match) => {
				if (match in data) {
					return JSON.stringify(data[match])
				}
				return match
			})
			return eval(processedCondition)
		} catch (error) {
			return false
		}
	}

	private formatDocumentationValue(value: any): string {
		if (Array.isArray(value)) {
			return value.map(item => `- ${item}`).join('\n')
		}
		if (typeof value === 'object' && value !== null) {
			return JSON.stringify(value, null, 2)
		}
		return String(value)
	}

	private async writeDocumentation(documentation: CodeDocumentation, outputPath: string): Promise<void> {
		try {
			const fullPath = path.join(this.workspaceRoot, outputPath)
			await this.ensureDirectoryExists(path.dirname(fullPath))
			await fs.writeFile(fullPath, documentation.content, 'utf-8')
		} catch (error) {
			console.error(`Failed to write documentation ${documentation.id}:`, error)
			throw error
		}
	}

	private determineImplementationStatus(coverage: number): ImplementationStatus {
		if (coverage === 0) return ImplementationStatus.NotStarted
		if (coverage < 50) return ImplementationStatus.InProgress
		if (coverage < 100) return ImplementationStatus.Partial
		return ImplementationStatus.Completed
	}

	private calculateSpecificationCoverage(linkedCode: string[], linkedTests: string[]): number {
		// Simple heuristic: 60% for code implementation, 40% for tests
		const codeScore = linkedCode.length > 0 ? 60 : 0
		const testScore = linkedTests.length > 0 ? 40 : 0
		return codeScore + testScore
	}

	private generateRequiredActions(
		impactType: ImpactType,
		severity: ImpactSeverity,
		linkType: LinkType
	): string[] {
		const actions: string[] = []

		if (impactType === ImpactType.Direct) {
			actions.push('Review and update implementation')
		}

		if (severity === ImpactSeverity.High || severity === ImpactSeverity.Critical) {
			actions.push('Conduct thorough testing')
			actions.push('Update documentation')
		}

		if (linkType === LinkType.Tests) {
			actions.push('Update test cases')
		}

		return actions
	}

	private initializeDocumentationTemplates(): void {
		// API Documentation Template
		this.documentationTemplates.set('api-docs', {
			id: 'api-docs',
			name: 'API Documentation',
			type: DocumentationType.API,
			template: `# {{name}} API Documentation

## Overview
{{description}}

## Endpoints

{{#each endpoints as endpoint}}
### {{endpoint.method}} {{endpoint.path}}

{{endpoint.description}}

**Parameters:**
{{#each endpoint.parameters as param}}
- \`{{param.name}}\` ({{param.type}}) - {{param.description}}
{{/each}}

**Response:**
\`\`\`json
{{endpoint.responseExample}}
\`\`\`

{{/each}}

## Generated Information
- **Language:** {{language}}
- **Framework:** {{framework}}
- **Generated:** {{createdAt}}
- **Last Updated:** {{updatedAt}}
`,
			variables: ['name', 'description', 'endpoints', 'language', 'framework', 'createdAt', 'updatedAt'],
			applicableLanguages: ['typescript', 'javascript', 'python', 'java'],
			metadata: {
				category: 'api',
				complexity: 'medium',
				estimatedTime: 30,
				requiredData: ['endpoints', 'parameters', 'responses']
			}
		})

		// README Template
		this.documentationTemplates.set('readme', {
			id: 'readme',
			name: 'README Documentation',
			type: DocumentationType.README,
			template: `# {{name}}

{{description}}

## Installation

\`\`\`bash
npm install {{name}}
\`\`\`

## Usage

\`\`\`{{language}}
{{usageExample}}
\`\`\`

## Features

{{#each features as feature}}
- {{feature}}
{{/each}}

## Requirements

{{#each requirements as requirement}}
- {{requirement.description}}
{{/each}}

## Dependencies

{{#each dependencies as dependency}}
- {{dependency}}
{{/each}}

## Contributing

Please read our contributing guidelines before submitting pull requests.

## License

This project is licensed under the MIT License.

---

*Generated automatically from code and planning artifacts*
*Last updated: {{updatedAt}}*
`,
			variables: ['name', 'description', 'language', 'usageExample', 'features', 'requirements', 'dependencies', 'updatedAt'],
			applicableLanguages: ['typescript', 'javascript', 'python', 'java', 'go', 'rust'],
			metadata: {
				category: 'general',
				complexity: 'simple',
				estimatedTime: 15,
				requiredData: ['name', 'description', 'dependencies']
			}
		})
	}

	// Helper methods that would need to be implemented
	private async getGeneratedCode(codeId: string): Promise<GeneratedCode | null> {
		// This would integrate with the ContextAwareCodeGenerator
		return null
	}

	private async getImplementationProject(projectId: string): Promise<ImplementationProject | null> {
		// This would integrate with the ImplementationProgressTracker
		return null
	}

	private async getSpecification(specificationId: string): Promise<SpecificationDocument | null> {
		// This would integrate with the PlanningManager
		return null
	}

	private async validateAgainstSpecification(
		code: GeneratedCode,
		specification: SpecificationDocument
	): Promise<SpecificationViolation[]> {
		// This would perform actual validation
		return []
	}

	private async findLinkedSpecifications(requirementId: string): Promise<string[]> {
		return Array.from(this.links.values())
			.filter(link => 
				link.artifactType === ArtifactType.Requirement && 
				link.artifactId === requirementId
			)
			.map(link => link.codeId)
	}

	private async findLinkedCode(artifactType: ArtifactType, artifactId: string): Promise<string[]> {
		return Array.from(this.links.values())
			.filter(link => 
				link.artifactType === artifactType && 
				link.artifactId === artifactId
			)
			.map(link => link.codeId)
	}

	private async findLinkedRequirements(specificationId: string): Promise<string[]> {
		return Array.from(this.links.values())
			.filter(link => 
				link.artifactType === ArtifactType.Specification && 
				link.artifactId === specificationId
			)
			.map(link => link.codeId)
	}

	private async findLinkedTests(artifactType: ArtifactType, artifactId: string): Promise<string[]> {
		return Array.from(this.links.values())
			.filter(link => 
				link.artifactType === artifactType && 
				link.artifactId === artifactId &&
				link.linkType === LinkType.Tests
			)
			.map(link => link.codeId)
	}

	private async findDocumentationForCode(codeId: string): Promise<CodeDocumentation[]> {
		// This would find existing documentation
		return []
	}

	private async regenerateDocumentation(doc: CodeDocumentation): Promise<CodeDocumentation> {
		// This would regenerate documentation
		return doc
	}

	private async getLinkedRequirements(codeId: string): Promise<RequirementItem[]> {
		// This would get linked requirements
		return []
	}

	private async getLinkedSpecifications(codeId: string): Promise<SpecificationDocument[]> {
		// This would get linked specifications
		return []
	}

	private async getArtifactInfo(artifactType: ArtifactType, artifactId: string): Promise<{ name: string } | null> {
		// This would get artifact information
		return { name: `Artifact ${artifactId}` }
	}

	private async persistLink(link: CodeArtifactLink): Promise<void> {
		try {
			const linkPath = path.join(
				this.workspaceRoot,
				'.kiro',
				'code-links',
				`${link.id}.json`
			)

			await this.ensureDirectoryExists(path.dirname(linkPath))
			await fs.writeFile(linkPath, JSON.stringify(link, null, 2), 'utf-8')
		} catch (error) {
			console.error(`Failed to persist code link ${link.id}:`, error)
		}
	}

	private async ensureDirectoryExists(dirPath: string): Promise<void> {
		try {
			await fs.mkdir(dirPath, { recursive: true })
		} catch (error) {
			// Directory might already exist
		}
	}

	private generateLinkId(): string {
		return `link_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
	}

	private generateChangeId(): string {
		return `change_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
	}

	private generateDocumentationId(): string {
		return `doc_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
	}
}

// Additional interfaces for validation
export interface SpecificationViolation {
	type: 'missing_implementation' | 'incorrect_implementation' | 'missing_validation'
	severity: 'low' | 'medium' | 'high' | 'critical'
	description: string
	location: string
	suggestion: string
}