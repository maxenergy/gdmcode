/**
 * User personas for User Acceptance Testing
 * These represent different types of developers who will use the Agent Lifecycle System
 */

import { UserPersona } from './types'

export const USER_PERSONAS: Record<string, UserPersona> = {
	juniorDeveloper: {
		id: 'junior-developer',
		name: 'Alex Chen',
		description: 'Junior developer with 1-2 years of experience, eager to learn and improve',
		experience: 'junior',
		skills: [
			'JavaScript/TypeScript basics',
			'React fundamentals',
			'Git basics',
			'Basic testing concepts',
			'HTML/CSS'
		],
		goals: [
			'Learn best practices and coding standards',
			'Understand complex codebases quickly',
			'Write clean, maintainable code',
			'Gain confidence in debugging',
			'Improve development speed'
		],
		painPoints: [
			'Overwhelmed by large codebases',
			'Uncertain about best practices',
			'Struggles with complex debugging',
			'Needs guidance on architecture decisions',
			'Worried about making mistakes'
		],
		preferences: {
			workflowStyle: 'guided',
			feedbackLevel: 'detailed',
			automationPreference: 'medium'
		}
	},

	midLevelDeveloper: {
		id: 'mid-level-developer',
		name: 'Jordan Smith',
		description: 'Mid-level developer with 3-5 years of experience, balancing independence and learning',
		experience: 'mid',
		skills: [
			'Full-stack development',
			'Multiple programming languages',
			'Database design',
			'API development',
			'Testing strategies',
			'Code review practices'
		],
		goals: [
			'Increase development efficiency',
			'Learn advanced patterns and practices',
			'Mentor junior developers',
			'Contribute to architectural decisions',
			'Improve code quality'
		],
		painPoints: [
			'Balancing speed vs. quality',
			'Keeping up with new technologies',
			'Managing technical debt',
			'Context switching between projects',
			'Estimating task complexity'
		],
		preferences: {
			workflowStyle: 'flexible',
			feedbackLevel: 'moderate',
			automationPreference: 'high'
		}
	},

	seniorDeveloper: {
		id: 'senior-developer',
		name: 'Morgan Taylor',
		description: 'Senior developer with 6+ years of experience, focused on efficiency and quality',
		experience: 'senior',
		skills: [
			'Advanced programming concepts',
			'System architecture',
			'Performance optimization',
			'Security best practices',
			'DevOps and deployment',
			'Team leadership',
			'Code review and mentoring'
		],
		goals: [
			'Maximize development efficiency',
			'Maintain high code quality standards',
			'Share knowledge with team',
			'Drive technical decisions',
			'Optimize development processes'
		],
		painPoints: [
			'Repetitive tasks and boilerplate',
			'Context switching overhead',
			'Maintaining consistency across projects',
			'Balancing feature delivery with technical excellence',
			'Managing technical debt'
		],
		preferences: {
			workflowStyle: 'efficient',
			feedbackLevel: 'minimal',
			automationPreference: 'high'
		}
	},

	teamLead: {
		id: 'team-lead',
		name: 'Casey Rodriguez',
		description: 'Technical team lead responsible for code quality, team productivity, and project delivery',
		experience: 'lead',
		skills: [
			'Technical leadership',
			'Project management',
			'Code quality assurance',
			'Team mentoring',
			'Stakeholder communication',
			'Process optimization',
			'Risk management'
		],
		goals: [
			'Ensure team productivity and quality',
			'Maintain coding standards across team',
			'Facilitate knowledge sharing',
			'Optimize development workflows',
			'Deliver projects on time and budget'
		],
		painPoints: [
			'Inconsistent code quality across team',
			'Difficulty tracking project progress',
			'Balancing individual and team needs',
			'Managing technical debt across projects',
			'Ensuring knowledge transfer'
		],
		preferences: {
			workflowStyle: 'flexible',
			feedbackLevel: 'moderate',
			automationPreference: 'high'
		}
	},

	devopsEngineer: {
		id: 'devops-engineer',
		name: 'Riley Kim',
		description: 'DevOps engineer focused on deployment, monitoring, and system reliability',
		experience: 'senior',
		skills: [
			'Infrastructure as Code',
			'CI/CD pipelines',
			'Container orchestration',
			'Monitoring and observability',
			'Security practices',
			'Performance optimization',
			'Incident response'
		],
		goals: [
			'Ensure reliable deployments',
			'Optimize system performance',
			'Maintain security standards',
			'Automate operational tasks',
			'Improve system observability'
		],
		painPoints: [
			'Complex deployment processes',
			'Inconsistent environments',
			'Manual operational tasks',
			'Difficulty troubleshooting issues',
			'Balancing stability with innovation'
		],
		preferences: {
			workflowStyle: 'efficient',
			feedbackLevel: 'minimal',
			automationPreference: 'high'
		}
	},

	freelanceDeveloper: {
		id: 'freelance-developer',
		name: 'Avery Johnson',
		description: 'Freelance developer working on multiple projects with varying requirements',
		experience: 'senior',
		skills: [
			'Rapid prototyping',
			'Multiple technology stacks',
			'Client communication',
			'Project estimation',
			'Quality delivery under pressure',
			'Self-directed learning'
		],
		goals: [
			'Deliver high-quality work quickly',
			'Adapt to different project requirements',
			'Maintain consistent quality across clients',
			'Learn new technologies efficiently',
			'Build long-term client relationships'
		],
		painPoints: [
			'Context switching between projects',
			'Inconsistent project setups',
			'Limited time for learning new tools',
			'Pressure to deliver quickly',
			'Working alone without team support'
		],
		preferences: {
			workflowStyle: 'efficient',
			feedbackLevel: 'moderate',
			automationPreference: 'high'
		}
	},

	openSourceMaintainer: {
		id: 'opensource-maintainer',
		name: 'Sam Patel',
		description: 'Open source project maintainer managing community contributions and project evolution',
		experience: 'senior',
		skills: [
			'Community management',
			'Code review at scale',
			'Documentation writing',
			'Issue triage',
			'Release management',
			'Backward compatibility',
			'API design'
		],
		goals: [
			'Maintain project quality and consistency',
			'Facilitate community contributions',
			'Ensure comprehensive documentation',
			'Manage project roadmap',
			'Build sustainable project governance'
		],
		painPoints: [
			'Reviewing large volumes of contributions',
			'Maintaining documentation currency',
			'Balancing feature requests with stability',
			'Managing contributor onboarding',
			'Ensuring consistent code quality'
		],
		preferences: {
			workflowStyle: 'flexible',
			feedbackLevel: 'detailed',
			automationPreference: 'high'
		}
	}
}

