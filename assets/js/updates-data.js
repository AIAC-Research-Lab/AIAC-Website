const UPDATE_CATEGORIES = [
  'All',
  'Research Update',
  'Engineering Update',
  'Workshop',
  'Event',
  'Announcement',
  'Milestone'
];

const UPDATES_DATA = [];

function getAllUpdates() {
  return UPDATES_DATA;
}

function getUpdatesByCategory(category) {
  if (!category || category === 'All') return UPDATES_DATA;
  return UPDATES_DATA.filter(update => update.category.toLowerCase() === category.toLowerCase());
}
