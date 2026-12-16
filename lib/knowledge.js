function getKnowledge(className) {
  const normalized = String(className || '').toLowerCase();

  if (normalized.includes('negative')) {
    return {
      isCrack: false,
      label: 'No Crack',
      reason: 'No crack pattern detected. The wall looks healthy.',
      suggestion: 'No action needed.'
    };
  }

  return {
    isCrack: true,
    label: 'Crack Detected',
    reason:
      'Common causes: concrete shrinkage while curing, temperature changes, foundation settlement, moisture damage or overloading.',
    suggestion:
      'Measure the width and re-check after a few weeks. If wider than about 3 mm or growing, get a structural engineer to inspect; otherwise seal with filler or epoxy.'
  };
}

module.exports = { getKnowledge };
