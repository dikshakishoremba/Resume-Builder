import type { CareerGraph, JobGraph } from './types';

export const SAMPLE_CAREER_GRAPH: CareerGraph = {
  profile: {
    uid: 'demo',
    displayName: 'Alex Rivera',
    email: 'alex.rivera@example.com',
    headline: 'Technical Program Manager & Platform Engineering Leader',
    location: 'Seattle, WA',
    summaryBio:
      'Started as a backend systems engineer building developer APIs, grew into leading cross-team reliability initiatives, and now drives multi-quarter technical programs across engineering, product, and compliance.',
  },
  roles: [
    {
      id: 'role_north_tpm',
      userId: 'demo',
      title: 'Technical Program Manager',
      organization: 'Verve Health Systems',
      clientOrganization: 'Johnson & Johnson MedTech',
      domain: 'Healthcare Cloud Platform',
      start: '2023-03',
      end: 'Present',
      summary:
        'Led platform modernization and cross-functional launch programs across 4 engineering squads and enterprise clinical partners.',
    },
    {
      id: 'role_cascade_lead',
      userId: 'demo',
      title: 'Senior Backend Engineer & Tech Lead',
      organization: 'Cascade Telemetry',
      clientOrganization: '',
      domain: 'Developer Infrastructure',
      start: '2020-06',
      end: '2023-02',
      summary:
        'Owned core ingestion APIs, mentored 5 engineers, and bridged product and SRE during high-growth enterprise onboarding.',
    },
    {
      id: 'role_harbor_swe',
      userId: 'demo',
      title: 'Software Engineer',
      organization: 'Harbor Logistics',
      clientOrganization: '',
      domain: 'Supply Chain APIs',
      start: '2018-07',
      end: '2020-05',
      summary:
        'Built backend shipment tracking services and automated CI/CD regression suites.',
    },
  ],
  accomplishments: [
    {
      id: 'acc_1',
      userId: 'demo',
      roleId: 'role_north_tpm',
      what: 'Aligned 4 platform, security, and clinical partner teams to migrate legacy authentication to zero-trust OAuth across 18 hospital integrations',
      how: 'Ran weekly dependency reviews, authored the shared RFC and risk register, and negotiated phased cutover windows with enterprise stakeholders',
      outcome: 'Completed rollout 3 weeks ahead of schedule with zero P0 clinical downtime',
      ownershipVerb: 'led',
      skills: [
        {
          skillId: 'skill_stakeholder_alignment',
          weight: 2,
          reason: 'Directly coordinated 4 internal teams plus external hospital partners on cutover tradeoffs.',
        },
        {
          skillId: 'skill_program_management',
          weight: 2,
          reason: 'Drove multi-team migration schedule, milestones, and ahead-of-time delivery.',
        },
        {
          skillId: 'skill_risk_dependency_mgmt',
          weight: 2,
          reason: 'Maintained risk register and phased cutovers preventing clinical downtime.',
        },
        {
          skillId: 'skill_security_compliance',
          weight: 1,
          reason: 'Supported zero-trust OAuth rollout in a clinical environment.',
        },
      ],
      tools: ['Jira', 'Confluence', 'OAuth 2.0'],
      missingMetrics: [],
      notes: [],
      rawText:
        'Led the zero-trust OAuth migration across 4 teams and 18 hospital integrations for J&J MedTech. Ran weekly dependency reviews and risk register, finished 3 weeks early with zero P0 downtime.',
    },
    {
      id: 'acc_2',
      userId: 'demo',
      roleId: 'role_north_tpm',
      what: 'Established quarterly executive engineering health reviews and unified delivery KPIs across 6 product pods',
      how: 'Partnered with engineering directors and data analysts to standardize deployment frequency, change-failure rate, and SLA tracking in Looker',
      outcome: 'Cut executive reporting prep from 12 hours per week to 45 minutes and surfaced 2 recurring release bottlenecks',
      ownershipVerb: 'owned',
      skills: [
        {
          skillId: 'skill_executive_communication',
          weight: 2,
          reason: 'Synthesized engineering health metrics for quarterly leadership reviews.',
        },
        {
          skillId: 'skill_metrics_kpis',
          weight: 2,
          reason: 'Defined and standardized DORA and SLA KPIs across 6 pods.',
        },
        {
          skillId: 'skill_cross_functional_leadership',
          weight: 1,
          reason: 'Partnered with directors and analysts across product pods.',
        },
      ],
      tools: ['Looker', 'SQL', 'Linear'],
      missingMetrics: [],
      notes: [],
      rawText:
        'Owned quarterly executive engineering health reviews across 6 pods, standardized DORA/SLA KPIs in Looker, cut reporting prep from 12h/week to 45m.',
    },
    {
      id: 'acc_3',
      userId: 'demo',
      roleId: 'role_cascade_lead',
      what: 'Re-architected high-throughput event ingestion API and coordinated SRE + product rollout',
      how: 'Designed partitioned Kafka consumers in Go, led design reviews with 3 staff engineers, and ran blameless load-test game days',
      outcome: 'Reduced p99 ingestion latency by 42% and eliminated recurring Monday peak-traffic alerts',
      ownershipVerb: 'led',
      skills: [
        {
          skillId: 'skill_system_architecture',
          weight: 2,
          reason: 'Designed partitioned event ingestion architecture and led technical design reviews.',
        },
        {
          skillId: 'skill_backend_engineering',
          weight: 2,
          reason: 'Built Go services and Kafka consumers.',
        },
        {
          skillId: 'skill_reliability_observability',
          weight: 2,
          reason: 'Ran load-test game days, cut p99 latency 42%, and stopped Monday alerts.',
        },
        {
          skillId: 'skill_stakeholder_alignment',
          weight: 1,
          reason: 'Coordinated rollout schedule between SRE and product.',
        },
      ],
      tools: ['Go', 'Kafka', 'Datadog'],
      missingMetrics: [],
      notes: [],
      rawText:
        'Re-architected event ingestion API in Go + Kafka, ran design reviews and game days with SRE, reduced p99 latency by 42%.',
    },
    {
      id: 'acc_4',
      userId: 'demo',
      roleId: 'role_cascade_lead',
      what: 'Created a structured onboarding and incident-retrospective practice for a 14-engineer platform group',
      how: 'Wrote architectural runbooks, paired weekly with 5 junior engineers, and facilitated bi-weekly postmortem action tracking',
      outcome: 'Cut new-hire time-to-first-PR from 18 days to 6 days',
      ownershipVerb: 'owned',
      skills: [
        {
          skillId: 'skill_mentorship_coaching',
          weight: 2,
          reason: 'Paired weekly with 5 junior engineers and built onboarding path.',
        },
        {
          skillId: 'skill_incident_management',
          weight: 2,
          reason: 'Facilitated bi-weekly incident postmortems and action-item closure.',
        },
        {
          skillId: 'skill_technical_writing',
          weight: 2,
          reason: 'Authored architectural runbooks and onboarding documentation.',
        },
        {
          skillId: 'skill_org_change_management',
          weight: 1,
          reason: 'Rolled out new retro and onboarding rituals across 14 engineers.',
        },
      ],
      tools: ['GitHub', 'Notion', 'PagerDuty'],
      missingMetrics: [],
      notes: [],
      rawText:
        'Built onboarding and incident retro practice for 14 engineers, mentored 5 junior devs, wrote runbooks, cut time-to-first-PR from 18 days to 6 days.',
    },
    {
      id: 'acc_5',
      userId: 'demo',
      roleId: 'role_harbor_swe',
      what: 'Automated end-to-end API contract testing in CI for 9 core shipping microservices',
      how: 'Built containerized integration harnesses in TypeScript and integrated merge gates with GitHub Actions',
      outcome: 'Reduced production hotfix releases by 35% over two quarters',
      ownershipVerb: 'contributed',
      skills: [
        {
          skillId: 'skill_developer_experience',
          weight: 2,
          reason: 'Built CI test harnesses and automated merge gates.',
        },
        {
          skillId: 'skill_quality_assurance',
          weight: 2,
          reason: 'Cut production hotfixes by 35% through contract testing.',
        },
        {
          skillId: 'skill_backend_engineering',
          weight: 1,
          reason: 'Tested and maintained 9 backend microservices.',
        },
      ],
      tools: ['TypeScript', 'Docker', 'GitHub Actions'],
      missingMetrics: [],
      notes: [],
      rawText:
        'Contributed CI contract test harness across 9 shipping microservices using TypeScript and Docker, reducing hotfixes by 35%.',
    },
  ],
  education: [
    {
      id: 'edu_1',
      userId: 'demo',
      institution: 'University of Washington',
      degree: 'B.S.',
      field: 'Computer Science',
      start: '2014',
      end: '2018',
    },
  ],
};

