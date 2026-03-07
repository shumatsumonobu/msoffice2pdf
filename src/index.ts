import path from 'path';
import fs from 'fs';
import url from 'url';
import {execFile} from 'child_process';
import {globSync} from 'glob';
import tmp from 'tmp';
import Options from '~/interfaces/Options';
import UnsupportedOSError from '~/errors/UnsupportedOSError';
import LibreOfficeNotFoundError from '~/errors/LibreOfficeNotFoundError';
import SpecifiedLibreOfficeNotFoundError from '~/errors/SpecifiedLibreOfficeNotFoundError';
import InputFileNotFoundError from '~/errors/InputFileNotFoundError';
import UnsupportedFileError from '~/errors/UnsupportedFileError';
import UnsupportedLanguageError from '~/errors/UnsupportedLanguageError';

/** Regex matching supported Office file extensions (.ppt, .pptx, .doc, .docx, .xls, .xlsx). */
const SUPPORTED_EXTENSIONS = /^\.(ppt|doc|xls)x?$/i;

/** Regex matching all valid language/locale codes accepted by the `language` option. */
const SUPPORTED_LANGUAGES = /^(af|sq|ar-dz|ar-bh|ar-eg|ar-iq|ar-jo|ar-kw|ar-lb|ar-ly|ar-ma|ar-om|ar-qa|ar-sa|ar-sy|ar-tn|ar-ae|ar-ye|eu|be|bg|ca|zh-hk|zh-cn|zh-sg|zh-tw|hr|cs|da|nl-be|nl|en|en-au|en-bz|en-ca|en-ie|en-jm|en-nz|en-za|en-tt|en-gb|en-us|et|fo|fa|fi|fr-be|fr-ca|fr-lu|fr|fr-ch|gd|de-at|de-li|de-lu|de|de-ch|el|he|hi|hu|is|id|ga|it|it-ch|ja|ko|ku|lv|lt|mk|ml|ms|mt|no|nb|nn|pl|pt-br|pt|pa|rm|ro|ro-md|ru|ru-md|sr|sk|sl|sb|es-ar|es-bo|es-cl|es-co|es-cr|es-do|es-ec|es-sv|es-gt|es-hn|es-mx|es-ni|es-pa|es-py|es-pe|es-pr|es|es-uy|es-ve|sv|sv-fi|th|ts|tn|tr|ua|ur|ve|vi|cy|xh|ji|zu)$/;

/**
 * Find the first accessible LibreOffice binary on the system.
 *
 * Searches platform-specific candidate paths in order and returns
 * the first one that exists and is accessible. On Linux and Windows,
 * glob patterns are used to match version-numbered installation
 * directories (e.g. `/opt/libreoffice26.2/`).
 *
 * @returns The absolute path to the LibreOffice `soffice` binary.
 * @throws {UnsupportedOSError} If the current OS is not Linux, macOS, or Windows.
 * @throws {LibreOfficeNotFoundError} If no binary is found at any candidate path.
 */
function findLibreOfficeBinary(): string {
  let candidatePaths: string[];

  if (process.platform === 'linux')
    candidatePaths = [
      // Package-manager installs (apt, dnf, snap).
      '/usr/bin/libreoffice',
      '/usr/bin/soffice',
      '/snap/bin/libreoffice',
      // RPM direct installs (e.g. Amazon Linux 2023).
      ...globSync('/opt/libreoffice*/program/soffice'),
      ...globSync('/usr/lib/libreoffice*/program/soffice'),
      ...globSync('/usr/lib64/libreoffice*/program/soffice'),
    ];
  else if (process.platform === 'darwin')
    candidatePaths = [
      '/Applications/LibreOffice.app/Contents/MacOS/soffice',
    ];
  else if (process.platform === 'win32')
    // globSync requires forward slashes, so backslashes from path.join are normalized.
    candidatePaths = [
      ...globSync(path.join(process.env.PROGRAMFILES as string, 'LibreOffice*/program/soffice.exe').replaceAll('\\', '/')),
      ...globSync(path.join(process.env['PROGRAMFILES(X86)'] as string, 'LibreOffice*/program/soffice.exe').replaceAll('\\', '/')),
    ];
  else
    throw new UnsupportedOSError();

  // Check each candidate for existence and read permission.
  const binaryPath = candidatePaths.find(candidate => {
    try {
      fs.accessSync(candidate);
      return true;
    } catch {}
    return false;
  });

  if (!binaryPath)
    throw new LibreOfficeNotFoundError();
  return binaryPath;
}

/**
 * Build the command-line arguments for LibreOffice headless PDF conversion.
 *
 * @param inputPath  Path to the source Office document.
 * @param outputDir  Directory where LibreOffice writes the converted PDF.
 * @param profileDir Temporary user-profile directory for this invocation.
 *                   Each call uses a unique profile so that parallel conversions
 *                   do not interfere with each other.
 * @param language   Optional locale code for the document (e.g. `'ja'`, `'en-us'`).
 * @returns An array of command-line arguments to pass to `execFile`.
 */
