/** A problem the user can fix. The code lets the page show it in the reader's language. */
export class InputError extends Error {
  code: string;
  params: Record<string, string | number>;
  constructor(code: string, message: string, params: Record<string, string | number> = {}) {
    super(message);
    this.code = code;
    this.params = params;
  }
}
