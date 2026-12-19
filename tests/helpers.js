// Test-only helpers.

function stable(v) {
  if (Array.isArray(v)) return `[${v.map(stable).join(',')}]`;
  if (v && typeof v === 'object') {
    return `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${stable(v[k])}`).join(',')}}`;
  }
  return JSON.stringify(v);
}

// Compare two states semantically (sorted keys) while ignoring volatile fields.
export function serializableStateCheck(a, b) {
  const strip = (s) => {
    const c = structuredClone(s);
    delete c.roadLoad;
    delete c.agents;
    delete c.events;
    delete c.playSeconds;
    delete c.statsMinute;
    delete c._roadCount;
    delete c._parkCount;
    return stable(c);
  };
  return strip(a) === strip(b);
}
