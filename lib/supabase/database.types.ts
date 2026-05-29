export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: "14.5";
  };
  public: {
    Tables: {
      chat_messages: {
        Row: {
          content: string;
          created_at: string;
          id: string;
          role: string;
          session_id: string;
        };
        Insert: {
          content: string;
          created_at?: string;
          id: string;
          role: string;
          session_id: string;
        };
        Update: {
          content?: string;
          created_at?: string;
          id?: string;
          role?: string;
          session_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "chat_messages_session_id_fkey";
            columns: ["session_id"];
            isOneToOne: false;
            referencedRelation: "chat_sessions";
            referencedColumns: ["id"];
          },
        ];
      };
      chat_sessions: {
        Row: {
          created_at: string;
          device_id: string;
          id: string;
          title: string;
          updated_at: string;
        };
        Insert: {
          created_at?: string;
          device_id: string;
          id: string;
          title?: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          device_id?: string;
          id?: string;
          title?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      device_preferences: {
        Row: {
          active_session_id: string | null;
          created_at: string;
          device_id: string;
          selected_server_id: string | null;
          updated_at: string;
        };
        Insert: {
          active_session_id?: string | null;
          created_at?: string;
          device_id: string;
          selected_server_id?: string | null;
          updated_at?: string;
        };
        Update: {
          active_session_id?: string | null;
          created_at?: string;
          device_id?: string;
          selected_server_id?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      mcp_servers: {
        Row: {
          args_text: string;
          command: string;
          created_at: string;
          description: string;
          device_id: string;
          enabled: boolean;
          env_text: string;
          headers_text: string;
          id: string;
          name: string;
          transport: string;
          updated_at: string;
          url: string;
        };
        Insert: {
          args_text?: string;
          command?: string;
          created_at?: string;
          description?: string;
          device_id: string;
          enabled?: boolean;
          env_text?: string;
          headers_text?: string;
          id: string;
          name: string;
          transport: string;
          updated_at?: string;
          url?: string;
        };
        Update: {
          args_text?: string;
          command?: string;
          created_at?: string;
          description?: string;
          device_id?: string;
          enabled?: boolean;
          env_text?: string;
          headers_text?: string;
          id?: string;
          name?: string;
          transport?: string;
          updated_at?: string;
          url?: string;
        };
        Relationships: [];
      };
      mcp_test_logs: {
        Row: {
          device_id: string;
          error_text: string | null;
          id: string;
          kind: string;
          latency_ms: number;
          logged_at: string;
          request_text: string;
          response_text: string | null;
          server_id: string;
          server_name: string;
          target: string;
        };
        Insert: {
          device_id: string;
          error_text?: string | null;
          id: string;
          kind: string;
          latency_ms?: number;
          logged_at?: string;
          request_text: string;
          response_text?: string | null;
          server_id: string;
          server_name: string;
          target: string;
        };
        Update: {
          device_id?: string;
          error_text?: string | null;
          id?: string;
          kind?: string;
          latency_ms?: number;
          logged_at?: string;
          request_text?: string;
          response_text?: string | null;
          server_id?: string;
          server_name?: string;
          target?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      [_ in never]: never;
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};
