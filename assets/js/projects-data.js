const PROJECTS_DATA = [];

function getAllProjects() {
  return PROJECTS_DATA;
}

function getProjectsByStatus(status) {
  if (!status || status === 'All') return PROJECTS_DATA;
  return PROJECTS_DATA.filter(project => project.status.toLowerCase() === status.toLowerCase());
}

function getProjectsByPod(podId) {
  if (!podId || podId === 'All') return PROJECTS_DATA;
  return PROJECTS_DATA.filter(project => project.podId === podId);
}
