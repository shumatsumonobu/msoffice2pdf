const path = require('path');
const msoffice2pdf = require('../dist/build.common');

const FIXTURES_DIR = path.join(__dirname, 'fixtures');
const OUTPUT_DIR = path.join(__dirname, 'output');

describe('Error handling', () => {
  test('throws UnsupportedOSError for unsupported platform', async () => {
    const originalPlatform = process.platform;
    try {
      Object.defineProperty(process, 'platform', {value: 'unknown'});
      const inputPath = path.join(FIXTURES_DIR, 'powerpoint.pptx');
      const outputPath = path.join(OUTPUT_DIR, 'powerpoint.pdf');
      await expect(msoffice2pdf(inputPath, outputPath))
        .rejects.toThrow('is not supported');
    } finally {
      Object.defineProperty(process, 'platform', {value: originalPlatform});
    }
  });

  test('throws UnsupportedFileError for non-Office file', async () => {
    const inputPath = path.join(FIXTURES_DIR, 'planttext.txt');
    const outputPath = path.join(OUTPUT_DIR, 'planttext.pdf');
    await expect(msoffice2pdf(inputPath, outputPath))
      .rejects.toThrow('Unsupported file format');
  });

  test('throws InputFileNotFoundError for missing input file', async () => {
    const inputPath = path.join(FIXTURES_DIR, 'nonexistent.pptx');
    const outputPath = path.join(OUTPUT_DIR, 'nonexistent.pdf');
    await expect(msoffice2pdf(inputPath, outputPath))
      .rejects.toThrow('Input file not found');
  });

  test('throws SpecifiedLibreOfficeNotFoundError for invalid binary path', async () => {
    const inputPath = path.join(FIXTURES_DIR, 'powerpoint.pptx');
    const outputPath = path.join(OUTPUT_DIR, 'powerpoint.pdf');
    await expect(msoffice2pdf(inputPath, outputPath, {libreOfficeBinaryPath: '/invalid/path'}))
      .rejects.toThrow('was not found');
  });

  test('throws UnsupportedLanguageError for invalid language code', async () => {
    const inputPath = path.join(FIXTURES_DIR, 'powerpoint.pptx');
    const outputPath = path.join(OUTPUT_DIR, 'powerpoint.pdf');
    await expect(msoffice2pdf(inputPath, outputPath, {language: 'invalid'}))
      .rejects.toThrow('Unsupported language code');
  });
});
