/**
 * Сгенерировано Supabase по схеме public.
 * Перегенерировать после каждой миграции, руками не править.
 */
export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      announcement_reads: {
        Row: {
          entry_id: string
          read_at: string
          staff_id: string
        }
        ComputedFields: never
        Insert: {
          entry_id: string
          read_at?: string
          staff_id: string
        }
        Update: {
          entry_id?: string
          read_at?: string
          staff_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "announcement_reads_entry_id_fkey"
            columns: ["entry_id"]
            isOneToOne: false
            referencedRelation: "entries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "announcement_reads_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
      compliments: {
        Row: {
          created_at: string
          decided_by: string | null
          entry_id: string
          id: string
          reason: string | null
          requested_by: string
          status: string
          what: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          decided_by?: string | null
          entry_id: string
          id?: string
          reason?: string | null
          requested_by: string
          status?: string
          what: string
        }
        Update: {
          created_at?: string
          decided_by?: string | null
          entry_id?: string
          id?: string
          reason?: string | null
          requested_by?: string
          status?: string
          what?: string
        }
        Relationships: [
          {
            foreignKeyName: "compliments_decided_by_fkey"
            columns: ["decided_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "compliments_entry_id_fkey"
            columns: ["entry_id"]
            isOneToOne: false
            referencedRelation: "entries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "compliments_requested_by_fkey"
            columns: ["requested_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
      dining_tables: {
        Row: {
          code: string
          sort: number
          zone: string
        }
        ComputedFields: never
        Insert: {
          code: string
          sort: number
          zone: string
        }
        Update: {
          code?: string
          sort?: number
          zone?: string
        }
        Relationships: []
      }
      entries: {
        Row: {
          author_id: string
          category: string | null
          created_at: string
          deleted_at: string | null
          deleted_by: string | null
          dish: string | null
          edited_at: string | null
          id: string
          kind: string
          mood: string | null
          needs_action: boolean
          note: string | null
          photo_path: string | null
          pinned: boolean
          shift_id: string
          table_code: string | null
          tag_ids: string[]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          category?: string | null
          created_at?: string
          deleted_at?: string | null
          deleted_by?: string | null
          dish?: string | null
          edited_at?: string | null
          id?: string
          kind?: string
          mood?: string | null
          needs_action?: boolean
          note?: string | null
          photo_path?: string | null
          pinned?: boolean
          shift_id: string
          table_code?: string | null
          tag_ids?: string[]
          updated_at?: string
        }
        Update: {
          author_id?: string
          category?: string | null
          created_at?: string
          deleted_at?: string | null
          deleted_by?: string | null
          dish?: string | null
          edited_at?: string | null
          id?: string
          kind?: string
          mood?: string | null
          needs_action?: boolean
          note?: string | null
          photo_path?: string | null
          pinned?: boolean
          shift_id?: string
          table_code?: string | null
          tag_ids?: string[]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "entries_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "entries_deleted_by_fkey"
            columns: ["deleted_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "entries_shift_id_fkey"
            columns: ["shift_id"]
            isOneToOne: false
            referencedRelation: "shifts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "entries_table_code_fkey"
            columns: ["table_code"]
            isOneToOne: false
            referencedRelation: "dining_tables"
            referencedColumns: ["code"]
          },
        ]
      }
      entry_tags: {
        Row: {
          active: boolean
          created_at: string
          id: string
          label: string
          sort: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          id?: string
          label: string
          sort?: number
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          id?: string
          label?: string
          sort?: number
          updated_at?: string
        }
        Relationships: []
      }
      shifts: {
        Row: {
          booked: number | null
          closed_at: string | null
          created_at: string
          id: string
          manager_id: string | null
          shift_date: string
          updated_at: string
          walkins: number | null
        }
        ComputedFields: never
        Insert: {
          booked?: number | null
          closed_at?: string | null
          created_at?: string
          id?: string
          manager_id?: string | null
          shift_date: string
          updated_at?: string
          walkins?: number | null
        }
        Update: {
          booked?: number | null
          closed_at?: string | null
          created_at?: string
          id?: string
          manager_id?: string | null
          shift_date?: string
          updated_at?: string
          walkins?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "shifts_manager_id_fkey"
            columns: ["manager_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
      staff: {
        Row: {
          active: boolean
          created_at: string
          failed_attempts: number
          id: string
          locked_until: string | null
          name: string
          pin_hash: string
          role: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          failed_attempts?: number
          id?: string
          locked_until?: string | null
          name: string
          pin_hash: string
          role: string
        }
        Update: {
          active?: boolean
          created_at?: string
          failed_attempts?: number
          id?: string
          locked_until?: string | null
          name?: string
          pin_hash?: string
          role?: string
        }
        Relationships: []
      }
      tasks: {
        Row: {
          category: string
          closed_at: string | null
          closed_by: string | null
          created_at: string
          created_by: string | null
          id: string
          note: string | null
          source_entry_id: string | null
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category: string
          closed_at?: string | null
          closed_by?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          note?: string | null
          source_entry_id?: string | null
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          category?: string
          closed_at?: string | null
          closed_by?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          note?: string | null
          source_entry_id?: string | null
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tasks_closed_by_fkey"
            columns: ["closed_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_source_entry_id_fkey"
            columns: ["source_entry_id"]
            isOneToOne: false
            referencedRelation: "entries"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      kok_change_stamp: { Args: Record<PropertyKey, never>; Returns: string }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
