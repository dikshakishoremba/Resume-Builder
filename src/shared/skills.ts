export interface CanonicalSkill {
  id: string;
  name: string;
  category:
    | 'Leadership & Alignment'
    | 'Product & Program'
    | 'Engineering & Systems'
    | 'Data & Analytics'
    | 'Operations & Delivery'
    | 'Customer & Domain';
  description: string;
}

/**
 * Fixed 34-skill canonical taxonomy (#5).
 * Both the Career Graph and Job Graph map onto these shared Skill nodes
 * so path traversal can connect job requirements back to evidence.
 */
export const CANONICAL_SKILLS: CanonicalSkill[] = [
  // Leadership & Alignment (6)
  {
    id: 'skill_stakeholder_alignment',
    name: 'Stakeholder Alignment',
    category: 'Leadership & Alignment',
    description: 'Building shared consensus across engineering, product, leadership, and partner teams.',
  },
  {
    id: 'skill_executive_communication',
    name: 'Executive Communication',
    category: 'Leadership & Alignment',
    description: 'Synthesizing complex tradeoffs, status, and strategy for senior leadership.',
  },
  {
    id: 'skill_cross_functional_leadership',
    name: 'Cross-Functional Leadership',
    category: 'Leadership & Alignment',
    description: 'Coordinating multi-disciplinary teams toward shared milestones without direct authority.',
  },
  {
    id: 'skill_mentorship_coaching',
    name: 'Mentorship & Coaching',
    category: 'Leadership & Alignment',
    description: 'Growing teammates through technical guidance, feedback, and career support.',
  },
  {
    id: 'skill_conflict_resolution',
    name: 'Conflict Resolution & Negotiation',
    category: 'Leadership & Alignment',
    description: 'Resolving competing priorities, scope disputes, and resource bottlenecks.',
  },
  {
    id: 'skill_org_change_management',
    name: 'Change Management',
    category: 'Leadership & Alignment',
    description: 'Rolling out new workflows, standards, or organizational practices smoothly.',
  },

  // Product & Program (6)
  {
    id: 'skill_program_management',
    name: 'Program & Launch Management',
    category: 'Product & Program',
    description: 'Driving complex multi-quarter initiatives from scoping through launch.',
  },
  {
    id: 'skill_roadmap_prioritization',
    name: 'Roadmap & Prioritization',
    category: 'Product & Program',
    description: 'Sequencing initiatives by impact, effort, dependencies, and business goals.',
  },
  {
    id: 'skill_product_discovery',
    name: 'Product Discovery & Strategy',
    category: 'Product & Program',
    description: 'Defining problem statements, user needs, and product direction.',
  },
  {
    id: 'skill_requirements_scoping',
    name: 'Requirements & Technical Scoping',
    category: 'Product & Program',
    description: 'Translating ambiguous business goals into concrete specifications and milestones.',
  },
  {
    id: 'skill_risk_dependency_mgmt',
    name: 'Risk & Dependency Management',
    category: 'Product & Program',
    description: 'Identifying blockers, critical paths, and mitigations before schedules slip.',
  },
  {
    id: 'skill_go_to_market',
    name: 'Go-to-Market Readiness',
    category: 'Product & Program',
    description: 'Aligning docs, enablement, pricing, and launch comms with customer-facing teams.',
  },

  // Engineering & Systems (7)
  {
    id: 'skill_system_architecture',
    name: 'System Architecture',
    category: 'Engineering & Systems',
    description: 'Designing scalable distributed services, boundaries, and technical foundations.',
  },
  {
    id: 'skill_backend_engineering',
    name: 'Backend & API Engineering',
    category: 'Engineering & Systems',
    description: 'Building reliable server-side logic, APIs, and service integrations.',
  },
  {
    id: 'skill_frontend_engineering',
    name: 'Frontend & UI Engineering',
    category: 'Engineering & Systems',
    description: 'Crafting responsive, accessible client interfaces and interactive workflows.',
  },
  {
    id: 'skill_cloud_infrastructure',
    name: 'Cloud & Infrastructure',
    category: 'Engineering & Systems',
    description: 'Managing cloud services, containers, networking, and deployment pipelines.',
  },
  {
    id: 'skill_reliability_observability',
    name: 'Reliability & Observability',
    category: 'Engineering & Systems',
    description: 'Improving uptime, SLAs, monitoring, alerting, and incident response.',
  },
  {
    id: 'skill_security_compliance',
    name: 'Security & Compliance',
    category: 'Engineering & Systems',
    description: 'Hardening access controls, privacy, audits, and regulatory compliance.',
  },
  {
    id: 'skill_developer_experience',
    name: 'Developer Experience & Tooling',
    category: 'Engineering & Systems',
    description: 'Accelerating engineering velocity via CI/CD, SDKs, and internal platforms.',
  },

  // Data & Analytics (5)
  {
    id: 'skill_data_modeling',
    name: 'Data Modeling & Pipelines',
    category: 'Data & Analytics',
    description: 'Designing schemas, ETL workflows, and reliable data storage layers.',
  },
  {
    id: 'skill_metrics_kpis',
    name: 'Metrics & KPI Design',
    category: 'Data & Analytics',
    description: 'Defining north-star metrics, instrumentation, and operational scorecards.',
  },
  {
    id: 'skill_experimentation',
    name: 'Experimentation & A/B Testing',
    category: 'Data & Analytics',
    description: 'Designing controlled tests and interpreting statistical outcomes.',
  },
  {
    id: 'skill_quantitative_analysis',
    name: 'Quantitative Analysis',
    category: 'Data & Analytics',
    description: 'Querying and analyzing datasets to uncover trends and root causes.',
  },
  {
    id: 'skill_ai_ml_integration',
    name: 'AI & LLM Integration',
    category: 'Data & Analytics',
    description: 'Integrating foundation models, evaluation pipelines, and structured AI workflows.',
  },

  // Operations & Delivery (5)
  {
    id: 'skill_process_optimization',
    name: 'Process Optimization',
    category: 'Operations & Delivery',
    description: 'Streamlining recurring workflows to eliminate manual toil and delays.',
  },
  {
    id: 'skill_agile_execution',
    name: 'Agile & Sprint Execution',
    category: 'Operations & Delivery',
    description: 'Running predictable delivery cadences, retros, and team planning rituals.',
  },
  {
    id: 'skill_quality_assurance',
    name: 'Quality Assurance & Testing',
    category: 'Operations & Delivery',
    description: 'Preventing regressions via automated testing, acceptance gates, and reviews.',
  },
  {
    id: 'skill_incident_management',
    name: 'Incident & Postmortem Leadership',
    category: 'Operations & Delivery',
    description: 'Leading high-severity outage response and blameless root-cause follow-ups.',
  },
  {
    id: 'skill_vendor_partner_mgmt',
    name: 'Vendor & Partner Management',
    category: 'Operations & Delivery',
    description: 'Evaluating external vendors, managing contracts, and coordinating integrations.',
  },

  // Customer & Domain (5)
  {
    id: 'skill_user_research',
    name: 'User Research & Feedback',
    category: 'Customer & Domain',
    description: 'Interviewing customers, synthesizing pain points, and validating solutions.',
  },
  {
    id: 'skill_enterprise_delivery',
    name: 'Enterprise Client Delivery',
    category: 'Customer & Domain',
    description: 'Delivering custom deployments, onboarding, and SLAs for enterprise accounts.',
  },
  {
    id: 'skill_technical_writing',
    name: 'Technical Writing & Documentation',
    category: 'Customer & Domain',
    description: 'Authoring crisp RFCs, runbooks, architecture docs, and customer guides.',
  },
  {
    id: 'skill_cost_optimization',
    name: 'Cost & FinOps Optimization',
    category: 'Customer & Domain',
    description: 'Reducing cloud spend, licensing overhead, or operational unit costs.',
  },
  {
    id: 'skill_regulated_domains',
    name: 'Regulated Industry Execution',
    category: 'Customer & Domain',
    description: 'Navigating healthcare, fintech, or enterprise governance requirements.',
  },
];

export const SKILL_BY_ID: Record<string, CanonicalSkill> = Object.fromEntries(
  CANONICAL_SKILLS.map((skill) => [skill.id, skill])
);

export const VALID_SKILL_IDS = new Set(CANONICAL_SKILLS.map((s) => s.id));
