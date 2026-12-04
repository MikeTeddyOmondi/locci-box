import type {
  RunParams,
  SandboxResult,
  SandboxInfo,
  MetricsData,
  StatsData,
  ApiResponse,
  ApiKey,
  BoxInfo,
  BoxExecResult,
  BoxFile,
} from "../types/index.js";

/**
 * Locci Box API Client
 */
export class LocciBoxAPI {
  constructor(
    private baseUrl: string,
    private apiKey: string,
  ) {
    // Remove trailing slash from baseUrl
    this.baseUrl = baseUrl.replace(/\/$/, "");
  }

  /** fetch, with a network failure reported against the server it was for. */
  private async send(url: string, init: RequestInit): Promise<Response> {
    try {
      return await fetch(url, init);
    } catch (error) {
      // Node and Bun say only "fetch failed"; the cause has the code (ECONNREFUSED, ENOTFOUND).
      const cause = error instanceof Error ? (error.cause as { code?: string; message?: string } | undefined) : undefined;
      const why = cause?.code ?? cause?.message ?? (error instanceof Error ? error.message : String(error));
      throw new Error(`Could not reach the Locci Box API at ${new URL(url).origin}: ${why}`);
    }
  }

  /**
   * Run code in a sandbox
   */
  async runSandbox(params: RunParams): Promise<SandboxResult> {
    const response = await this.request<SandboxResult>("/api/sandbox/run", {
      method: "POST",
      body: JSON.stringify(params),
    });

    return response;
  }

  /**
   * Get sandbox status
   */
  async getSandboxStatus(sandboxId: string): Promise<SandboxInfo> {
    const response = await this.request<SandboxInfo>(
      `/api/sandbox/${sandboxId}/status`,
    );

    return response;
  }

  /**
   * List all active sandboxes for the current tenant
   */
  async listSandboxes(): Promise<SandboxInfo[]> {
    return await this.request<SandboxInfo[]>("/api/sandbox");
  }

  /**
   * Stop a sandbox
   */
  async stopSandbox(sandboxId: string): Promise<void> {
    await this.request(`/api/sandbox/${sandboxId}`, {
      method: "DELETE",
    });
  }

  /** Create a box, or with `boxId` reattach to one (starting it if stopped). */
  async createBox(boxId?: string, language?: string): Promise<BoxInfo> {
    return this.request<BoxInfo>("/api/boxes", {
      method: "POST",
      body: JSON.stringify(boxId ? { box_id: boxId } : { language }),
    });
  }

  /** Your boxes, running and stopped. */
  async listBoxes(): Promise<BoxInfo[]> {
    return this.request<BoxInfo[]>("/api/boxes");
  }

  async getBox(boxId: string): Promise<BoxInfo> {
    return this.request<BoxInfo>(`/api/boxes/${encodeURIComponent(boxId)}`);
  }

  /** Run a shell command in the box (sh -c, in /workspace); `timeout` in seconds. */
  async execBox(boxId: string, command: string, timeout?: number): Promise<BoxExecResult> {
    return this.request<BoxExecResult>(`/api/boxes/${encodeURIComponent(boxId)}/exec`, {
      method: "POST",
      body: JSON.stringify({ command, timeout }),
    });
  }

  /**
   * Where to open the box's terminal websocket: the API's terminal path with a
   * one-time ticket (good for 30 s), since a WebSocket carries no header.
   */
  async terminalUrl(boxId: string): Promise<string> {
    const path = `/api/boxes/${encodeURIComponent(boxId)}/terminal`;
    const { ticket } = await this.request<{ ticket: string }>(path, { method: "POST" });
    const url = new URL(`${this.baseUrl}${path}`);
    url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
    url.searchParams.set("ticket", ticket);
    return url.toString();
  }

  async writeBoxFile(
    boxId: string,
    path: string,
    content: string,
    encoding: "utf8" | "base64" = "utf8",
  ): Promise<{ box_id: string; path: string; size: number }> {
    return this.request(`/api/boxes/${encodeURIComponent(boxId)}/files`, {
      method: "PUT",
      body: JSON.stringify({ path, content, encoding }),
    });
  }

  async readBoxFile(boxId: string, path: string): Promise<BoxFile> {
    return this.request<BoxFile>(
      `/api/boxes/${encodeURIComponent(boxId)}/files?path=${encodeURIComponent(path)}`,
    );
  }

  /** Stop a box, keeping its disk; it starts again on the next call. */
  async stopBox(boxId: string): Promise<BoxInfo> {
    return this.request<BoxInfo>(`/api/boxes/${encodeURIComponent(boxId)}/stop`, { method: "POST" });
  }

  /** Delete a box and its /workspace. */
  async removeBox(boxId: string): Promise<void> {
    await this.request(`/api/boxes/${encodeURIComponent(boxId)}`, { method: "DELETE" });
  }

  /**
   * Get metrics (requires admin key)
   */
  async getMetrics(): Promise<MetricsData> {
    return await this.request<MetricsData>("/api/metrics");
  }

