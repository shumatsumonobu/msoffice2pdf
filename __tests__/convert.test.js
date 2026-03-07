const fs = require('fs');
const path = require('path');
const msoffice2pdf = require('../dist/build.common');

const FIXTURES_DIR = path.join(__dirname, 'fixtures');
const OUTPUT_DIR = path.join(__dirname, 'output');

// Clean output directory before tests so results are always fresh.
// Converted PDFs are kept after tests for manual inspection.
beforeAll(() => {
  if (fs.existsSync(OUTPUT_DIR))
    fs.rmSync(OUTPUT_DIR, {recursive: true});
  fs.mkdirSync(OUTPUT_DIR);
});

/**
 * Helper: convert a document and verify the output PDF exists.
 */
async function expectConversion(inputFile, outputFile, options) {
  const inputPath = path.join(FIXTURES_DIR, inputFile);
  const outputPath = path.join(OUTPUT_DIR, outputFile);
  await msoffice2pdf(inputPath, outputPath, options);
  expect(fs.existsSync(outputPath)).toBe(true);
}

describe('PowerPoint (.pptx) to PDF', () => {
  test('converts without options', async () => {
    await expectConversion('powerpoint.pptx', 'powerpoint.pdf');
  });

  test('converts with language option', async () => {
    await expectConversion('powerpoint_ja.pptx', 'powerpoint_ja.pdf', {language: 'ja'});
  });
});

describe('PowerPoint 97-2003 (.ppt) to PDF', () => {
  test('converts without options', async () => {
    await expectConversion('powerpoint97-2003.ppt', 'powerpoint97-2003.pdf');
  });

  test('converts with language option', async () => {
    await expectConversion('powerpoint97-2003_ja.ppt', 'powerpoint97-2003_ja.pdf', {language: 'ja'});
  });
});

describe('Word (.docx) to PDF', () => {
  test('converts without options', async () => {
    await expectConversion('word.docx', 'word.pdf');
  });

  test('converts with language option', async () => {
    await expectConversion('word_ja.docx', 'word_ja.pdf', {language: 'ja'});
  });
});

describe('Word 97-2003 (.doc) to PDF', () => {
  test('converts without options', async () => {
    await expectConversion('word97-2003.doc', 'word97-2003.pdf');
  });

  test('converts with language option', async () => {
    await expectConversion('word97-2003_ja.doc', 'word97-2003_ja.pdf', {language: 'ja'});
  });
});

describe('Excel (.xlsx) to PDF', () => {
  test('converts without options', async () => {
    await expectConversion('excel.xlsx', 'excel.pdf');
  });

  test('converts with language option', async () => {
    await expectConversion('excel_ja.xlsx', 'excel_ja.pdf', {language: 'ja'});
  });
});

describe('Excel 97-2003 (.xls) to PDF', () => {
  test('converts without options', async () => {
    await expectConversion('excel97-2003.xls', 'excel97-2003.pdf');
  });

  test('converts with language option', async () => {
    await expectConversion('excel97-2003_ja.xls', 'excel97-2003_ja.pdf', {language: 'ja'});
  });
});
