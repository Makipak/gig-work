// Type ini di-generate berdasarkan schema yang SUDAH LIVE di project Supabase
// "mobile-apps" (sjpazwgwhdpwtonnbrwg), hasil baca langsung dari information_schema
// lewat Supabase MCP — bukan tebakan, jadi nama kolom & FK-nya akurat 1:1.
//
// Kalau nanti kamu ubah schema.sql (nambah kolom, tabel baru, dst), generate
// ulang file ini dengan salah satu cara:
//   1. Minta saya generate ulang lewat MCP (paling gampang, kayak yang barusan)
//   2. `npx supabase login` lalu `npm run gen:types` (perlu Supabase CLI)

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          full_name: string;
          avatar_url: string | null;
          rating_avg: number;
          rating_count: number;
          is_suspended: boolean;
          suspended_until: string | null;
          created_at: string;
        };
        Insert: {
          id: string;
          full_name: string;
          avatar_url?: string | null;
          rating_avg?: number;
          rating_count?: number;
          is_suspended?: boolean;
          suspended_until?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          full_name?: string;
          avatar_url?: string | null;
          rating_avg?: number;
          rating_count?: number;
          is_suspended?: boolean;
          suspended_until?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      profile_private: {
        Row: {
          profile_id: string;
          phone: string;
        };
        Insert: {
          profile_id: string;
          phone: string;
        };
        Update: {
          profile_id?: string;
          phone?: string;
        };
        Relationships: [
          {
            foreignKeyName: "profile_private_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      tasks: {
        Row: {
          id: string;
          poster_id: string;
          title: string;
          description: string | null;
          price: number;
          category: string | null;
          location: unknown | null; // geography(point,4326) — PostGIS, bukan tipe JS primitif
          status: string;
          slots_needed: number;
          slots_filled: number;
          scheduled_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          poster_id: string;
          title: string;
          description?: string | null;
          price: number;
          category?: string | null;
          location?: unknown | null;
          status?: string;
          slots_needed?: number;
          slots_filled?: number;
          scheduled_at?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          poster_id?: string;
          title?: string;
          description?: string | null;
          price?: number;
          category?: string | null;
          location?: unknown | null;
          status?: string;
          slots_needed?: number;
          slots_filled?: number;
          scheduled_at?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "tasks_poster_id_fkey";
            columns: ["poster_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      task_claims: {
        Row: {
          id: string;
          task_id: string;
          worker_id: string;
          poster_id: string | null;
          status: string;
          claimed_at: string;
          completed_at: string | null;
        };
        Insert: {
          id?: string;
          task_id: string;
          worker_id: string;
          poster_id?: string | null;
          status?: string;
          claimed_at?: string;
          completed_at?: string | null;
        };
        Update: {
          id?: string;
          task_id?: string;
          worker_id?: string;
          poster_id?: string | null;
          status?: string;
          claimed_at?: string;
          completed_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "task_claims_task_id_fkey";
            columns: ["task_id"];
            isOneToOne: false;
            referencedRelation: "tasks";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "task_claims_worker_id_fkey";
            columns: ["worker_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "task_claims_poster_id_fkey";
            columns: ["poster_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      reviews: {
        Row: {
          id: string;
          task_id: string;
          reviewer_id: string;
          reviewee_id: string;
          rating: number;
          comment: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          task_id: string;
          reviewer_id: string;
          reviewee_id: string;
          rating: number;
          comment?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          task_id?: string;
          reviewer_id?: string;
          reviewee_id?: string;
          rating?: number;
          comment?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "reviews_task_id_fkey";
            columns: ["task_id"];
            isOneToOne: false;
            referencedRelation: "tasks";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "reviews_reviewer_id_fkey";
            columns: ["reviewer_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "reviews_reviewee_id_fkey";
            columns: ["reviewee_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      messages: {
        Row: {
          id: string;
          task_id: string;
          sender_id: string;
          content: string;
          created_at: string;
          read_at: string | null;
        };
        Insert: {
          id?: string;
          task_id: string;
          sender_id: string;
          content: string;
          created_at?: string;
          read_at?: string | null;
        };
        Update: {
          id?: string;
          task_id?: string;
          sender_id?: string;
          content?: string;
          created_at?: string;
          read_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "messages_task_id_fkey";
            columns: ["task_id"];
            isOneToOne: false;
            referencedRelation: "tasks";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "messages_sender_id_fkey";
            columns: ["sender_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: { [_ in never]: never };
    Functions: {
      nearby_tasks: {
        Args: {
          user_lat: number;
          user_lng: number;
          radius_meters?: number;
        };
        Returns: {
          id: string;
          title: string;
          price: number;
          category: string | null;
          slots_needed: number;
          slots_filled: number;
          distance_meters: number;
        }[];
      };
    };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};