  /**
   * Get per-tenant stats for the logged-in user (requires JWT)
   */
  async getStats(jwtToken: string): Promise<StatsData> {
    return this.request<StatsData>("/api/stats", {}, jwtToken);
  }

  /**
   * Log in with email + password, returns JWT token
   */
  async login(
    email: string,
    password: string,
  ): Promise<{ token: string; user: { id: string; email: string; role: string } }> {
    const url = `${this.baseUrl}/api/auth/login`;
    const response = await this.send(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    const data = await readJson<
      ApiResponse<{
        token: string;
        user: { id: string; email: string; role: string };
      }>
    >(response, url);
    if (!response.ok || !data.success || !data.data) {
      throw new Error(data.error || "Login failed");
    }
    return data.data;
  }

  /** List API keys (requires JWT) */
  async listKeys(jwtToken: string): Promise<ApiKey[]> {
    return this.request<ApiKey[]>("/api/keys", {}, jwtToken);
  }

  /** Create a new API key (requires JWT) — returns the full key once */
  async createKey(name: string, jwtToken: string): Promise<ApiKey> {
    return this.request<ApiKey>("/api/keys", { method: "POST", body: JSON.stringify({ name }) }, jwtToken);
  }

  /** Revoke an API key (requires JWT) */
  async revokeKey(id: string, jwtToken: string): Promise<void> {
    await this.request<void>(`/api/keys/${id}/revoke`, { method: "PATCH" }, jwtToken);
  }

  /** Delete an API key permanently (requires JWT) */
  async deleteKey(id: string, jwtToken: string): Promise<void> {
    await this.request<void>(`/api/keys/${id}`, { method: "DELETE" }, jwtToken);
  }

  /**
   * Test connection to the API
   */
  async testConnection(): Promise<boolean> {
    try {
      const response = await fetch(`${this.baseUrl}/health`);
      return response.ok;
    } catch {
      return false;
    }
  }

  /**
   * Make an HTTP request to the API.
   * Pass `overrideAuth` to use a JWT token instead of the configured API key.
   */
  private async request<T>(
    path: string,
    options: RequestInit = {},
    overrideAuth?: string,
  ): Promise<T> {
    const url = `${this.baseUrl}${path}`;

    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      Authorization: `Bearer ${overrideAuth ?? this.apiKey}`,
      ...(options.headers as Record<string, string>),
    };

    try {
      const response = await this.send(url, { ...options, headers });
      const data = await readJson<ApiResponse<T>>(response, url);

      if (!response.ok) {
        this.handleError(response.status, data);
      }

      if (!data.success) {
        throw new Error(data.error || "Unknown error occurred");
      }

      return data.data as T;
    } catch (error) {
      if (error instanceof Error) {
        throw error;
      }
      throw new Error("Network error: Unable to connect to Locci Box API");
    }
  }

  /**
   * Handle API errors
   */
  private handleError(status: number, data: ApiResponse): never {
    switch (status) {
      case 400:
        throw new Error(data.error || "Bad request");
      case 401:
        throw new Error("Authentication failed. Please check your API key.");
      case 403:
        throw new Error("Access forbidden. You don't have permission.");
      case 404:
        throw new Error(data.error || "Resource not found");
      case 429:
        const retryAfter = data.retry_after
          ? ` Try again in ${data.retry_after} seconds.`
          : "";
        throw new Error(`Rate limit exceeded.${retryAfter}`);
      case 503:
        throw new Error(
          data.error ||
            "Service unavailable. Maximum concurrent sandboxes reached.",
        );
      case 500:
      default:
        throw new Error(data.error || "Internal server error");
    }
  }
}

/**
 * The body of an API response as JSON. Anything else (a proxy's error page,
 * a dev server's HTML) becomes an error naming the server and the HTTP status,
 * instead of "JSON Parse error: Unrecognized token '<'".
 */
async function readJson<T>(response: Response, url: string): Promise<T> {
  const text = await response.text();
  try {
    return JSON.parse(text) as T;
  } catch {
    const origin = new URL(url).origin;
    const label = /^[\w '-]+$/.test(response.statusText) ? ` ${response.statusText}` : ""; // Cloudflare sends "<none>"
    const status = `HTTP ${response.status}${label}`;
    let hint = "";
    if (response.status >= 520 && response.status <= 530) {
      hint = " Cloudflare could not reach the server behind it: it is down or its tunnel is not running.";
    } else if (response.status === 502 || response.status === 503 || response.status === 504) {
      hint = " The server or a proxy in front of it is not responding.";
    } else if (response.ok) {
      hint = " Is this the Locci Box API URL, not the web console's?";
    }
    throw new Error(`The Locci Box API at ${origin} answered ${status} without JSON.${hint}`);
  }
}

/**
 * Create an API client from a profile
 */
export function createAPIClient(apiUrl: string, apiKey: string): LocciBoxAPI {
  return new LocciBoxAPI(apiUrl, apiKey);
}

// Made with Bob
