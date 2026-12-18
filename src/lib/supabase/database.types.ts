export type Database = {
  public: {
    Tables: {
      services: {
        Row: {
          created_at: string;
          id: string;
          last_checked_at: string | null;
          last_is_up: boolean | null;
          last_latency_ms: number | null;
          last_status_code: number | null;
          monitoring_enabled: boolean;
          name: string;
          owner_id: string;
          url: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          last_checked_at?: string | null;
          last_is_up?: boolean | null;
          last_latency_ms?: number | null;
          last_status_code?: number | null;
          monitoring_enabled?: boolean;
          name: string;
          owner_id: string;
          url: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          last_checked_at?: string | null;
          last_is_up?: boolean | null;
          last_latency_ms?: number | null;
          last_status_code?: number | null;
          monitoring_enabled?: boolean;
          name?: string;
          owner_id?: string;
          url?: string;
        };
        Relationships: [];
      };
      service_checks: {
        Row: {
          checked_at: string;
          id: string;
          is_up: boolean;
          latency_ms: number;
          owner_id: string;
          service_id: string;
          status_code: number | null;
        };
        Insert: {
          checked_at?: string;
          id?: string;
          is_up: boolean;
          latency_ms: number;
          owner_id: string;
          service_id: string;
          status_code?: number | null;
        };
        Update: {
          checked_at?: string;
          id?: string;
          is_up?: boolean;
          latency_ms?: number;
          owner_id?: string;
          service_id?: string;
          status_code?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: "service_checks_service_id_fkey";
            columns: ["service_id"];
            isOneToOne: false;
            referencedRelation: "services";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: { [_ in never]: never };
    Functions: { [_ in never]: never };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};

export type ServiceItem = Pick<
  Database["public"]["Tables"]["services"]["Row"],
  | "id"
  | "name"
  | "url"
  | "last_checked_at"
  | "last_is_up"
  | "last_latency_ms"
  | "last_status_code"
  | "monitoring_enabled"
>;

export type ServiceCheckItem = Database["public"]["Tables"]["service_checks"]["Row"];