export const PERSONA_GROUPS = {
	byExperience: {
		junior: ['junior-developer'],
		mid: ['mid-level-developer'],
		senior: ['senior-developer', 'devops-engineer', 'freelance-developer', 'opensource-maintainer'],
		lead: ['team-lead']
	},
	byWorkflowStyle: {
		guided: ['junior-developer'],
		flexible: ['mid-level-developer', 'team-lead', 'opensource-maintainer'],
		efficient: ['senior-developer', 'devops-engineer', 'freelance-developer']
	},
	byFeedbackLevel: {
		minimal: ['senior-developer', 'devops-engineer'],
		moderate: ['mid-level-developer', 'team-lead', 'freelance-developer'],
		detailed: ['junior-developer', 'opensource-maintainer']
	}
}

export function getPersonaById(id: string): UserPersona | undefined {
	return USER_PERSONAS[id]
}

export function getPersonasByExperience(experience: UserPersona['experience']): UserPersona[] {
	return Object.values(USER_PERSONAS).filter(persona => persona.experience === experience)
}

export function getPersonasByWorkflowStyle(style: UserPersona['preferences']['workflowStyle']): UserPersona[] {
	return Object.values(USER_PERSONAS).filter(persona => persona.preferences.workflowStyle === style)
}

export function getAllPersonas(): UserPersona[] {
	return Object.values(USER_PERSONAS)
}