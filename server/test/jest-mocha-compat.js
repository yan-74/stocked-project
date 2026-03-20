// Mocha compatibility aliases so existing tests can run under Jest.
if (typeof globalThis.before === 'undefined') {
  globalThis.before = globalThis.beforeAll;
}

if (typeof globalThis.after === 'undefined') {
  globalThis.after = globalThis.afterAll;
}