function buildConversionArgs(inputPath: string, outputDir: string, profileDir: string, language?: string): string[] {
  const args = [
    `-env:UserInstallation=${url.pathToFileURL(profileDir)}`,
    '--headless',
    '--norestore',
  ];
  if (language)
    args.push(`--language=${language}`);
  args.push('--convert-to', 'pdf', inputPath, '--outdir', outputDir);
  return args;
}

/**
 * Move a file, handling cross-device moves gracefully.
 *
 * `fs.renameSync` fails with `EXDEV` when source and destination reside on
 * different filesystems (e.g. `/tmp` → `/var/www` on Linux). This function
 * falls back to copy-then-delete in that case.
 *
 * @param sourcePath Path of the file to move.
 * @param destPath   Destination path.
 */
function moveFile(sourcePath: string, destPath: string): void {
  try {
    fs.renameSync(sourcePath, destPath);
  } catch (e: any) {
    if (e.code === 'EXDEV') {
      fs.copyFileSync(sourcePath, destPath);
      fs.unlinkSync(sourcePath);
    } else {
      throw e;
    }
  }
}

/**
 * Convert a Microsoft Office document to PDF using LibreOffice.
 *
 * Spawns LibreOffice in headless mode with an isolated user profile,
 * so multiple conversions can run in parallel safely. The converted PDF
 * is written to `outputPath`; parent directories are created if needed.
 *
 * Supported formats: `.ppt`, `.pptx`, `.doc`, `.docx`, `.xls`, `.xlsx`.
 *
 * @param inputPath  Path to the source Office document.
 * @param outputPath Destination path for the generated PDF.
 * @param options    Optional configuration (custom binary path, language).
 * @returns Resolves when the PDF has been written to `outputPath`.
 *
 * @throws {InputFileNotFoundError}            If `inputPath` does not exist.
 * @throws {UnsupportedFileError}              If the file extension is not supported.
 * @throws {UnsupportedLanguageError}          If `options.language` is not a valid code.
 * @throws {UnsupportedOSError}                If the OS is not Linux, macOS, or Windows.
 * @throws {LibreOfficeNotFoundError}          If no LibreOffice binary is found.
 * @throws {SpecifiedLibreOfficeNotFoundError} If `options.libreOfficeBinaryPath` does not exist.
 *
 * @example
 * // Basic usage
 * await msoffice2pdf('report.docx', 'report.pdf');
 *
 * @example
 * // With options
 * await msoffice2pdf('report.docx', 'report.pdf', {
 *   language: 'ja',
 *   libreOfficeBinaryPath: '/opt/libreoffice26.2/program/soffice',
 * });
 */
export default async (inputPath: string, outputPath: string, options?: Options): Promise<void> => {
  return new Promise((resolve, reject) => {
    try {
      // Apply defaults so every property is always present.
      const opts = {
        libreOfficeBinaryPath: undefined as string | undefined,
        language: undefined as string | undefined,
        ...options,
      };

      // --- Validation ---

      if (!fs.existsSync(inputPath))
        throw new InputFileNotFoundError(inputPath);

      if (!path.extname(inputPath).match(SUPPORTED_EXTENSIONS))
        throw new UnsupportedFileError();

      if (opts.language && !opts.language.match(SUPPORTED_LANGUAGES))
        throw new UnsupportedLanguageError(opts.language);

      // --- Resolve LibreOffice binary ---

      let binaryPath: string;
      if (opts.libreOfficeBinaryPath) {
        if (!fs.existsSync(opts.libreOfficeBinaryPath))
          throw new SpecifiedLibreOfficeNotFoundError(opts.libreOfficeBinaryPath);
        binaryPath = opts.libreOfficeBinaryPath;
      } else {
        binaryPath = findLibreOfficeBinary();
      }

      // --- Execute conversion ---

      // Each invocation gets its own user-profile and staging directories
      // to allow safe parallel conversions.
      const userProfileDir = tmp.dirSync({prefix: 'msoffice2pdf', unsafeCleanup: true});
      const stagingDir = tmp.dirSync({prefix: 'msoffice2pdf', unsafeCleanup: true});

      const args = buildConversionArgs(inputPath, stagingDir.name, userProfileDir.name, opts.language);

      execFile(binaryPath, args, err => {
        if (err) {
          userProfileDir.removeCallback();
          stagingDir.removeCallback();
          return void reject(err);
        }

        try {
          // Create parent directories for the output path if they don't exist.
          const outputDir = path.dirname(outputPath);
          if (!fs.existsSync(outputDir))
            fs.mkdirSync(outputDir, {recursive: true});

          // LibreOffice writes the PDF to the staging directory using the
          // input file's basename. Move it to the caller's desired path.
          const stagedPdfPath = path.join(stagingDir.name, `${path.parse(inputPath).name}.pdf`);
          moveFile(stagedPdfPath, outputPath);
        } catch (e) {
          userProfileDir.removeCallback();
          stagingDir.removeCallback();
          return void reject(e);
        }

        // Clean up temporary directories.
        userProfileDir.removeCallback();
        stagingDir.removeCallback();

        resolve();
      });
    } catch (err) {
      reject(err);
    }
  });
}