export const SAMPLE_JOB_GRAPH: JobGraph = {
  id: 'job_northstar_tpm',
  userId: 'demo',
  title: 'Staff Technical Program Manager, Developer Platform',
  organization: 'Northstar Cloud',
  organizationMission:
    'Empower engineering organizations to ship resilient cloud software faster with unified developer workflows.',
  organizationIndustry: 'Enterprise Cloud Infrastructure & DevTools',
  organizationValues: [
    'Bias for clarity',
    'Reliability first',
    'Customer-obsessed engineering',
  ],
  rawDescription: `Northstar Cloud is hiring a Staff Technical Program Manager for our Developer Platform group.
Our mission is to empower engineering organizations to ship resilient cloud software faster with unified developer workflows. We value bias for clarity, reliability first, and customer-obsessed engineering.

What you will do:
- Drive multi-quarter platform roadmap and launch execution across infrastructure, security, and product squads.
- Align senior engineering stakeholders and resolve cross-team dependency bottlenecks early.
- Define platform reliability KPIs and deliver crisp executive status updates.
- Partner with SRE and engineering leads to raise incident readiness and developer experience.

Required qualifications:
- Proven track record in program & launch management for distributed systems or cloud platforms.
- Strong stakeholder alignment and executive communication across technical and business leaders.
- Hands-on technical depth in system architecture and reliability/observability.
- Experience defining platform metrics & KPIs and managing cross-team risks & dependencies.
- Experience leading cloud cost / FinOps optimization across multi-tenant clusters.

Preferred qualifications:
- Background in developer experience & tooling (CI/CD, internal platforms).
- Experience with AI/LLM workflow integration in developer tools.`,
  requirements: [
    {
      skillId: 'skill_program_management',
      priority: 'required',
      jobPhrase: 'multi-quarter platform roadmap and launch execution',
    },
    {
      skillId: 'skill_stakeholder_alignment',
      priority: 'required',
      jobPhrase: 'Align senior engineering stakeholders across squads',
    },
    {
      skillId: 'skill_executive_communication',
      priority: 'required',
      jobPhrase: 'deliver crisp executive status updates',
    },
    {
      skillId: 'skill_system_architecture',
      priority: 'required',
      jobPhrase: 'technical depth in distributed systems architecture',
    },
    {
      skillId: 'skill_reliability_observability',
      priority: 'required',
      jobPhrase: 'platform reliability and incident readiness',
    },
    {
      skillId: 'skill_metrics_kpis',
      priority: 'required',
      jobPhrase: 'Define platform reliability KPIs',
    },
    {
      skillId: 'skill_risk_dependency_mgmt',
      priority: 'required',
      jobPhrase: 'managing cross-team risks & dependencies',
    },
    {
      skillId: 'skill_cost_optimization',
      priority: 'required',
      jobPhrase: 'cloud cost / FinOps optimization across clusters',
    },
    {
      skillId: 'skill_developer_experience',
      priority: 'preferred',
      jobPhrase: 'developer experience & tooling (CI/CD, internal platforms)',
    },
    {
      skillId: 'skill_ai_ml_integration',
      priority: 'preferred',
      jobPhrase: 'AI/LLM workflow integration in developer tools',
    },
  ],
};
