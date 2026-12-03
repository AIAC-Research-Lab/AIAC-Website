/**
 * ============================================================================
 * AIAC Research Centre - Admin Portal Mock Data Engine
 * Phase 1 Member 2 Module: In-Memory Demonstration Data Store
 * ============================================================================
 * 
 * DISCLAIMER & NOTICE:
 * All records, user profiles, metrics, and activity logs contained in this file
 * are entirely FICTIONAL DEMONSTRATION DATA created specifically for client-side
 * frontend interface development, testing, and UI validation.
 * 
 * - No real user accounts, credentials, or actual AIAC students are stored here.
 * - This mock store will be substituted by Member 1's FastAPI + Supabase PostgreSQL
 *   backend once services and database migrations are ready.
 * - NEVER store real passwords, authentication hashes, or sensitive tokens here.
 * ============================================================================
 */

(function (root, factory) {
  if (typeof define === 'function' && define.amd) {
    define([], factory);
  } else if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.AIAC_MOCK_DATA = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // 1. Role Definitions & Frontend RBAC Permission Mapping (for UI Display Only)
  const ROLE_DEFINITIONS = {
    Admin: {
      name: 'Admin',
      badgeClass: 'badge-role-admin',
      description: 'Full administrative authority across user accounts, platform settings, and audit logs.',
      permissions: [
        'manage_users',
        'assign_roles',
        'suspend_users',
        'review_applications',
        'update_pod_milestones',
        'manage_projects',
        'publish_outputs',
        'view_audit_logs',
        'export_data'
      ]
    },
    Faculty: {
      name: 'Faculty',
      badgeClass: 'badge-role-faculty',
      description: 'Academic director and faculty advisors with evaluation, audit, and publishing privileges.',
      permissions: [
        'view_users',
        'review_applications',
        'update_pod_milestones',
        'manage_projects',
        'publish_outputs',
        'view_audit_logs'
      ]
    },
    'Pod Lead': {
      name: 'Pod Lead',
      badgeClass: 'badge-role-lead',
      description: 'Senior student researcher overseeing technical execution and milestones within a specific squad.',
      permissions: [
        'view_users',
        'update_pod_milestones',
        'manage_projects',
        'view_applications'
      ]
    },
    Scholar: {
      name: 'Scholar',
      badgeClass: 'badge-role-scholar',
      description: 'Active research contributor enrolled in an applied compute squad.',
      permissions: [
        'view_projects',
        'view_pods',
        'submit_project_deliverables',
        'view_outputs'
      ]
    },
    Student: {
      name: 'Student',
      badgeClass: 'badge-role-student',
      description: 'Prospective applicant or undergraduate student exploring research pathways.',
      permissions: [
        'view_public_data',
        'submit_application',
        'view_own_status'
      ]
    }
  };

  // 2. Fictional Demonstration Users (25 diverse records covering all 5 roles).
  // ALL records below are FICTIONAL demo data. account_category / research_interests /
  // terms_accepted mimic registration info for display only; account_category is a
  // classification label and never grants or implies a role or permission.
  const MOCK_USERS = [
    {
      id: 'usr-001',
      full_name: 'Dr. Ramesh Chandra',
      email: 'ramesh.chandra@bmsit.in',
      usn_or_employee_id: 'EMP-CSE-012',
      role: 'Faculty',
      department: 'Department of CSE',
      pod: 'All Pods / Cross-Lab',
      status: 'active',
      created_at: '2025-08-01T09:00:00Z',
      account_category: 'research_applicant',
      research_interests: 'Applied machine learning, research governance',
      terms_accepted: true,
      terms_accepted_at: '2025-08-01T09:00:00Z'
    },
    {
      id: 'usr-002',
      full_name: 'Harshitha V. Gowda',
      email: 'harshitha.v@bmsit.in',
      usn_or_employee_id: '1BM23CS048',
      role: 'Admin',
      department: 'Department of CSE',
      pod: 'All Pods / Cross-Lab',
      status: 'active',
      created_at: '2025-08-10T10:15:00Z',
      account_category: 'research_applicant',
      research_interests: 'Applied machine learning, research governance',
      terms_accepted: true,
      terms_accepted_at: '2025-08-10T10:15:00Z'
    },
    {
      id: 'usr-003',
      full_name: 'Karthik Narayanan',
      email: 'karthik.n@bmsit.in',
      usn_or_employee_id: 'EMP-CSE-039',
      role: 'Admin',
      department: 'Department of CSE',
      pod: 'All Pods / Cross-Lab',
      status: 'active',
      created_at: '2025-08-12T11:30:00Z',
      account_category: 'research_applicant',
      research_interests: 'Applied machine learning, research governance',
      terms_accepted: true,
      terms_accepted_at: '2025-08-12T11:30:00Z'
    },
    {
      id: 'usr-004',
      full_name: 'Dr. Sunita Kulkarni',
      email: 'sunita.k@bmsit.in',
      usn_or_employee_id: 'EMP-CSE-024',
      role: 'Faculty',
      department: 'Department of CSE',
      pod: 'Pod 01: Regional NLP',
      status: 'active',
      created_at: '2025-09-01T08:45:00Z',
      account_category: 'research_applicant',
      research_interests: 'Indic NLP, low-resource language modelling',
      terms_accepted: true,
      terms_accepted_at: '2025-09-01T08:45:00Z'
    },
    {
      id: 'usr-005',
      full_name: 'Darshan K. Hegde',
      email: 'darshan.hegde@bmsit.in',
      usn_or_employee_id: '1BM23CS035',
      role: 'Pod Lead',
      department: 'Department of CSE',
      pod: 'Pod 01: Regional NLP',
      status: 'active',
      created_at: '2025-09-15T14:20:00Z',
      account_category: 'research_applicant',
      research_interests: 'Indic NLP, low-resource language modelling',
      terms_accepted: true,
      terms_accepted_at: '2025-09-15T14:20:00Z'
    },
    {
      id: 'usr-006',
      full_name: 'Aditi Sundaram',
      email: 'aditi.s@bmsit.in',
      usn_or_employee_id: '1BM23CS007',
      role: 'Scholar',
      department: 'Department of CSE',
      pod: 'Pod 01: Regional NLP',
      status: 'active',
      created_at: '2025-09-20T16:00:00Z',
      account_category: 'research_applicant',
      research_interests: 'Indic NLP, low-resource language modelling',
      terms_accepted: true,
      terms_accepted_at: '2025-09-20T16:00:00Z'
    },
    {
      id: 'usr-007',
      full_name: 'Bhavana V. Murthy',
      email: 'bhavana.v@bmsit.in',
      usn_or_employee_id: '1BM23CS028',
      role: 'Scholar',
      department: 'Department of CSE',
      pod: 'Pod 01: Regional NLP',
      status: 'active',
      created_at: '2025-10-02T11:10:00Z',
      account_category: 'research_applicant',
      research_interests: 'Indic NLP, low-resource language modelling',
      terms_accepted: true,
      terms_accepted_at: '2025-10-02T11:10:00Z'
    },
    {
      id: 'usr-008',
      full_name: 'Vikas Rao',
      email: 'vikas.rao@bmsit.in',
      usn_or_employee_id: '1BM23CS189',
      role: 'Pod Lead',
      department: 'Department of CSE',
      pod: 'Pod 02: Edge AI & Vision',
      status: 'active',
      created_at: '2025-09-15T15:00:00Z',
      account_category: 'research_applicant',
      research_interests: 'Edge vision, model quantization',
      terms_accepted: true,
      terms_accepted_at: '2025-09-15T15:00:00Z'
    },
    {
      id: 'usr-009',
      full_name: 'Meghana R. Prabhu',
      email: 'meghana.p@bmsit.in',
      usn_or_employee_id: '1BM23CS092',
      role: 'Scholar',
      department: 'Department of CSE',
      pod: 'Pod 02: Edge AI & Vision',
      status: 'active',
      created_at: '2025-10-05T09:30:00Z',
      account_category: 'research_applicant',
      research_interests: 'Edge vision, model quantization',
      terms_accepted: true,
      terms_accepted_at: '2025-10-05T09:30:00Z'
    },
    {
      id: 'usr-010',
      full_name: 'Sneha B. Nayak',
      email: 'sneha.nayak@bmsit.in',
      usn_or_employee_id: '1BM23CS156',
      role: 'Pod Lead',
      department: 'Department of CSE',
      pod: 'Pod 03: Agentic AI',
      status: 'active',
      created_at: '2025-09-15T15:45:00Z',
      account_category: 'research_applicant',
      research_interests: 'Multi-agent systems, tool-using LLMs',
      terms_accepted: true,
      terms_accepted_at: '2025-09-15T15:45:00Z'
    },
    {
      id: 'usr-011',
      full_name: 'Farhan A. Khan',
      email: 'farhan.k@bmsit.in',
      usn_or_employee_id: '1BM23CS051',
      role: 'Scholar',
      department: 'Department of CSE',
      pod: 'Pod 03: Agentic AI',
      status: 'active',
      created_at: '2025-10-10T10:00:00Z',
      account_category: 'research_applicant',
      research_interests: 'Multi-agent systems, tool-using LLMs',
      terms_accepted: true,
      terms_accepted_at: '2025-10-10T10:00:00Z'
    },
    {
      id: 'usr-012',
      full_name: 'Esha N. Deshmukh',
      email: 'esha.d@bmsit.in',
      usn_or_employee_id: '1BM23CS045',
      role: 'Scholar',
      department: 'Department of CSE',
      pod: 'Pod 03: Agentic AI',
      status: 'active',
      created_at: '2025-10-12T13:40:00Z',
      account_category: 'research_applicant',
      research_interests: 'Multi-agent systems, tool-using LLMs',
      terms_accepted: true,
      terms_accepted_at: '2025-10-12T13:40:00Z'
    },
    {
      id: 'usr-013',
      full_name: 'Nikhil P. Varma',
      email: 'nikhil.varma@bmsit.in',
      usn_or_employee_id: '1BM23CS112',
      role: 'Pod Lead',
      department: 'Department of CSE',
      pod: 'Pod 04: Healthcare & Bio-Signals',
      status: 'active',
      created_at: '2025-09-18T12:00:00Z',
      account_category: 'research_applicant',
      research_interests: 'Bio-signal analysis, clinical ML',
      terms_accepted: true,
      terms_accepted_at: '2025-09-18T12:00:00Z'
    },
    {
      id: 'usr-014',
      full_name: 'Ananya S. Joshi',
      email: 'ananya.joshi@bmsit.in',
      usn_or_employee_id: '1BM23CS015',
      role: 'Scholar',
      department: 'Department of CSE',
      pod: 'Pod 04: Healthcare & Bio-Signals',
      status: 'active',
      created_at: '2025-10-15T11:25:00Z',
      account_category: 'research_applicant',
      research_interests: 'Bio-signal analysis, clinical ML',
      terms_accepted: true,
      terms_accepted_at: '2025-10-15T11:25:00Z'
    },
    {
      id: 'usr-015',
      full_name: 'Kavya T. Reddy',
      email: 'kavya.reddy@bmsit.in',
      usn_or_employee_id: '1BM23CS074',
      role: 'Pod Lead',
      department: 'Department of CSE',
      pod: 'Pod 05: Secure AI',
      status: 'active',
      created_at: '2025-09-22T09:15:00Z',
      account_category: 'research_applicant',
      research_interests: 'Adversarial robustness, privacy-preserving ML',
      terms_accepted: true,
      terms_accepted_at: '2025-09-22T09:15:00Z'
    },
    {
      id: 'usr-016',
      full_name: 'Rohit C. Patil',
      email: 'rohit.patil@bmsit.in',
      usn_or_employee_id: '1BM23CS138',
      role: 'Scholar',
      department: 'Department of CSE',
      pod: 'Pod 05: Secure AI',
      status: 'suspended',
      created_at: '2025-10-18T14:50:00Z',
      account_category: 'research_applicant',
      research_interests: 'Adversarial robustness, privacy-preserving ML',
      terms_accepted: true,
      terms_accepted_at: '2025-10-18T14:50:00Z'
    },
    {
      id: 'usr-017',
      full_name: 'Arjun S. Bharadwaj',
      email: 'arjun.s@bmsit.in',
      usn_or_employee_id: '1BM23CS021',
      role: 'Pod Lead',
      department: 'Department of CSE',
      pod: 'Pod 06: Systems & HPC',
      status: 'active',
      created_at: '2025-09-16T17:00:00Z',
      account_category: 'research_applicant',
      research_interests: 'GPU systems, distributed training',
      terms_accepted: true,
      terms_accepted_at: '2025-09-16T17:00:00Z'
    },
    {
      id: 'usr-018',
      full_name: 'Priyanka M. Shenoy',
      email: 'priyanka.s@bmsit.in',
      usn_or_employee_id: '1BM23CS129',
      role: 'Scholar',
      department: 'Department of CSE',
      pod: 'Pod 06: Systems & HPC',
      status: 'active',
      created_at: '2025-10-20T16:15:00Z',
      account_category: 'research_applicant',
      research_interests: 'GPU systems, distributed training',
      terms_accepted: true,
      terms_accepted_at: '2025-10-20T16:15:00Z'
    },
    {
      id: 'usr-019',
      full_name: 'Varun K. Shetty',
      email: 'varun.shetty@bmsit.in',
      usn_or_employee_id: '1BM24CS194',
      role: 'Student',
      department: 'Department of CSE',
      pod: 'Pod 01: Regional NLP',
      status: 'pending',
      created_at: '2026-02-01T10:05:00Z',
      account_category: 'student_applicant',
      research_interests: 'Indic NLP, low-resource language modelling',
      terms_accepted: true,
      terms_accepted_at: '2026-02-01T10:05:00Z'
    },
    {
      id: 'usr-020',
      full_name: 'Deepa M. Bhat',
      email: 'deepa.bhat@bmsit.in',
      usn_or_employee_id: '1BM24CS038',
      role: 'Student',
      department: 'Department of CSE',
      pod: 'Pod 02: Edge AI & Vision',
      status: 'pending',
      created_at: '2026-02-03T11:45:00Z',
      account_category: 'student_applicant',
      research_interests: 'Edge vision, model quantization',
      terms_accepted: true,
      terms_accepted_at: '2026-02-03T11:45:00Z'
    },
    {
      id: 'usr-021',
      full_name: 'Siddharth M. Jain',
      email: 'siddharth.j@bmsit.in',
      usn_or_employee_id: '1BM24CS167',
      role: 'Student',
      department: 'Department of CSE',
      pod: 'Pod 03: Agentic AI',
      status: 'pending',
      created_at: '2026-02-05T14:10:00Z',
      account_category: 'student_applicant',
      research_interests: 'Multi-agent systems, tool-using LLMs',
      terms_accepted: true,
      terms_accepted_at: '2026-02-05T14:10:00Z'
    },
    {
      id: 'usr-022',
      full_name: 'Preeti G. Menon',
      email: 'preeti.m@bmsit.in',
      usn_or_employee_id: '1BM24CS122',
      role: 'Student',
      department: 'Department of CSE',
      pod: 'Pod 04: Healthcare & Bio-Signals',
      status: 'active',
      created_at: '2026-02-08T09:20:00Z',
      account_category: 'student_applicant',
      research_interests: 'Bio-signal analysis, clinical ML',
      terms_accepted: true,
      terms_accepted_at: '2026-02-08T09:20:00Z'
    },
    {
      id: 'usr-023',
      full_name: 'Tanvi R. Acharya',
      email: 'tanvi.a@bmsit.in',
      usn_or_employee_id: '1BM24CS181',
      role: 'Student',
      department: 'Department of CSE',
      pod: 'Pod 05: Secure AI',
      status: 'pending',
      created_at: '2026-02-10T15:30:00Z',
      account_category: 'student_applicant',
      research_interests: 'Adversarial robustness, privacy-preserving ML',
      terms_accepted: true,
      terms_accepted_at: '2026-02-10T15:30:00Z'
    },
    {
      id: 'usr-024',
      full_name: 'Yashaswini K.',
      email: 'yashaswini.k@bmsit.in',
      usn_or_employee_id: '1BM24CS201',
      role: 'Student',
      department: 'Department of CSE',
      pod: 'Pod 06: Systems & HPC',
      status: 'active',
      created_at: '2026-02-12T16:00:00Z',
      account_category: 'student_applicant',
      research_interests: 'GPU systems, distributed training',
      terms_accepted: true,
      terms_accepted_at: '2026-02-12T16:00:00Z'
    },
    {
      id: 'usr-025',
      full_name: 'Mahesh T. Rao',
      email: 'mahesh.rao@bmsit.in',
      usn_or_employee_id: '1BM22CS117',
      role: 'Scholar',
      department: 'Department of CSE',
      pod: 'Pod 03: Agentic AI',
      status: 'inactive',
      created_at: '2025-10-05T12:00:00Z',
      account_category: 'research_applicant',
      research_interests: '',
      terms_accepted: true,
      terms_accepted_at: '2025-10-05T12:00:00Z'
    }
  ];

  // 3. Mock Dashboard High-Level Statistics
  const MOCK_DASHBOARD_STATS = {
    overview: {
      total_users: 24,
      active_users: 20,
      pending_review_users: 3,
      suspended_users: 1,
      total_applications: 32,
      pending_applications: 12,
      active_pods: 6,
      average_milestone_progress: 54,
      live_projects: 14
    },
    role_distribution: {
      Admin: 2,
      Faculty: 2,
      'Pod Lead': 6,
      Scholar: 8,
      Student: 6
    },
    status_distribution: {
      active: 20,
      pending: 3,
      suspended: 1
    },
    project_status_distribution: {
      Active: 7,
      Validating: 4,
      Proposed: 2,
      Published: 1
    }
  };

  // 4. Mock Recent Activity / Audit Log Records
  const MOCK_RECENT_ACTIVITY = [
    {
      id: 'act-001',
      user_name: 'Darshan K. Hegde',
      action: 'updated milestone progress',
      target: 'Pod 01: Stage 2 (40% Complete)',
      category: 'pod',
      timestamp: '12 minutes ago',
      time_iso: '2026-11-06T19:50:00Z'
    },
    {
      id: 'act-002',
      user_name: 'Harshitha V. Gowda',
      action: 'promoted user role',
      target: 'Aditi Sundaram -> Scholar',
      category: 'user',
      timestamp: '1 hour ago',
      time_iso: '2026-11-06T19:00:00Z'
    },
    {
      id: 'act-003',
      user_name: 'Dr. Ramesh Chandra',
      action: 'approved technical report',
      target: 'AIAC-TR-2026-01 (Kannada Morphology)',
      category: 'output',
      timestamp: '3 hours ago',
      time_iso: '2026-11-06T17:00:00Z'
    },
    {
      id: 'act-004',
      user_name: 'Varun K. Shetty',
      action: 'submitted intake application',
      target: 'Application #AIAC-1730902800',
      category: 'intake',
      timestamp: '5 hours ago',
      time_iso: '2026-11-06T15:00:00Z'
    },
    {
      id: 'act-005',
      user_name: 'Sneha B. Nayak',
      action: 'pushed new benchmark suite',
      target: 'LangGraph Deterministic Tool Calling',
      category: 'project',
      timestamp: '1 day ago',
      time_iso: '2026-11-05T18:00:00Z'
    },
    {
      id: 'act-006',
      user_name: 'Arjun S. Bharadwaj',
      action: 'configured GPU telemetry',
      target: 'Prometheus Node Exporter on Jetson Box',
      category: 'system',
      timestamp: '2 days ago',
      time_iso: '2026-11-04T11:30:00Z'
    },
    {
      id: 'act-007',
      user_name: 'Kavya T. Reddy',
      action: 'flagged security policy exception',
      target: 'User #usr-016 (Rohit C. Patil) suspended',
      category: 'security',
      timestamp: '3 days ago',
      time_iso: '2026-11-03T14:10:00Z'
    }
  ];

  // 5. Mock Research Pods Overview (Aligning with public pods-data.js)
  const MOCK_RESEARCH_PODS = [
    {
      id: 'pod-01',
      number: '01',
      badge: 'POD 01',
      name: 'Regional NLP & Indic LLMs',
      lead_name: 'Darshan K. Hegde',
      completed_milestones: 2,
      progress_percent: 40,
      active_projects: 3,
      members_count: 5
    },
    {
      id: 'pod-02',
      number: '02',
      badge: 'POD 02',
      name: 'Edge AI & Vision Systems',
      lead_name: 'Vikas Rao',
      completed_milestones: 3,
      progress_percent: 60,
      active_projects: 2,
      members_count: 4
    },
    {
      id: 'pod-03',
      number: '03',
      badge: 'POD 03',
      name: 'Agentic AI & Autonomous Loops',
      lead_name: 'Sneha B. Nayak',
      completed_milestones: 3,
      progress_percent: 60,
      active_projects: 3,
      members_count: 5
    },
    {
      id: 'pod-04',
      number: '04',
      badge: 'POD 04',
      name: 'Healthcare & Bio-Signals',
      lead_name: 'Nikhil P. Varma',
      completed_milestones: 2,
      progress_percent: 40,
      active_projects: 2,
      members_count: 3
    },
    {
      id: 'pod-05',
      number: '05',
      badge: 'POD 05',
      name: 'Secure AI & Model Ethics',
      lead_name: 'Kavya T. Reddy',
      completed_milestones: 3,
      progress_percent: 60,
      active_projects: 2,
      members_count: 3
    },
    {
      id: 'pod-06',
      number: '06',
      badge: 'POD 06',
      name: 'Systems, HPC & MLOps',
      lead_name: 'Arjun S. Bharadwaj',
      completed_milestones: 4,
      progress_percent: 80,
      active_projects: 2,
      members_count: 4
    }
  ];

  // 6. Mock Research Projects Registry (Aligning with public projects-data.js)
  const MOCK_RESEARCH_PROJECTS = [
    {
      id: 'proj-01-kannada-ner',
      title: 'Kannada Named Entity & Morphological Segmentation Benchmark',
      pod_id: 'pod-01',
      pod_name: 'Regional NLP & Indic LLMs',
      lead_researcher: 'Darshan K. Hegde',
      status: 'Active',
      cycle: 'Cycle 2026.1'
    },
    {
      id: 'proj-01-pseudo-label',
      title: 'Cross-Lingual Pseudo-Labeling for Regional Sentiment Analysis',
      pod_id: 'pod-01',
      pod_name: 'Regional NLP & Indic LLMs',
      lead_researcher: 'Bhavana V. Murthy',
      status: 'Validating',
      cycle: 'Cycle 2026.1'
    },
    {
      id: 'proj-02-quantized-yolo',
      title: 'Low-Latency INT8 Quantized Object Detection on Embedded Jetson',
      pod_id: 'pod-02',
      pod_name: 'Edge AI & Vision Systems',
      lead_researcher: 'Vikas Rao',
      status: 'Active',
      cycle: 'Cycle 2026.1'
    },
    {
      id: 'proj-03-deterministic-graphs',
      title: 'Deterministic State Graphs for Multi-Agent PR Review Runtimes',
      pod_id: 'pod-03',
      pod_name: 'Agentic AI & Autonomous Loops',
      lead_researcher: 'Sneha B. Nayak',
      status: 'Active',
      cycle: 'Cycle 2026.1'
    },
    {
      id: 'proj-04-ecg-cnn',
      title: '1D-CNN Real-Time Single-Lead ECG Anomaly Detection',
      pod_id: 'pod-04',
      pod_name: 'Healthcare & Bio-Signals',
      lead_researcher: 'Nikhil P. Varma',
      status: 'Active',
      cycle: 'Cycle 2026.1'
    },
    {
      id: 'proj-05-adversarial-defense',
      title: 'Adversarial Perturbation Defenses in Low-Compute Vision Models',
      pod_id: 'pod-05',
      pod_name: 'Secure AI & Model Ethics',
      lead_researcher: 'Kavya T. Reddy',
      status: 'Proposed',
      cycle: 'Cycle 2026.1'
    },
    {
      id: 'proj-06-gpu-telemetry',
      title: 'Automated CUDA Kernel Profiling & VRAM Scraping Infrastructure',
      pod_id: 'pod-06',
      pod_name: 'Systems, HPC & MLOps',
      lead_researcher: 'Arjun S. Bharadwaj',
      status: 'Active',
      cycle: 'Cycle 2026.1'
    }
  ];

  // 7. Helper Data Access Functions (Clean & Beginner-Friendly)
  return {
    isMock: true,
    version: '1.0.0-mock',

    // User Records
    getUsers: function () {
      return JSON.parse(JSON.stringify(MOCK_USERS));
    },
    getUserById: function (id) {
      const user = MOCK_USERS.find(function (u) { return u.id === id; });
      return user ? JSON.parse(JSON.stringify(user)) : null;
    },

    // Role Metadata
    getRoles: function () {
      return Object.keys(ROLE_DEFINITIONS);
    },
    getRoleDefinitions: function () {
      return JSON.parse(JSON.stringify(ROLE_DEFINITIONS));
    },
    getRolePermissions: function (roleName) {
      const def = ROLE_DEFINITIONS[roleName];
      return def ? def.permissions : [];
    },

    // Dashboard & Metrics
    getDashboardStats: function () {
      return JSON.parse(JSON.stringify(MOCK_DASHBOARD_STATS));
    },
    getRecentActivity: function () {
      return JSON.parse(JSON.stringify(MOCK_RECENT_ACTIVITY));
    },

    // Pods & Projects
    getPods: function () {
      return JSON.parse(JSON.stringify(MOCK_RESEARCH_PODS));
    },
    getProjects: function () {
      return JSON.parse(JSON.stringify(MOCK_RESEARCH_PROJECTS));
    }
  };
});

