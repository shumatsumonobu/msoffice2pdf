/** @type {import('jest').Config} */
module.exports = {
  // Show individual test results in the console.
  verbose: true,

  // LibreOffice conversion can be slow; allow up to 2 minutes per test.
  testTimeout: 120_000,
};
