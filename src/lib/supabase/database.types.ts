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
        Relationships: []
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
        Relationships: []
      }
      dining_tables: {
        Row: {
          code: string
          sort: number
          zone: string
        }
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
          mood: string | null
          needs_action: boolean
          note: string | null
          photo_path: string | null
          shift_id: string
          table_code: string | null
          kind: string
          pinned: boolean
          tag_ids: string[]
          updated_at: string
        }
        Insert: {
          author_id: string
          category?: string | null
          created_at?: string
          deleted_at?: string | null
          deleted_by?: string | null
          dish?: string | null
          edited_at?: string | null
          id?: string
          mood?: string | null
          needs_action?: boolean
          note?: string | null
          photo_path?: string | null
          shift_id: string
          table_code?: string | null
          kind?: string
          pinned?: boolean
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
          mood?: string | null
          needs_action?: boolean
          note?: string | null
          photo_path?: string | null
          shift_id?: string
          table_code?: string | null
          kind?: string
          pinned?: boolean
          tag_ids?: string[]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "entries_shift_id_fkey"
            columns: ["shift_id"]
            isOneToOne: false
            referencedRelation: "shifts"
            referencedColumns: ["id"]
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
          updated_at: string
          booked: number | null
          closed_at: string | null
          created_at: string
          id: string
          manager_id: string | null
          shift_date: string
          walkins: number | null
        }
        Insert: {
          updated_at?: string
          booked?: number | null
          closed_at?: string | null
          created_at?: string
          id?: string
          manager_id?: string | null
          shift_date: string
          walkins?: number | null
        }
        Update: {
          updated_at?: string
          booked?: number | null
          closed_at?: string | null
          created_at?: string
          id?: string
          manager_id?: string | null
          shift_date?: string
          walkins?: number | null
        }
        Relationships: []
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
          updated_at: string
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
        }
        Insert: {
          updated_at?: string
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
        }
        Update: {
          updated_at?: string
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
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      kok_change_stamp: { Args: never; Returns: string }
      kok_touch_updated_at: { Args: never; Returns: unknown }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DefaultSchema = Database["public"]

export type Tables<Name extends keyof DefaultSchema["Tables"]> =
  DefaultSchema["Tables"][Name]["Row"]

export type TablesInsert<Name extends keyof DefaultSchema["Tables"]> =
  DefaultSchema["Tables"][Name]["Insert"]

export type TablesUpdate<Name extends keyof DefaultSchema["Tables"]> =
  DefaultSchema["Tables"][Name]["Update"]
