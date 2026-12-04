// The declaration the About page shows: energy conservation for a free particle,
// a result every physicist knows, here stated and proved so that a machine can
// check it.
//
// The file and line are quoted from the snapshot in public/data/declarations.json.
// They are written out here rather than looked up at run time, because the page
// should not fetch 1.8 MB to print one line; tests/unit/declarations.test.js
// checks them against the snapshot so that a stale citation fails the build.
export const specimen = {
  fullName: "ClassicalMechanics.FreeParticle.kineticEnergy_conserved",
  kind: "theorem",
  namespace: "ClassicalMechanics.FreeParticle.",
  name: "kineticEnergy_conserved",
  file: "Physlib/ClassicalMechanics/FreeParticle/Basic.lean",
  line: 198,
};
