/**
 * Thrown when no LibreOffice binary is found at any of the
 * platform-specific search paths during auto-detection.
 *
 * To resolve, either install LibreOffice or pass a custom path
 * via the `libreOfficeBinaryPath` option.
 */
export default class LibreOfficeNotFoundError extends Error {
  constructor() {
    super('Could not find LibreOffice binary. Please install LibreOffice or specify libreOfficeBinaryPath');
    this.name = 'LibreOfficeNotFoundError';
  }
}
