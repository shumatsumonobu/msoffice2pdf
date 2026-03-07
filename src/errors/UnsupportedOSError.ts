/**
 * Thrown when `msoffice2pdf()` is called on an operating system other
 * than Linux, macOS, or Windows.
 */
export default class UnsupportedOSError extends Error {
  constructor() {
    super(`${process.platform} is not supported. msoffice2pdf supports Linux, macOS, and Windows`);
    this.name = 'UnsupportedOSError';
  }
}
