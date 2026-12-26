// The package's version, in one place.
//
// Both entries report it - the builder's, and the runtime's that a host's own
// API reads a built world through - and neither may import the other, so it
// sits in the support layer with the format's names. `test/entry.test.js`
// holds it equal to package.json, which is what stops the two from drifting.

/** The package's version, kept equal to package.json by a test. */
export const VERSION = '1.0.0-alpha.0.0.0';
