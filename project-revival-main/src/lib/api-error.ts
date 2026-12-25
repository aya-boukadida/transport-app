// Carries only the HTTP status: the server's French `erreur` text is never shown. 0 = no connection.
export class ApiError extends Error {
  constructor(public readonly status: number) {
    super(`Request failed with status ${status}`);
    this.name = "ApiError";
  }
}
