/** Hand-written to match supabase/migrations. Replace with `supabase gen types` once the CLI is linked. */
type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Role = "owner" | "admin" | "member" | "viewer";
export type Plan = "free" | "pro" | "team";
export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export type Workspace = { id: string; slug: string; name: string; plan: Plan; created_by: string; created_at: string };
export type WorkspaceMember = { workspace_id: string; user_id: string; role: Role; created_at: string };

/** Columns a browser client may read. key_hash is deliberately absent. */
export type ApiKey = {
  id: string;
  workspace_id: string;
  name: string;
  environment: "live" | "test";
  prefix: string;
  scopes: string[];
  created_by: string | null;
  created_at: string;
  last_used_at: string | null;
  expires_at: string | null;
  revoked_at: string | null;
};
export const API_KEY_COLUMNS =
  "id, workspace_id, name, environment, prefix, scopes, created_by, created_at, last_used_at, expires_at, revoked_at" as const;

export type RequestLog = {
  id: number;
  workspace_id: string;
  api_key_id: string | null;
  method: HttpMethod;
  path: string;
  status: number;
  latency_ms: number;
  ip: string | null;
  user_agent: string | null;
  request_headers: Json;
  request_body: string | null;
  response_body: string | null;
  created_at: string;
};

/** What the list needs. Headers and bodies are fetched only when a row is opened. */
export type LogRow = Pick<RequestLog, "id" | "method" | "path" | "status" | "latency_ms" | "api_key_id" | "created_at">;
export const LOG_LIST_COLUMNS = "id, method, path, status, latency_ms, api_key_id, created_at" as const;

export type WebhookEndpoint = {
  id: string;
  workspace_id: string;
  url: string;
  description: string | null;
  events: string[];
  enabled: boolean;
  secret_last4: string;
  created_at: string;
};
export const WEBHOOK_COLUMNS = "id, workspace_id, url, description, events, enabled, secret_last4, created_at" as const;

export type WebhookDelivery = {
  id: string;
  endpoint_id: string;
  workspace_id: string;
  event_type: string;
  payload: Json;
  status_code: number | null;
  response_ms: number | null;
  attempt: number;
  error: string | null;
  created_at: string;
};

export type HeaderPair = { key: string; value: string };
export type SavedRequest = {
  id: string;
  workspace_id: string;
  name: string;
  method: HttpMethod;
  path: string;
  headers: HeaderPair[];
  body: string | null;
  created_by: string | null;
  created_at: string;
};
export const SAVED_COLUMNS = "id, workspace_id, name, method, path, headers, body, created_by, created_at" as const;

export type UsageDaily = { workspace_id: string; day: string; requests: number; errors: number; p50_ms: number; p95_ms: number };

type Table<Row, Insert, Update = Partial<Insert>> = { Row: Row; Insert: Insert; Update: Update; Relationships: [] };

export type Database = {
  public: {
    Tables: {
      workspaces: Table<Workspace, Pick<Workspace, "slug" | "name"> & Partial<Pick<Workspace, "id" | "plan" | "created_by">>>;
      workspace_members: Table<WorkspaceMember, Pick<WorkspaceMember, "workspace_id" | "user_id" | "role">>;
      api_keys: Table<
        ApiKey & { key_hash: string },
        Pick<ApiKey, "workspace_id" | "name" | "environment" | "prefix"> & { key_hash: string } & Partial<Pick<ApiKey, "scopes" | "expires_at" | "created_by">>,
        // last_used_at is service-role only: the column grant stops browsers from writing it.
        Partial<Pick<ApiKey, "name" | "scopes" | "expires_at" | "revoked_at" | "last_used_at">>
      >;
      request_logs: Table<RequestLog, Omit<RequestLog, "id" | "created_at"> & Partial<Pick<RequestLog, "created_at">>>;
      webhook_endpoints: Table<
        WebhookEndpoint & { secret: string },
        Pick<WebhookEndpoint, "workspace_id" | "url" | "secret_last4"> & { secret: string } & Partial<Pick<WebhookEndpoint, "description" | "events" | "enabled">>,
        // secret and secret_last4 are service-role only: the column grants stop browsers from writing them.
        Partial<Pick<WebhookEndpoint, "url" | "description" | "events" | "enabled" | "secret_last4">> & { secret?: string }
      >;
      webhook_deliveries: Table<WebhookDelivery, Omit<WebhookDelivery, "id" | "created_at"> & Partial<Pick<WebhookDelivery, "created_at">>>;
      usage_daily: Table<UsageDaily, UsageDaily>;
      saved_requests: Table<SavedRequest, Pick<SavedRequest, "workspace_id" | "name" | "method" | "path"> & Partial<Pick<SavedRequest, "headers" | "body">>, Partial<Pick<SavedRequest, "name" | "method" | "path" | "headers" | "body">>>;
    };
    Views: { [_ in never]: never };
    Functions: {
      create_workspace: { Args: { p_name: string; p_slug: string }; Returns: Workspace };
      hit_rate_limit: { Args: { p_key: string }; Returns: { hit_count: number; window_at: string }[] };
      usage_by_key: {
        Args: { p_workspace: string; p_since: string };
        Returns: { key_id: string | null; name: string; prefix: string; requests: number; errors: number }[];
      };
    };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};
