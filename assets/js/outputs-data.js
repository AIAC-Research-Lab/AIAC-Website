const OUTPUT_CATEGORIES = [
  'All',
  'Publications',
  'Preprints',
  'Technical Reports',
  'Benchmark Reports',
  'Posters',
  'Demos',
  'Open Source Releases'
];

const OUTPUTS_DATA = [];

function getAllOutputs() {
  return OUTPUTS_DATA;
}

function getOutputsByCategory(category) {
  if (!category || category === 'All') return OUTPUTS_DATA;
  return OUTPUTS_DATA.filter(output => output.type.toLowerCase() === category.toLowerCase());
}
