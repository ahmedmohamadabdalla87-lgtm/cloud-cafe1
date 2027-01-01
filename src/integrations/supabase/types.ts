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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      activity_log: {
        Row: {
          action: string
          actor_email: string | null
          actor_id: string | null
          branch_id: string | null
          created_at: string
          details: NonNullable<Json>
          entity: string
          entity_id: string | null
          id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_email?: string | null
          actor_id?: string | null
          branch_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          entity: string
          entity_id?: string | null
          id?: string
        }
        Update: {
          action?: string
          actor_email?: string | null
          actor_id?: string | null
          branch_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          entity?: string
          entity_id?: string | null
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "activity_log_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
        ]
      }
      bank_accounts: {
        Row: {
          account_name: string
          account_number: string
          bank_name: string
          branch_id: string
          created_at: string
          id: string
          instructions: string
          is_active: boolean
          mobile_money: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          account_name?: string
          account_number?: string
          bank_name: string
          branch_id: string
          created_at?: string
          id?: string
          instructions?: string
          is_active?: boolean
          mobile_money?: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          account_name?: string
          account_number?: string
          bank_name?: string
          branch_id?: string
          created_at?: string
          id?: string
          instructions?: string
          is_active?: boolean
          mobile_money?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "bank_accounts_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
        ]
      }
      branch_invite_codes: {
        Row: {
          branch_id: string
          code: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          branch_id: string
          code: string
          updated_at?: string
        }
        Update: {
          branch_id?: string
          code?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "branch_invite_codes_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: true
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
        ]
      }
      branch_settings: {
        Row: {
          about_text: string
          branch_id: string
          currency: string
          description: string
          facebook: string
          hero_description: string
          hero_title: string
          instagram: string
          logo_url: string | null
          maps_url: string
          plus_code: string
          rating: number | null
          reviews_count: number | null
          tiktok: string
          updated_at: string
          whatsapp: string
        }
        ComputedFields: never
        Insert: {
          about_text?: string
          branch_id: string
          currency?: string
          description?: string
          facebook?: string
          hero_description?: string
          hero_title?: string
          instagram?: string
          logo_url?: string | null
          maps_url?: string
          plus_code?: string
          rating?: number | null
          reviews_count?: number | null
          tiktok?: string
          updated_at?: string
          whatsapp?: string
        }
        Update: {
          about_text?: string
          branch_id?: string
          currency?: string
          description?: string
          facebook?: string
          hero_description?: string
          hero_title?: string
          instagram?: string
          logo_url?: string | null
          maps_url?: string
          plus_code?: string
          rating?: number | null
          reviews_count?: number | null
          tiktok?: string
          updated_at?: string
          whatsapp?: string
        }
        Relationships: [
          {
            foreignKeyName: "branch_settings_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: true
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
        ]
      }
      branches: {
        Row: {
          address: string
          code: string
          created_at: string
          hero_image_url: string | null
          id: string
          is_active: boolean
          is_main: boolean
          manager_user_id: string | null
          name: string
          opening_hours: string
          orders_enabled: boolean
          phone: string
          theme_accent: string | null
          theme_bg: string | null
          theme_deep: string | null
          theme_primary: string | null
          updated_at: string
          whatsapp: string
        }
        ComputedFields: never
        Insert: {
          address?: string
          code: string
          created_at?: string
          hero_image_url?: string | null
          id?: string
          is_active?: boolean
          is_main?: boolean
          manager_user_id?: string | null
          name: string
          opening_hours?: string
          orders_enabled?: boolean
          phone?: string
          theme_accent?: string | null
          theme_bg?: string | null
          theme_deep?: string | null
          theme_primary?: string | null
          updated_at?: string
          whatsapp?: string
        }
        Update: {
          address?: string
          code?: string
          created_at?: string
          hero_image_url?: string | null
          id?: string
          is_active?: boolean
          is_main?: boolean
          manager_user_id?: string | null
          name?: string
          opening_hours?: string
          orders_enabled?: boolean
          phone?: string
          theme_accent?: string | null
          theme_bg?: string | null
          theme_deep?: string | null
          theme_primary?: string | null
          updated_at?: string
          whatsapp?: string
        }
        Relationships: []
      }
      cafe_settings: {
        Row: {
          about_text: string
          address: string
          currency: string
          description: string
          facebook: string
          hero_description: string
          hero_title: string
          id: number
          instagram: string
          logo_url: string | null
          maps_url: string
          name: string
          name_ar: string
          opening_hours: string
          orders_enabled: boolean
          phone: string
          plus_code: string
          rating: number
          reviews_count: number
          tiktok: string
          updated_at: string
          whatsapp: string
        }
        ComputedFields: never
        Insert: {
          about_text?: string
          address?: string
          currency?: string
          description?: string
          facebook?: string
          hero_description?: string
          hero_title?: string
          id?: number
          instagram?: string
          logo_url?: string | null
          maps_url?: string
          name?: string
          name_ar?: string
          opening_hours?: string
          orders_enabled?: boolean
          phone?: string
          plus_code?: string
          rating?: number
          reviews_count?: number
          tiktok?: string
          updated_at?: string
          whatsapp?: string
        }
        Update: {
          about_text?: string
          address?: string
          currency?: string
          description?: string
          facebook?: string
          hero_description?: string
          hero_title?: string
          id?: number
          instagram?: string
          logo_url?: string | null
          maps_url?: string
          name?: string
          name_ar?: string
          opening_hours?: string
          orders_enabled?: boolean
          phone?: string
          plus_code?: string
          rating?: number
          reviews_count?: number
          tiktok?: string
          updated_at?: string
          whatsapp?: string
        }
        Relationships: []
      }
      cafe_tables: {
        Row: {
          branch_id: string
          created_at: string
          id: string
          is_active: boolean
          label: string | null
          number: string
        }
        ComputedFields: never
        Insert: {
          branch_id: string
          created_at?: string
          id?: string
          is_active?: boolean
          label?: string | null
          number: string
        }
        Update: {
          branch_id?: string
          created_at?: string
          id?: string
          is_active?: boolean
          label?: string | null
          number?: string
        }
        Relationships: [
          {
            foreignKeyName: "cafe_tables_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
        ]
      }
      categories: {
        Row: {
          branch_id: string
          created_at: string
          id: string
          image_url: string | null
          is_active: boolean
          name: string
          name_en: string | null
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          branch_id: string
          created_at?: string
          id?: string
          image_url?: string | null
          is_active?: boolean
          name: string
          name_en?: string | null
          sort_order?: number
          updated_at?: string
        }
        Update: {
          branch_id?: string
          created_at?: string
          id?: string
          image_url?: string | null
          is_active?: boolean
          name?: string
          name_en?: string | null
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "categories_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
        ]
      }
      gallery: {
        Row: {
          branch_id: string
          caption: string
          created_at: string
          id: string
          image_url: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          branch_id: string
          caption?: string
          created_at?: string
          id?: string
          image_url: string
          sort_order?: number
        }
        Update: {
          branch_id?: string
          caption?: string
          created_at?: string
          id?: string
          image_url?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "gallery_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
        ]
      }
      order_items: {
        Row: {
          created_at: string
          id: string
          option_id: string | null
          option_name: string | null
          order_id: string
          product_id: string | null
          product_name: string
          quantity: number
          serving_type: Database["public"]["Enums"]["order_type"] | null
          unit_price: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          option_id?: string | null
          option_name?: string | null
          order_id: string
          product_id?: string | null
          product_name: string
          quantity: number
          serving_type?: Database["public"]["Enums"]["order_type"] | null
          unit_price: number
        }
        Update: {
          created_at?: string
          id?: string
          option_id?: string | null
          option_name?: string | null
          order_id?: string
          product_id?: string | null
          product_name?: string
          quantity?: number
          serving_type?: Database["public"]["Enums"]["order_type"] | null
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "order_items_option_id_fkey"
            columns: ["option_id"]
            isOneToOne: false
            referencedRelation: "product_options"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          access_token: string
          address: string | null
          branch_id: string | null
          created_at: string
          customer_name: string
          delivery_notes: string | null
          discount: number
          id: string
          notes: string | null
          order_number: string
          order_type: Database["public"]["Enums"]["order_type"]
          payment_status: Database["public"]["Enums"]["payment_status"]
          phone: string
          promo_code: string | null
          rejection_reason: string | null
          status: Database["public"]["Enums"]["order_status"]
          subtotal: number | null
          table_number: string | null
          total: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          access_token?: string
          address?: string | null
          branch_id?: string | null
          created_at?: string
          customer_name: string
          delivery_notes?: string | null
          discount?: number
          id?: string
          notes?: string | null
          order_number?: string
          order_type: Database["public"]["Enums"]["order_type"]
          payment_status?: Database["public"]["Enums"]["payment_status"]
          phone: string
          promo_code?: string | null
          rejection_reason?: string | null
          status?: Database["public"]["Enums"]["order_status"]
          subtotal?: number | null
          table_number?: string | null
          total?: number
          updated_at?: string
        }
        Update: {
          access_token?: string
          address?: string | null
          branch_id?: string | null
          created_at?: string
          customer_name?: string
          delivery_notes?: string | null
          discount?: number
          id?: string
          notes?: string | null
          order_number?: string
          order_type?: Database["public"]["Enums"]["order_type"]
          payment_status?: Database["public"]["Enums"]["payment_status"]
          phone?: string
          promo_code?: string | null
          rejection_reason?: string | null
          status?: Database["public"]["Enums"]["order_status"]
          subtotal?: number | null
          table_number?: string | null
          total?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "orders_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_receipts: {
        Row: {
          amount: number
          bank_account_id: string | null
          created_at: string
          file_path: string
          file_sha256: string | null
          file_type: string
          id: string
          order_id: string
          payer_name: string
          payment_method: string
          phone: string
          rejection_reason: string | null
          reviewed_at: string | null
          status: Database["public"]["Enums"]["payment_status"]
          transaction_reference: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          bank_account_id?: string | null
          created_at?: string
          file_path: string
          file_sha256?: string | null
          file_type: string
          id?: string
          order_id: string
          payer_name: string
          payment_method: string
          phone: string
          rejection_reason?: string | null
          reviewed_at?: string | null
          status?: Database["public"]["Enums"]["payment_status"]
          transaction_reference?: string | null
        }
        Update: {
          amount?: number
          bank_account_id?: string | null
          created_at?: string
          file_path?: string
          file_sha256?: string | null
          file_type?: string
          id?: string
          order_id?: string
          payer_name?: string
          payment_method?: string
          phone?: string
          rejection_reason?: string | null
          reviewed_at?: string | null
          status?: Database["public"]["Enums"]["payment_status"]
          transaction_reference?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payment_receipts_bank_account_id_fkey"
            columns: ["bank_account_id"]
            isOneToOne: false
            referencedRelation: "bank_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_receipts_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      product_options: {
        Row: {
          branch_id: string
          created_at: string
          id: string
          is_active: boolean
          name: string
          price: number
          product_id: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          branch_id: string
          created_at?: string
          id?: string
          is_active?: boolean
          name: string
          price: number
          product_id: string
          sort_order?: number
        }
        Update: {
          branch_id?: string
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string
          price?: number
          product_id?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "product_options_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_options_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          branch_id: string
          category_id: string | null
          created_at: string
          description: string
          id: string
          image_url: string | null
          is_active: boolean
          is_available: boolean
          is_popular: boolean
          name: string
          price: number
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          branch_id: string
          category_id?: string | null
          created_at?: string
          description?: string
          id?: string
          image_url?: string | null
          is_active?: boolean
          is_available?: boolean
          is_popular?: boolean
          name: string
          price: number
          sort_order?: number
          updated_at?: string
        }
        Update: {
          branch_id?: string
          category_id?: string | null
          created_at?: string
          description?: string
          id?: string
          image_url?: string | null
          is_active?: boolean
          is_available?: boolean
          is_popular?: boolean
          name?: string
          price?: number
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "products_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "products_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      promo_codes: {
        Row: {
          branch_id: string
          code: string
          created_at: string
          expires_at: string | null
          id: string
          is_active: boolean
          kind: string
          max_uses: number | null
          uses: number
          value: number
        }
        ComputedFields: never
        Insert: {
          branch_id: string
          code: string
          created_at?: string
          expires_at?: string | null
          id?: string
          is_active?: boolean
          kind?: string
          max_uses?: number | null
          uses?: number
          value: number
        }
        Update: {
          branch_id?: string
          code?: string
          created_at?: string
          expires_at?: string | null
          id?: string
          is_active?: boolean
          kind?: string
          max_uses?: number | null
          uses?: number
          value?: number
        }
        Relationships: [
          {
            foreignKeyName: "promo_codes_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
        ]
      }
      reviews: {
        Row: {
          author: string
          body: string
          branch_id: string
          created_at: string
          id: string
          is_visible: boolean
          rating: number
        }
        ComputedFields: never
        Insert: {
          author: string
          body?: string
          branch_id: string
          created_at?: string
          id?: string
          is_visible?: boolean
          rating?: number
        }
        Update: {
          author?: string
          body?: string
          branch_id?: string
          created_at?: string
          id?: string
          is_visible?: boolean
          rating?: number
        }
        Relationships: [
          {
            foreignKeyName: "reviews_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
        ]
      }
      staff: {
        Row: {
          branch_id: string | null
          created_at: string
          display_name: string
          email: string
          is_active: boolean
          job_title: string | null
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          branch_id?: string | null
          created_at?: string
          display_name?: string
          email: string
          is_active?: boolean
          job_title?: string | null
          role?: string
          user_id: string
        }
        Update: {
          branch_id?: string | null
          created_at?: string
          display_name?: string
          email?: string
          is_active?: boolean
          job_title?: string | null
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_invitation_settings: {
        Row: {
          code: string | null
          id: number
        }
        ComputedFields: never
        Insert: {
          code?: string | null
          id?: number
        }
        Update: {
          code?: string | null
          id?: number
        }
        Relationships: []
      }
      staff_permissions: {
        Row: {
          permission: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          permission: string
          user_id: string
        }
        Update: {
          permission?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_permissions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["user_id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_branch_report: {
        Args: { _branch_id: string; _since: string }
        Returns: Json
      }
      admin_exists: { Args: Record<PropertyKey, never>; Returns: boolean }
      assign_branch_manager_atomic: {
        Args: {
          _actor_email?: string
          _actor_id?: string
          _branch_id: string
          _manager_user_id: string
        }
        Returns: Json
      }
      can_access_branch: {
        Args: { _branch_id: string; _uid: string }
        Returns: boolean
      }
      claim_first_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      copy_menu_from_main_branch: {
        Args: { _target_branch_id: string }
        Returns: Json
      }
      current_user_branch_id: { Args: { _uid: string }; Returns: string }
      delete_branch_atomic: {
        Args: { _actor_email?: string; _actor_id?: string; _branch_id: string }
        Returns: Json
      }
      has_permission: {
        Args: { _perm: string; _uid: string }
        Returns: boolean
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_branch_manager: {
        Args: { _branch_id: string; _uid: string }
        Returns: boolean
      }
      is_owner: { Args: { _uid: string }; Returns: boolean }
      is_staff: { Args: { _uid: string }; Returns: boolean }
      review_receipt_atomic: {
        Args: { _confirmed: boolean; _reason?: string; _receipt_id: string }
        Returns: undefined
      }
    }
    Enums: {
      app_role: "admin" | "user"
      order_status:
        | "new"
        | "awaiting_payment"
        | "awaiting_verification"
        | "payment_confirmed"
        | "preparing"
        | "ready"
        | "completed"
        | "cancelled"
      order_type: "dine_in" | "takeaway" | "delivery"
      payment_status: "unpaid" | "pending_review" | "confirmed" | "rejected"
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
    Enums: {
      app_role: ["admin", "user"],
      order_status: [
        "new",
        "awaiting_payment",
        "awaiting_verification",
        "payment_confirmed",
        "preparing",
        "ready",
        "completed",
        "cancelled",
      ],
      order_type: ["dine_in", "takeaway", "delivery"],
      payment_status: ["unpaid", "pending_review", "confirmed", "rejected"],
    },
  },
} as const
