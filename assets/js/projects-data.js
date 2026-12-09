/**
 * AIAC Research Projects - Static Project Registry
 *
 * Modular, extensible static dataset for GitHub Pages deployment without a
 * running FastAPI backend. Actual student-developed projects are listed first,
 * followed by retained Proposed research tracks.
 */

const PROJECTS_DATA = [
  // --- Actual Student-Developed & Foundational Projects ---
  {
    id: "proj-actual-research-paper-summariser",
    slug: "research-paper-summariser-agent",
    title: "Research Paper Summariser Agent",
    podId: "pod-03",
    podBadge: "POD 03",
    podName: "Agentic AI & Autonomous Loops",
    category: "Research Pod Project",
    status: "Active",
    statusNote: "Provisional status — active student team project.",
    objective:
      "An AI-assisted research tool that enables students to discover, summarise and compare academic research papers using structured information extraction, supporting evidence and human verification.",
    techStack: ["Python", "Streamlit", "Groq API", "arXiv API", "PyPDF", "ReportLab"],
    features: [
      "Academic research paper discovery via the official arXiv API",
      "AI-assisted research paper summarisation using a fixed sequential pipeline",
      "Structured information extraction with Groq",
      "Physical-page evidence verification and quote inspection",
      "Cross-paper comparison without treating incompatible scores as a leaderboard",
      "Human evidence review and inline note corrections",
      "Literature review export to Markdown, JSON evidence audit, or bounded PDF",
      "Offline demonstration mode with three fictional papers"
    ],
    scopeNote:
      "Orchestrates a fixed, sequential pipeline rather than autonomous tool selection. Quote validation does not establish semantic truth; human review is required.",
    cycle: "Student Project",
    isActual: true,
    links: {
      code: "https://github.com/AIAC-Research-Lab/pod-3/tree/main/research-paper-summariser",
      report: null,
      demo: null
    }
  },
  {
    id: "proj-actual-insurance-claim-agent",
    slug: "insurance-claim-agent",
    title: "Insurance Claim Agent",
    podId: "pod-05",
    podBadge: "POD 05",
    podName: "Secure AI & Model Ethics",
    category: "Research Pod Project",
    status: "Active",
    statusNote: "Provisional status — linked branch documents the database layer contribution.",
    objective:
      "An insurance claim processing system designed to support policy verification, claim history management, decision-support workflows and persistent data management for customers and managers.",
    techStack: ["Python", "SQLAlchemy", "SQLite", "PostgreSQL", "Alembic", "Pytest"],
    implementedFeatures: [
      "Async SQLAlchemy 2.x ORM schema (users, policies, claim_history, notifications, audit_logs)",
      "11 asynchronous database query and persistence interfaces",
      "Alembic versioned schema migrations",
      "SQLite + aiosqlite local persistence and database tests",
      "PostgreSQL + asyncpg URL configuration (live PostgreSQL execution unverified)"
    ],
    intendedFeatures: [
      "Customer and manager claim-handling workflows",
      "Insurance policy lookup and verification",
      "Claim history management and duplicate checks",
      "Claim recommendation, decision storage, and notification records",
      "Audit logging and upstream claim analysis integration"
    ],
    scopeNote:
      "The linked branch (feature/policy-database) documents the Member 2 async database contribution only. Fraud detection, automated claim approval, authentication, and notification delivery belong to other team modules and are not implemented in this branch.",
    cycle: "Database Contribution",
    isActual: true,
    links: {
      code: "https://github.com/AIAC-Research-Lab/Pod-5/tree/feature/policy-database/project",
      report: null,
      demo: null
    }
  },
  {
    id: "proj-actual-greeting-app",
    slug: "greeting-app-fastapi",
    title: "Greeting App – FastAPI Web Application",
    podId: null,
    podBadge: null,
    podName: null,
    category: "Foundational Development Project",
    status: "Active",
    statusNote: "Provisional classification within the registry status system.",
    objective:
      "A lightweight educational web application demonstrating Python backend development, server-side input validation, dynamic HTML rendering and application logging through a personalised greeting interface.",
    techStack: ["Python", "FastAPI", "Uvicorn", "Jinja2", "HTML"],
    features: [
      "Personalised greeting generation via an HTML form",
      "Server-side input validation accepting letters and spaces only",
      "Dynamic HTML template rendering with Jinja2",
      "Friendly error messages for invalid submissions",
      "Application logging to logs/app.log"
    ],
    scopeNote:
      "Foundational educational web application without an assigned research pod.",
    cycle: "Foundational Project",
    isActual: true,
    links: {
      code: "https://github.com/AIAC-Research-Lab/sample-app",
      report: null,
      demo: null
    }
  },

  // --- Retained Proposed Research Projects ---
  {
    id: "proj-02-stream-telemetry",
    slug: "multi-camera-video-stream-anomaly-detection-pipeline",
    title: "Multi-Camera Video Stream Anomaly Detection Pipeline",
    podId: "pod-02",
    podBadge: "POD 02",
    podName: "Edge AI & Vision Systems",
    category: "Research Pod Project",
    status: "Proposed",
    objective:
      "Designing a zero-copy frame ingestion buffer for temporal anomaly localization in campus perimeter feeds.",
    techStack: ["DeepStream", "GStreamer", "PyTorch", "C++"],
    cycle: "Cycle 2026.2",
    isActual: false,
    links: {
      code: null,
      report: null,
      demo: null
    }
  },
  {
    id: "proj-04-eeg-filtering",
    slug: "artifact-removal-spectral-power-tracking-mobile-eeg",
    title: "Artifact Removal and Spectral Power Tracking in Mobile EEG Feeds",
    podId: "pod-04",
    podBadge: "POD 04",
    podName: "Healthcare & Bio-Signals",
    category: "Research Pod Project",
    status: "Proposed",
    objective:
      "Investigating wavelet decomposition methods for removing ocular and muscle artifacts from low-channel headband recordings.",
    techStack: ["MNE-Python", "NumPy", "PyTorch"],
    cycle: "Cycle 2026.2",
    isActual: false,
    links: {
      code: null,
      report: null,
      demo: null
    }
  },
  {
    id: "proj-05-fairness-audit",
    slug: "algorithmic-parity-audit-student-merit-screening",
    title: "Algorithmic Parity Audit of Student Merit Screening Baselines",
    podId: "pod-05",
    podBadge: "POD 05",
    podName: "Secure AI & Model Ethics",
    category: "Research Pod Project",
    status: "Proposed",
    objective:
      "Applying AIF360 disparate impact metrics to inspect gender and demographic balance in automated resume ranking heuristics.",
    techStack: ["AIF360", "Fairlearn", "SHAP", "Scikit-Learn"],
    cycle: "Cycle 2026.2",
    isActual: false,
    links: {
      code: null,
      report: null,
      demo: null
    }
  },
  {
    id: "proj-06-distributed-serving",
    slug: "heterogeneous-edge-to-server-model-offloading-benchmarks",
    title: "Heterogeneous Edge-to-Server Model Offloading Benchmarks",
    podId: "pod-06",
    podBadge: "POD 06",
    podName: "Systems, HPC & MLOps",
    category: "Research Pod Project",
    status: "Proposed",
    objective:
      "Profiling network latency thresholds for splitting neural pipeline layers between mobile nodes and local GPU servers.",
    techStack: ["Kubernetes", "gRPC", "Triton Server", "C++"],
    cycle: "Cycle 2026.2",
    isActual: false,
    links: {
      code: null,
      report: null,
      demo: null
    }
  }
];

function getAllProjects() {
  return PROJECTS_DATA.slice();
}

function getProjectsByStatus(status) {
  if (!status || status === 'All') return PROJECTS_DATA.slice();
  return PROJECTS_DATA.filter(
    (project) => String(project.status || '').toLowerCase() === status.toLowerCase()
  );
}

function getProjectsByPod(podId) {
  if (!podId || podId === 'All') return PROJECTS_DATA.slice();
  if (podId === 'unassigned') return PROJECTS_DATA.filter((project) => !project.podId);
  return PROJECTS_DATA.filter((project) => project.podId === podId);
}
