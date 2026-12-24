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
    PostgrestVersion: "14.4"
  }
  public: {
    Tables: {
      anchor_records: {
        Row: {
          anchor_hash: string
          bitcoin_txid: string | null
          block_hash: string | null
          block_height: number | null
          chain: string
          confirmed_at: string | null
          created_at: string
          entries_count: number
          explorer_url: string | null
          id: string
          merkle_roots: NonNullable<Json>
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          anchor_hash: string
          bitcoin_txid?: string | null
          block_hash?: string | null
          block_height?: number | null
          chain?: string
          confirmed_at?: string | null
          created_at?: string
          entries_count?: number
          explorer_url?: string | null
          id?: string
          merkle_roots?: NonNullable<Json>
          status?: string
          updated_at?: string
        }
        Update: {
          anchor_hash?: string
          bitcoin_txid?: string | null
          block_hash?: string | null
          block_height?: number | null
          chain?: string
          confirmed_at?: string | null
          created_at?: string
          entries_count?: number
          explorer_url?: string | null
          id?: string
          merkle_roots?: NonNullable<Json>
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      apex_api_keys: {
        Row: {
          created_at: string
          daily_limit: number
          daily_used: number
          id: string
          key_hash: string
          last_reset: string
          last_used_at: string | null
          name: string
          prefix: string
          revoked: boolean
          scopes: string[]
          tier: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          daily_limit?: number
          daily_used?: number
          id?: string
          key_hash: string
          last_reset?: string
          last_used_at?: string | null
          name?: string
          prefix: string
          revoked?: boolean
          scopes?: string[]
          tier?: string
          user_id: string
        }
        Update: {
          created_at?: string
          daily_limit?: number
          daily_used?: number
          id?: string
          key_hash?: string
          last_reset?: string
          last_used_at?: string | null
          name?: string
          prefix?: string
          revoked?: boolean
          scopes?: string[]
          tier?: string
          user_id?: string
        }
        Relationships: []
      }
      assessment_leads: {
        Row: {
          company_name: string | null
          created_at: string
          email: string
          id: string
          industry: string | null
          score: number | null
          share_id: string | null
          status: string | null
        }
        ComputedFields: never
        Insert: {
          company_name?: string | null
          created_at?: string
          email: string
          id?: string
          industry?: string | null
          score?: number | null
          share_id?: string | null
          status?: string | null
        }
        Update: {
          company_name?: string | null
          created_at?: string
          email?: string
          id?: string
          industry?: string | null
          score?: number | null
          share_id?: string | null
          status?: string | null
        }
        Relationships: []
      }
      chat_conversations: {
        Row: {
          created_at: string
          id: string
          lead_company: string | null
          lead_email: string | null
          lead_name: string | null
          message_count: number
          updated_at: string
          user_id: string | null
          visitor_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          lead_company?: string | null
          lead_email?: string | null
          lead_name?: string | null
          message_count?: number
          updated_at?: string
          user_id?: string | null
          visitor_id: string
        }
        Update: {
          created_at?: string
          id?: string
          lead_company?: string | null
          lead_email?: string | null
          lead_name?: string | null
          message_count?: number
          updated_at?: string
          user_id?: string | null
          visitor_id?: string
        }
        Relationships: []
      }
      chat_feedback: {
        Row: {
          conversation_id: string | null
          created_at: string
          id: string
          message_content: string | null
          message_id: string | null
          rating: string
        }
        ComputedFields: never
        Insert: {
          conversation_id?: string | null
          created_at?: string
          id?: string
          message_content?: string | null
          message_id?: string | null
          rating: string
        }
        Update: {
          conversation_id?: string | null
          created_at?: string
          id?: string
          message_content?: string | null
          message_id?: string | null
          rating?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_feedback_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "chat_conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_knowledge_gaps: {
        Row: {
          conversation_id: string | null
          created_at: string
          id: string
          question: string
        }
        ComputedFields: never
        Insert: {
          conversation_id?: string | null
          created_at?: string
          id?: string
          question: string
        }
        Update: {
          conversation_id?: string | null
          created_at?: string
          id?: string
          question?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_knowledge_gaps_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "chat_conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_messages: {
        Row: {
          content: string
          conversation_id: string
          created_at: string
          id: string
          role: string
        }
        ComputedFields: never
        Insert: {
          content: string
          conversation_id: string
          created_at?: string
          id?: string
          role?: string
        }
        Update: {
          content?: string
          conversation_id?: string
          created_at?: string
          id?: string
          role?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "chat_conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      compliance_results: {
        Row: {
          company_name: string
          created_at: string
          id: string
          next_audit_date: string | null
          overall_score: number
          referral_code: string | null
          referral_count: number
          status: string
          trio_mode: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          company_name?: string
          created_at?: string
          id?: string
          next_audit_date?: string | null
          overall_score?: number
          referral_code?: string | null
          referral_count?: number
          status?: string
          trio_mode?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          company_name?: string
          created_at?: string
          id?: string
          next_audit_date?: string | null
          overall_score?: number
          referral_code?: string | null
          referral_count?: number
          status?: string
          trio_mode?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      contact_submissions: {
        Row: {
          company: string
          created_at: string
          email: string
          id: string
          message: string | null
          name: string
          role: string | null
        }
        ComputedFields: never
        Insert: {
          company: string
          created_at?: string
          email: string
          id?: string
          message?: string | null
          name: string
          role?: string | null
        }
        Update: {
          company?: string
          created_at?: string
          email?: string
          id?: string
          message?: string | null
          name?: string
          role?: string | null
        }
        Relationships: []
      }
      crypto_invoices: {
        Row: {
          address: string
          amount_asset: number
          amount_atomic: string
          asset: string
          confirmations: number
          created_at: string
          derivation_index: number | null
          expires_at: string
          fiat_amount_cents: number
          id: string
          invoice_ref: string
          item_key: string
          paid_at: string | null
          provisioned: boolean
          rate_source: string
          rate_usd: number
          seen_at: string | null
          status: string
          txid: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          address: string
          amount_asset: number
          amount_atomic: string
          asset: string
          confirmations?: number
          created_at?: string
          derivation_index?: number | null
          expires_at: string
          fiat_amount_cents: number
          id?: string
          invoice_ref: string
          item_key: string
          paid_at?: string | null
          provisioned?: boolean
          rate_source: string
          rate_usd: number
          seen_at?: string | null
          status?: string
          txid?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          address?: string
          amount_asset?: number
          amount_atomic?: string
          asset?: string
          confirmations?: number
          created_at?: string
          derivation_index?: number | null
          expires_at?: string
          fiat_amount_cents?: number
          id?: string
          invoice_ref?: string
          item_key?: string
          paid_at?: string | null
          provisioned?: boolean
          rate_source?: string
          rate_usd?: number
          seen_at?: string | null
          status?: string
          txid?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      crypto_rate_cache: {
        Row: {
          asset: string
          fetched_at: string
          source: string
          usd: number
        }
        ComputedFields: never
        Insert: {
          asset: string
          fetched_at?: string
          source: string
          usd: number
        }
        Update: {
          asset?: string
          fetched_at?: string
          source?: string
          usd?: number
        }
        Relationships: []
      }
      drip_queue: {
        Row: {
          conversation_id: string | null
          created_at: string
          drip_index: number
          id: string
          lead_company: string | null
          lead_email: string
          lead_name: string | null
          send_at: string
          sent_at: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          conversation_id?: string | null
          created_at?: string
          drip_index?: number
          id?: string
          lead_company?: string | null
          lead_email: string
          lead_name?: string | null
          send_at: string
          sent_at?: string | null
          status?: string
        }
        Update: {
          conversation_id?: string | null
          created_at?: string
          drip_index?: number
          id?: string
          lead_company?: string | null
          lead_email?: string
          lead_name?: string | null
          send_at?: string
          sent_at?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "drip_queue_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "chat_conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      email_sends: {
        Row: {
          attempt: number
          created_at: string
          drip_id: string | null
          error: string | null
          flow: string
          id: string
          inbound_id: string | null
          recipient: string
          resend_message_id: string | null
          status: string
          subject: string
        }
        ComputedFields: never
        Insert: {
          attempt?: number
          created_at?: string
          drip_id?: string | null
          error?: string | null
          flow: string
          id?: string
          inbound_id?: string | null
          recipient: string
          resend_message_id?: string | null
          status: string
          subject: string
        }
        Update: {
          attempt?: number
          created_at?: string
          drip_id?: string | null
          error?: string | null
          flow?: string
          id?: string
          inbound_id?: string | null
          recipient?: string
          resend_message_id?: string | null
          status?: string
          subject?: string
        }
        Relationships: [
          {
            foreignKeyName: "email_sends_drip_id_fkey"
            columns: ["drip_id"]
            isOneToOne: false
            referencedRelation: "drip_queue"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "email_sends_inbound_id_fkey"
            columns: ["inbound_id"]
            isOneToOne: false
            referencedRelation: "inbound_emails"
            referencedColumns: ["id"]
          },
        ]
      }
      feedback_submissions: {
        Row: {
          category: string
          created_at: string
          email: string | null
          id: string
          message: string
          page_url: string | null
        }
        ComputedFields: never
        Insert: {
          category?: string
          created_at?: string
          email?: string | null
          id?: string
          message: string
          page_url?: string | null
        }
        Update: {
          category?: string
          created_at?: string
          email?: string | null
          id?: string
          message?: string
          page_url?: string | null
        }
        Relationships: []
      }
      foundation_witness_attestations: {
        Row: {
          action_type: string
          authenticator_data: string | null
          client_data_json: string | null
          created_at: string
          credential_id: string
          id: string
          notes: string | null
          public_key: string | null
          signature: string
          target_ref: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          action_type: string
          authenticator_data?: string | null
          client_data_json?: string | null
          created_at?: string
          credential_id: string
          id?: string
          notes?: string | null
          public_key?: string | null
          signature: string
          target_ref: string
          user_id?: string | null
        }
        Update: {
          action_type?: string
          authenticator_data?: string | null
          client_data_json?: string | null
          created_at?: string
          credential_id?: string
          id?: string
          notes?: string | null
          public_key?: string | null
          signature?: string
          target_ref?: string
          user_id?: string | null
        }
        Relationships: []
      }
      founding_applications: {
        Row: {
          ack_hash: string
          applicant_id: string
          created_at: string
          display_name: string
          email: string
          email_verified: boolean
          id: string
          reserved_at: string | null
          seat_number: number | null
          status: Database["public"]["Enums"]["founding_status"]
          updated_at: string
          witness_line: string
        }
        ComputedFields: never
        Insert: {
          ack_hash: string
          applicant_id: string
          created_at?: string
          display_name: string
          email: string
          email_verified?: boolean
          id?: string
          reserved_at?: string | null
          seat_number?: number | null
          status?: Database["public"]["Enums"]["founding_status"]
          updated_at?: string
          witness_line: string
        }
        Update: {
          ack_hash?: string
          applicant_id?: string
          created_at?: string
          display_name?: string
          email?: string
          email_verified?: boolean
          id?: string
          reserved_at?: string | null
          seat_number?: number | null
          status?: Database["public"]["Enums"]["founding_status"]
          updated_at?: string
          witness_line?: string
        }
        Relationships: []
      }
      founding_members: {
        Row: {
          ack_hash: string
          display_name: string
          leaf_hash: string
          receipt_id: string
          sealed_at: string
          seat_number: number
        }
        ComputedFields: never
        Insert: {
          ack_hash: string
          display_name: string
          leaf_hash: string
          receipt_id: string
          sealed_at?: string
          seat_number: number
        }
        Update: {
          ack_hash?: string
          display_name?: string
          leaf_hash?: string
          receipt_id?: string
          sealed_at?: string
          seat_number?: number
        }
        Relationships: []
      }
      gallows_ledger: {
        Row: {
          action: string
          challenge_hash: string | null
          challenged_at: string | null
          commit_hash: string
          commit_id: string
          control_token_hash: string | null
          created_at: string
          ed25519_signature: string | null
          id: string
          merkle_leaf_hash: string
          merkle_proof: Json | null
          merkle_root: string | null
          mldsa65_signature: string | null
          phase: string
          pq_algorithm: string | null
          pq_public_key: string | null
          pq_signature: Json | null
          predicate_id: string
          proof_hash: string | null
          proven_at: string | null
          ratification_hash: string | null
          ratified_at: string | null
          sequence_number: number | null
          status: string | null
          tribunal_votes_approve: number | null
          tribunal_votes_reject: number | null
          user_id: string | null
          verification_time_ms: number | null
          violation_found: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          challenge_hash?: string | null
          challenged_at?: string | null
          commit_hash: string
          commit_id: string
          control_token_hash?: string | null
          created_at?: string
          ed25519_signature?: string | null
          id?: string
          merkle_leaf_hash: string
          merkle_proof?: Json | null
          merkle_root?: string | null
          mldsa65_signature?: string | null
          phase?: string
          pq_algorithm?: string | null
          pq_public_key?: string | null
          pq_signature?: Json | null
          predicate_id: string
          proof_hash?: string | null
          proven_at?: string | null
          ratification_hash?: string | null
          ratified_at?: string | null
          sequence_number?: number | null
          status?: string | null
          tribunal_votes_approve?: number | null
          tribunal_votes_reject?: number | null
          user_id?: string | null
          verification_time_ms?: number | null
          violation_found?: string | null
        }
        Update: {
          action?: string
          challenge_hash?: string | null
          challenged_at?: string | null
          commit_hash?: string
          commit_id?: string
          control_token_hash?: string | null
          created_at?: string
          ed25519_signature?: string | null
          id?: string
          merkle_leaf_hash?: string
          merkle_proof?: Json | null
          merkle_root?: string | null
          mldsa65_signature?: string | null
          phase?: string
          pq_algorithm?: string | null
          pq_public_key?: string | null
          pq_signature?: Json | null
          predicate_id?: string
          proof_hash?: string | null
          proven_at?: string | null
          ratification_hash?: string | null
          ratified_at?: string | null
          sequence_number?: number | null
          status?: string | null
          tribunal_votes_approve?: number | null
          tribunal_votes_reject?: number | null
          user_id?: string | null
          verification_time_ms?: number | null
          violation_found?: string | null
        }
        Relationships: []
      }
      gate_replay: {
        Row: {
          created_at: string
          replay_key: string
          scope: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          replay_key: string
          scope: string
        }
        Update: {
          created_at?: string
          replay_key?: string
          scope?: string
        }
        Relationships: []
      }
      harvest_log: {
        Row: {
          completed_at: string | null
          entries_inserted: number
          entries_qualified: number
          errors: string[] | null
          id: string
          queries_run: number
          results_found: number
          started_at: string
          status: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          entries_inserted?: number
          entries_qualified?: number
          errors?: string[] | null
          id?: string
          queries_run?: number
          results_found?: number
          started_at?: string
          status?: string
        }
        Update: {
          completed_at?: string | null
          entries_inserted?: number
          entries_qualified?: number
          errors?: string[] | null
          id?: string
          queries_run?: number
          results_found?: number
          started_at?: string
          status?: string
        }
        Relationships: []
      }
      inbound_emails: {
        Row: {
          body: string
          class: string | null
          created_at: string
          forwarded_to_operator: boolean
          from_address: string
          id: string
          message_id: string | null
          received_at: string
          reply_message_id: string | null
          resend_email_id: string
          status: string
          subject: string
          to_address: string
        }
        ComputedFields: never
        Insert: {
          body?: string
          class?: string | null
          created_at?: string
          forwarded_to_operator?: boolean
          from_address: string
          id?: string
          message_id?: string | null
          received_at?: string
          reply_message_id?: string | null
          resend_email_id: string
          status?: string
          subject?: string
          to_address: string
        }
        Update: {
          body?: string
          class?: string | null
          created_at?: string
          forwarded_to_operator?: boolean
          from_address?: string
          id?: string
          message_id?: string | null
          received_at?: string
          reply_message_id?: string | null
          resend_email_id?: string
          status?: string
          subject?: string
          to_address?: string
        }
        Relationships: []
      }
      industry_silos: {
        Row: {
          color: string | null
          created_at: string
          description: string | null
          display_name: string
          icon: string | null
          id: string
          name: string
          status: string
        }
        ComputedFields: never
        Insert: {
          color?: string | null
          created_at?: string
          description?: string | null
          display_name: string
          icon?: string | null
          id?: string
          name: string
          status?: string
        }
        Update: {
          color?: string | null
          created_at?: string
          description?: string | null
          display_name?: string
          icon?: string | null
          id?: string
          name?: string
          status?: string
        }
        Relationships: []
      }
      internal_job_tokens: {
        Row: {
          created_at: string
          name: string
          token: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          name: string
          token: string
        }
        Update: {
          created_at?: string
          name?: string
          token?: string
        }
        Relationships: []
      }
      kill_switch_log: {
        Row: {
          created_at: string
          id: string
          reason: string
          resolved_at: string | null
          severity: string
          silo_id: string
          triggered_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          reason: string
          resolved_at?: string | null
          severity?: string
          silo_id: string
          triggered_by?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          reason?: string
          resolved_at?: string | null
          severity?: string
          silo_id?: string
          triggered_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "kill_switch_log_silo_id_fkey"
            columns: ["silo_id"]
            isOneToOne: false
            referencedRelation: "industry_silos"
            referencedColumns: ["id"]
          },
        ]
      }
      lattice_config: {
        Row: {
          created_at: string
          id: string
          key: string
          value: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          key: string
          value: string
        }
        Update: {
          created_at?: string
          id?: string
          key?: string
          value?: string
        }
        Relationships: []
      }
      marketing_leads: {
        Row: {
          company: string | null
          country: string | null
          created_at: string
          email: string
          id: string
          intent: string
          landing_page: string | null
          name: string | null
          referrer: string | null
          score: number
          source_page: string | null
          status: string
          utm_campaign: string | null
          utm_content: string | null
          utm_medium: string | null
          utm_source: string | null
          utm_term: string | null
          visitor_id: string | null
        }
        ComputedFields: never
        Insert: {
          company?: string | null
          country?: string | null
          created_at?: string
          email: string
          id?: string
          intent?: string
          landing_page?: string | null
          name?: string | null
          referrer?: string | null
          score?: number
          source_page?: string | null
          status?: string
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          utm_term?: string | null
          visitor_id?: string | null
        }
        Update: {
          company?: string | null
          country?: string | null
          created_at?: string
          email?: string
          id?: string
          intent?: string
          landing_page?: string | null
          name?: string | null
          referrer?: string | null
          score?: number
          source_page?: string | null
          status?: string
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          utm_term?: string | null
          visitor_id?: string | null
        }
        Relationships: []
      }
      monitoring_schedules: {
        Row: {
          created_at: string
          enabled: boolean
          frequency: string
          id: string
          last_run: string | null
          next_run: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          enabled?: boolean
          frequency?: string
          id?: string
          last_run?: string | null
          next_run?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          enabled?: boolean
          frequency?: string
          id?: string
          last_run?: string | null
          next_run?: string | null
          user_id?: string
        }
        Relationships: []
      }
      notary_action_receipts: {
        Row: {
          action_type: string
          agent_id: string
          anchor_commit_id: string | null
          canonical_payload: string
          commit_hash: string
          created_at: string
          ed25519_signature: string | null
          expires_at: string | null
          id: string
          issued_at: string
          merkle_leaf_hash: string
          merkle_root: string | null
          policy_ref: string
          pq_algorithm: string | null
          pq_public_key: string | null
          pq_signature: Json | null
          predicate_id: string
          receipt_id: string
          revoked_at: string | null
          schema_id: string
          status: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          action_type: string
          agent_id: string
          anchor_commit_id?: string | null
          canonical_payload: string
          commit_hash: string
          created_at?: string
          ed25519_signature?: string | null
          expires_at?: string | null
          id?: string
          issued_at?: string
          merkle_leaf_hash: string
          merkle_root?: string | null
          policy_ref?: string
          pq_algorithm?: string | null
          pq_public_key?: string | null
          pq_signature?: Json | null
          predicate_id?: string
          receipt_id: string
          revoked_at?: string | null
          schema_id?: string
          status?: string
          user_id?: string | null
        }
        Update: {
          action_type?: string
          agent_id?: string
          anchor_commit_id?: string | null
          canonical_payload?: string
          commit_hash?: string
          created_at?: string
          ed25519_signature?: string | null
          expires_at?: string | null
          id?: string
          issued_at?: string
          merkle_leaf_hash?: string
          merkle_root?: string | null
          policy_ref?: string
          pq_algorithm?: string | null
          pq_public_key?: string | null
          pq_signature?: Json | null
          predicate_id?: string
          receipt_id?: string
          revoked_at?: string | null
          schema_id?: string
          status?: string
          user_id?: string | null
        }
        Relationships: []
      }
      notary_api_keys: {
        Row: {
          api_key_hash: string
          created_at: string
          daily_limit: number
          daily_used: number
          id: string
          last_reset: string
          name: string
          revoked: boolean
          stripe_subscription_id: string | null
          tier: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          api_key_hash: string
          created_at?: string
          daily_limit?: number
          daily_used?: number
          id?: string
          last_reset?: string
          name?: string
          revoked?: boolean
          stripe_subscription_id?: string | null
          tier?: string
          user_id: string
        }
        Update: {
          api_key_hash?: string
          created_at?: string
          daily_limit?: number
          daily_used?: number
          id?: string
          last_reset?: string
          name?: string
          revoked?: boolean
          stripe_subscription_id?: string | null
          tier?: string
          user_id?: string
        }
        Relationships: []
      }
      notary_public_usage: {
        Row: {
          created_at: string
          receipts_used: number
          updated_at: string
          usage_day: string
          visitor_digest: string
          window_start: string
          window_used: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          receipts_used?: number
          updated_at?: string
          usage_day: string
          visitor_digest: string
          window_start?: string
          window_used?: number
        }
        Update: {
          created_at?: string
          receipts_used?: number
          updated_at?: string
          usage_day?: string
          visitor_digest?: string
          window_start?: string
          window_used?: number
        }
        Relationships: []
      }
      notary_subscriptions: {
        Row: {
          created_at: string
          daily_limit: number
          id: string
          status: string
          stripe_customer_id: string | null
          stripe_subscription_id: string | null
          tier: string
          updated_at: string
          user_id: string
          welcome_sent_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          daily_limit?: number
          id?: string
          status?: string
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          tier?: string
          updated_at?: string
          user_id: string
          welcome_sent_at?: string | null
        }
        Update: {
          created_at?: string
          daily_limit?: number
          id?: string
          status?: string
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          tier?: string
          updated_at?: string
          user_id?: string
          welcome_sent_at?: string | null
        }
        Relationships: []
      }
      ots_proofs: {
        Row: {
          bitcoin_block_height: number | null
          bitcoin_txid: string | null
          block_hash: string | null
          calendar_url: string
          commit_id: string
          confirmations: number | null
          created_at: string
          id: string
          last_polled_at: string | null
          ots_base64: string
          status: string
          submitted_at: string | null
          target_hash: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          bitcoin_block_height?: number | null
          bitcoin_txid?: string | null
          block_hash?: string | null
          calendar_url: string
          commit_id: string
          confirmations?: number | null
          created_at?: string
          id?: string
          last_polled_at?: string | null
          ots_base64: string
          status?: string
          submitted_at?: string | null
          target_hash: string
          updated_at?: string
        }
        Update: {
          bitcoin_block_height?: number | null
          bitcoin_txid?: string | null
          block_hash?: string | null
          calendar_url?: string
          commit_id?: string
          confirmations?: number | null
          created_at?: string
          id?: string
          last_polled_at?: string | null
          ots_base64?: string
          status?: string
          submitted_at?: string | null
          target_hash?: string
          updated_at?: string
        }
        Relationships: []
      }
      partner_referrals: {
        Row: {
          commission_amount: number
          created_at: string
          currency: string | null
          gross_amount: number
          id: string
          partner_id: string
          referred_email: string
          referred_user_id: string | null
          status: string
          stripe_ref: string | null
        }
        ComputedFields: never
        Insert: {
          commission_amount?: number
          created_at?: string
          currency?: string | null
          gross_amount?: number
          id?: string
          partner_id: string
          referred_email: string
          referred_user_id?: string | null
          status?: string
          stripe_ref?: string | null
        }
        Update: {
          commission_amount?: number
          created_at?: string
          currency?: string | null
          gross_amount?: number
          id?: string
          partner_id?: string
          referred_email?: string
          referred_user_id?: string | null
          status?: string
          stripe_ref?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "partner_referrals_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "partners"
            referencedColumns: ["id"]
          },
        ]
      }
      partner_script: {
        Row: {
          approved_script: string
          banned_terms: string[]
          id: string
          may_not_say: string[]
          may_say: string[]
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          approved_script: string
          banned_terms?: string[]
          id: string
          may_not_say?: string[]
          may_say?: string[]
          updated_at?: string
          version?: number
        }
        Update: {
          approved_script?: string
          banned_terms?: string[]
          id?: string
          may_not_say?: string[]
          may_say?: string[]
          updated_at?: string
          version?: number
        }
        Relationships: []
      }
      partners: {
        Row: {
          created_at: string
          id: string
          partner_code: string
          payout_email: string | null
          status: string
          total_earnings: number
          total_referrals: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          partner_code: string
          payout_email?: string | null
          status?: string
          total_earnings?: number
          total_referrals?: number
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          partner_code?: string
          payout_email?: string | null
          status?: string
          total_earnings?: number
          total_referrals?: number
          user_id?: string
        }
        Relationships: []
      }
      predicate_proofs: {
        Row: {
          created_at: string
          ed25519_signature: string | null
          evidence: NonNullable<Json>
          id: string
          input_hash: string
          output_hash: string
          predicate_id: string
          predicate_version: string
          proof_hash: string
          receipt_id: string
          verdict: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          ed25519_signature?: string | null
          evidence?: NonNullable<Json>
          id?: string
          input_hash: string
          output_hash: string
          predicate_id: string
          predicate_version?: string
          proof_hash: string
          receipt_id: string
          verdict: string
        }
        Update: {
          created_at?: string
          ed25519_signature?: string | null
          evidence?: NonNullable<Json>
          id?: string
          input_hash?: string
          output_hash?: string
          predicate_id?: string
          predicate_version?: string
          proof_hash?: string
          receipt_id?: string
          verdict?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          display_name: string | null
          id: string
          organisation: string | null
          preferences: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          id: string
          organisation?: string | null
          preferences?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          id?: string
          organisation?: string | null
          preferences?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: []
      }
      psi_challenges: {
        Row: {
          bond_amount_wei: string
          bond_hash: string
          challenge_id: string
          challenger_pubkey: string
          claim: string
          created_at: string
          id: string
          receipt_id: string
          resolution: string | null
          resolved_at: string | null
          status: string
          window_expires_at: string
        }
        ComputedFields: never
        Insert: {
          bond_amount_wei?: string
          bond_hash: string
          challenge_id: string
          challenger_pubkey: string
          claim: string
          created_at?: string
          id?: string
          receipt_id: string
          resolution?: string | null
          resolved_at?: string | null
          status?: string
          window_expires_at: string
        }
        Update: {
          bond_amount_wei?: string
          bond_hash?: string
          challenge_id?: string
          challenger_pubkey?: string
          claim?: string
          created_at?: string
          id?: string
          receipt_id?: string
          resolution?: string | null
          resolved_at?: string | null
          status?: string
          window_expires_at?: string
        }
        Relationships: []
      }
      public_attestations: {
        Row: {
          attestation_hash: string
          attestor_hash: string
          commit_id: string
          created_at: string
          id: string
          ip_country: string | null
          verification_result: string
        }
        ComputedFields: never
        Insert: {
          attestation_hash: string
          attestor_hash: string
          commit_id: string
          created_at?: string
          id?: string
          ip_country?: string | null
          verification_result: string
        }
        Update: {
          attestation_hash?: string
          attestor_hash?: string
          commit_id?: string
          created_at?: string
          id?: string
          ip_country?: string | null
          verification_result?: string
        }
        Relationships: []
      }
      public_witness_records: {
        Row: {
          content_hash: string
          id: string
          observed_at: string
          source: string
          source_id: string
          source_url: string
          title: string
        }
        ComputedFields: never
        Insert: {
          content_hash: string
          id?: string
          observed_at?: string
          source: string
          source_id: string
          source_url: string
          title: string
        }
        Update: {
          content_hash?: string
          id?: string
          observed_at?: string
          source?: string
          source_id?: string
          source_url?: string
          title?: string
        }
        Relationships: []
      }
      quarantine_events: {
        Row: {
          action: string
          created_at: string
          event_hash: string
          id: string
          model_id: string
          quorum_reached: boolean
          reason: string
          signatures: NonNullable<Json>
          threshold_required: number
        }
        ComputedFields: never
        Insert: {
          action: string
          created_at?: string
          event_hash: string
          id?: string
          model_id: string
          quorum_reached?: boolean
          reason: string
          signatures?: NonNullable<Json>
          threshold_required?: number
        }
        Update: {
          action?: string
          created_at?: string
          event_hash?: string
          id?: string
          model_id?: string
          quorum_reached?: boolean
          reason?: string
          signatures?: NonNullable<Json>
          threshold_required?: number
        }
        Relationships: []
      }
      questionnaire_responses: {
        Row: {
          ai_content_labeled: string
          ai_profiling: string
          ai_providers: string[]
          ai_system_count: number
          automated_decisions: string
          company_name: string
          company_size: string
          completed: boolean
          compliance_officer: string
          created_at: string
          eu_presence: string
          evidence_hashes: Json | null
          governance_policy: string
          high_risk_uses: string[]
          id: string
          industry: string
          personal_data: string
          right_to_explanation: string
          risk_assessments: string
          special_category_data: string[]
          updated_at: string
          user_id: string
          users_informed: string
        }
        ComputedFields: never
        Insert: {
          ai_content_labeled?: string
          ai_profiling?: string
          ai_providers?: string[]
          ai_system_count?: number
          automated_decisions?: string
          company_name?: string
          company_size?: string
          completed?: boolean
          compliance_officer?: string
          created_at?: string
          eu_presence?: string
          evidence_hashes?: Json | null
          governance_policy?: string
          high_risk_uses?: string[]
          id?: string
          industry?: string
          personal_data?: string
          right_to_explanation?: string
          risk_assessments?: string
          special_category_data?: string[]
          updated_at?: string
          user_id: string
          users_informed?: string
        }
        Update: {
          ai_content_labeled?: string
          ai_profiling?: string
          ai_providers?: string[]
          ai_system_count?: number
          automated_decisions?: string
          company_name?: string
          company_size?: string
          completed?: boolean
          compliance_officer?: string
          created_at?: string
          eu_presence?: string
          evidence_hashes?: Json | null
          governance_policy?: string
          high_risk_uses?: string[]
          id?: string
          industry?: string
          personal_data?: string
          right_to_explanation?: string
          risk_assessments?: string
          special_category_data?: string[]
          updated_at?: string
          user_id?: string
          users_informed?: string
        }
        Relationships: []
      }
      research_publications: {
        Row: {
          authors: string
          created_at: string
          description: string | null
          featured: boolean
          id: string
          is_own: boolean
          pub_type: string
          publication_date: string | null
          sort_order: number
          source_name: string | null
          title: string
          url: string
        }
        ComputedFields: never
        Insert: {
          authors?: string
          created_at?: string
          description?: string | null
          featured?: boolean
          id?: string
          is_own?: boolean
          pub_type?: string
          publication_date?: string | null
          sort_order?: number
          source_name?: string | null
          title: string
          url: string
        }
        Update: {
          authors?: string
          created_at?: string
          description?: string | null
          featured?: boolean
          id?: string
          is_own?: boolean
          pub_type?: string
          publication_date?: string | null
          sort_order?: number
          source_name?: string | null
          title?: string
          url?: string
        }
        Relationships: []
      }
      revenue_splits: {
        Row: {
          created_at: string
          deal_name: string
          id: string
          master_share: number
          partner_share: number
          partner_user_id: string
          silo_id: string
          status: string
          total_amount: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          deal_name: string
          id?: string
          master_share?: number
          partner_share?: number
          partner_user_id: string
          silo_id: string
          status?: string
          total_amount?: number
        }
        Update: {
          created_at?: string
          deal_name?: string
          id?: string
          master_share?: number
          partner_share?: number
          partner_user_id?: string
          silo_id?: string
          status?: string
          total_amount?: number
        }
        Relationships: [
          {
            foreignKeyName: "revenue_splits_silo_id_fkey"
            columns: ["silo_id"]
            isOneToOne: false
            referencedRelation: "industry_silos"
            referencedColumns: ["id"]
          },
        ]
      }
      seo_articles: {
        Row: {
          category: string
          content_md: string
          created_at: string
          description: string
          id: string
          indexnow_submitted_at: string | null
          keywords: string[]
          published: boolean
          slug: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category?: string
          content_md: string
          created_at?: string
          description: string
          id?: string
          indexnow_submitted_at?: string | null
          keywords?: string[]
          published?: boolean
          slug: string
          title: string
          updated_at?: string
        }
        Update: {
          category?: string
          content_md?: string
          created_at?: string
          description?: string
          id?: string
          indexnow_submitted_at?: string | null
          keywords?: string[]
          published?: boolean
          slug?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      service_entitlements: {
        Row: {
          created_at: string
          ends_at: string | null
          id: string
          metadata: NonNullable<Json>
          quantity: number
          service_key: string
          source_order_id: string | null
          starts_at: string
          status: string
          stripe_subscription_id: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          ends_at?: string | null
          id?: string
          metadata?: NonNullable<Json>
          quantity?: number
          service_key: string
          source_order_id?: string | null
          starts_at?: string
          status?: string
          stripe_subscription_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          ends_at?: string | null
          id?: string
          metadata?: NonNullable<Json>
          quantity?: number
          service_key?: string
          source_order_id?: string | null
          starts_at?: string
          status?: string
          stripe_subscription_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "service_entitlements_source_order_id_fkey"
            columns: ["source_order_id"]
            isOneToOne: false
            referencedRelation: "service_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      service_orders: {
        Row: {
          amount_total: number | null
          created_at: string
          currency: string | null
          id: string
          service_key: string
          status: string
          stripe_checkout_session_id: string | null
          stripe_customer_id: string | null
          stripe_payment_intent_id: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_total?: number | null
          created_at?: string
          currency?: string | null
          id?: string
          service_key: string
          status?: string
          stripe_checkout_session_id?: string | null
          stripe_customer_id?: string | null
          stripe_payment_intent_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          amount_total?: number | null
          created_at?: string
          currency?: string | null
          id?: string
          service_key?: string
          status?: string
          stripe_checkout_session_id?: string | null
          stripe_customer_id?: string | null
          stripe_payment_intent_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      silo_assignments: {
        Row: {
          access_level: string
          created_at: string
          granted_by: string | null
          id: string
          is_active: boolean
          silo_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          access_level?: string
          created_at?: string
          granted_by?: string | null
          id?: string
          is_active?: boolean
          silo_id: string
          user_id: string
        }
        Update: {
          access_level?: string
          created_at?: string
          granted_by?: string | null
          id?: string
          is_active?: boolean
          silo_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "silo_assignments_silo_id_fkey"
            columns: ["silo_id"]
            isOneToOne: false
            referencedRelation: "industry_silos"
            referencedColumns: ["id"]
          },
        ]
      }
      silo_data: {
        Row: {
          compliance_score: number | null
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          metadata: Json | null
          record_type: string
          silo_id: string
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          compliance_score?: number | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          metadata?: Json | null
          record_type: string
          silo_id: string
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          compliance_score?: number | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          metadata?: Json | null
          record_type?: string
          silo_id?: string
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "silo_data_silo_id_fkey"
            columns: ["silo_id"]
            isOneToOne: false
            referencedRelation: "industry_silos"
            referencedColumns: ["id"]
          },
        ]
      }
      site_visits: {
        Row: {
          city: string | null
          country: string | null
          created_at: string
          id: string
          landing_page: string | null
          language: string | null
          page_path: string
          referrer: string | null
          screen_height: number | null
          screen_width: number | null
          session_id: string | null
          user_agent: string | null
          user_id: string | null
          utm_campaign: string | null
          utm_content: string | null
          utm_medium: string | null
          utm_source: string | null
          utm_term: string | null
          visitor_id: string
        }
        ComputedFields: never
        Insert: {
          city?: string | null
          country?: string | null
          created_at?: string
          id?: string
          landing_page?: string | null
          language?: string | null
          page_path: string
          referrer?: string | null
          screen_height?: number | null
          screen_width?: number | null
          session_id?: string | null
          user_agent?: string | null
          user_id?: string | null
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          utm_term?: string | null
          visitor_id: string
        }
        Update: {
          city?: string | null
          country?: string | null
          created_at?: string
          id?: string
          landing_page?: string | null
          language?: string | null
          page_path?: string
          referrer?: string | null
          screen_height?: number | null
          screen_width?: number | null
          session_id?: string | null
          user_agent?: string | null
          user_id?: string | null
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          utm_term?: string | null
          visitor_id?: string
        }
        Relationships: []
      }
      social_proof: {
        Row: {
          approved: boolean
          author_affiliation: string | null
          author_name: string
          author_title: string | null
          created_at: string
          featured: boolean
          id: string
          quote: string
          source_type: string
          source_url: string | null
        }
        ComputedFields: never
        Insert: {
          approved?: boolean
          author_affiliation?: string | null
          author_name: string
          author_title?: string | null
          created_at?: string
          featured?: boolean
          id?: string
          quote: string
          source_type?: string
          source_url?: string | null
        }
        Update: {
          approved?: boolean
          author_affiliation?: string | null
          author_name?: string
          author_title?: string | null
          created_at?: string
          featured?: boolean
          id?: string
          quote?: string
          source_type?: string
          source_url?: string | null
        }
        Relationships: []
      }
      subscriptions: {
        Row: {
          created_at: string
          current_period_end: string | null
          current_period_start: string | null
          id: string
          status: string
          stripe_customer_id: string | null
          stripe_session_id: string | null
          tier: string
          user_id: string
          verifications_limit: number
          verifications_used: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          current_period_end?: string | null
          current_period_start?: string | null
          id?: string
          status?: string
          stripe_customer_id?: string | null
          stripe_session_id?: string | null
          tier?: string
          user_id: string
          verifications_limit?: number
          verifications_used?: number
        }
        Update: {
          created_at?: string
          current_period_end?: string | null
          current_period_start?: string | null
          id?: string
          status?: string
          stripe_customer_id?: string | null
          stripe_session_id?: string | null
          tier?: string
          user_id?: string
          verifications_limit?: number
          verifications_used?: number
        }
        Relationships: []
      }
      translation_cache: {
        Row: {
          created_at: string
          id: string
          lang: string
          translations: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          lang: string
          translations?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          lang?: string
          translations?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: []
      }
      tribunal_auditors: {
        Row: {
          appointed_by: string | null
          auditor_name: string
          created_at: string
          id: string
          jurisdiction: string
          organization: string
          public_key: string | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          appointed_by?: string | null
          auditor_name: string
          created_at?: string
          id?: string
          jurisdiction?: string
          organization: string
          public_key?: string | null
          status?: string
          user_id: string
        }
        Update: {
          appointed_by?: string | null
          auditor_name?: string
          created_at?: string
          id?: string
          jurisdiction?: string
          organization?: string
          public_key?: string | null
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      tribunal_reviews: {
        Row: {
          auditor_id: string
          auditor_signature: string | null
          commit_id: string
          created_at: string
          id: string
          rationale: string | null
          verdict: string
        }
        ComputedFields: never
        Insert: {
          auditor_id: string
          auditor_signature?: string | null
          commit_id: string
          created_at?: string
          id?: string
          rationale?: string | null
          verdict?: string
        }
        Update: {
          auditor_id?: string
          auditor_signature?: string | null
          commit_id?: string
          created_at?: string
          id?: string
          rationale?: string | null
          verdict?: string
        }
        Relationships: [
          {
            foreignKeyName: "tribunal_reviews_auditor_id_fkey"
            columns: ["auditor_id"]
            isOneToOne: false
            referencedRelation: "public_tribunal_auditors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tribunal_reviews_auditor_id_fkey"
            columns: ["auditor_id"]
            isOneToOne: false
            referencedRelation: "tribunal_auditors"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      verification_history: {
        Row: {
          article_number: string
          article_title: string
          compliance_result_id: string | null
          created_at: string
          id: string
          merkle_proof_hash: string | null
          status: string
          user_id: string
          verified_at: string | null
        }
        ComputedFields: never
        Insert: {
          article_number: string
          article_title: string
          compliance_result_id?: string | null
          created_at?: string
          id?: string
          merkle_proof_hash?: string | null
          status?: string
          user_id: string
          verified_at?: string | null
        }
        Update: {
          article_number?: string
          article_title?: string
          compliance_result_id?: string | null
          created_at?: string
          id?: string
          merkle_proof_hash?: string | null
          status?: string
          user_id?: string
          verified_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "verification_history_compliance_result_id_fkey"
            columns: ["compliance_result_id"]
            isOneToOne: false
            referencedRelation: "compliance_pulse"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "verification_history_compliance_result_id_fkey"
            columns: ["compliance_result_id"]
            isOneToOne: false
            referencedRelation: "compliance_results"
            referencedColumns: ["id"]
          },
        ]
      }
      verified_suppliers: {
        Row: {
          contact_email: string | null
          created_at: string
          display_name: string
          domain: string
          expires_at: string | null
          id: string
          jurisdiction: string | null
          notes: string | null
          status: string
          updated_at: string
          verified_at: string
        }
        ComputedFields: never
        Insert: {
          contact_email?: string | null
          created_at?: string
          display_name: string
          domain: string
          expires_at?: string | null
          id?: string
          jurisdiction?: string | null
          notes?: string | null
          status?: string
          updated_at?: string
          verified_at?: string
        }
        Update: {
          contact_email?: string | null
          created_at?: string
          display_name?: string
          domain?: string
          expires_at?: string | null
          id?: string
          jurisdiction?: string | null
          notes?: string | null
          status?: string
          updated_at?: string
          verified_at?: string
        }
        Relationships: []
      }
      visit_ledger: {
        Row: {
          created_at: string
          entry_hash: string
          id: string
          page_path: string
          prev_hash: string
          sequence_number: number
          visitor_hash: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          entry_hash: string
          id?: string
          page_path: string
          prev_hash: string
          sequence_number: number
          visitor_hash: string
        }
        Update: {
          created_at?: string
          entry_hash?: string
          id?: string
          page_path?: string
          prev_hash?: string
          sequence_number?: number
          visitor_hash?: string
        }
        Relationships: []
      }
      webhook_endpoints: {
        Row: {
          created_at: string
          enabled: boolean
          events: string[]
          id: string
          secret: string
          url: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          enabled?: boolean
          events?: string[]
          id?: string
          secret?: string
          url: string
          user_id: string
        }
        Update: {
          created_at?: string
          enabled?: boolean
          events?: string[]
          id?: string
          secret?: string
          url?: string
          user_id?: string
        }
        Relationships: []
      }
      witness_contradictions: {
        Row: {
          contradiction_hash: string
          created_at: string
          earlier_hash: string
          earlier_observed_at: string
          id: string
          later_hash: string
          later_observed_at: string
          source: string
          source_id: string
        }
        ComputedFields: never
        Insert: {
          contradiction_hash: string
          created_at?: string
          earlier_hash: string
          earlier_observed_at: string
          id?: string
          later_hash: string
          later_observed_at: string
          source: string
          source_id: string
        }
        Update: {
          contradiction_hash?: string
          created_at?: string
          earlier_hash?: string
          earlier_observed_at?: string
          id?: string
          later_hash?: string
          later_observed_at?: string
          source?: string
          source_id?: string
        }
        Relationships: []
      }
      witness_job_state: {
        Row: {
          id: string
          last_result: Json | null
          last_run_at: string | null
          locked_until: string | null
          paused_reason: string | null
        }
        ComputedFields: never
        Insert: {
          id: string
          last_result?: Json | null
          last_run_at?: string | null
          locked_until?: string | null
          paused_reason?: string | null
        }
        Update: {
          id?: string
          last_result?: Json | null
          last_run_at?: string | null
          locked_until?: string | null
          paused_reason?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      compliance_pulse: {
        Row: {
          company_name: string | null
          id: string | null
          overall_score: number | null
          status: string | null
          trio_mode: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          company_name?: string | null
          id?: string | null
          overall_score?: number | null
          status?: string | null
          trio_mode?: string | null
          updated_at?: string | null
        }
        Update: {
          company_name?: string | null
          id?: string | null
          overall_score?: number | null
          status?: string | null
          trio_mode?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      gallows_public_ledger: {
        Row: {
          action: string | null
          challenge_hash: string | null
          challenged_at: string | null
          commit_hash: string | null
          commit_id: string | null
          created_at: string | null
          ed25519_signature: string | null
          id: string | null
          merkle_leaf_hash: string | null
          merkle_proof: Json | null
          merkle_root: string | null
          phase: string | null
          pq_algorithm: string | null
          pq_signature: Json | null
          predicate_id: string | null
          proof_hash: string | null
          proven_at: string | null
          ratification_hash: string | null
          ratified_at: string | null
          sequence_number: number | null
          status: string | null
          tribunal_votes_approve: number | null
          tribunal_votes_reject: number | null
          verification_time_ms: number | null
          violation_found: string | null
        }
        ComputedFields: never
        Insert: {
          action?: string | null
          challenge_hash?: string | null
          challenged_at?: string | null
          commit_hash?: string | null
          commit_id?: string | null
          created_at?: string | null
          ed25519_signature?: string | null
          id?: string | null
          merkle_leaf_hash?: string | null
          merkle_proof?: Json | null
          merkle_root?: string | null
          phase?: string | null
          pq_algorithm?: string | null
          pq_signature?: Json | null
          predicate_id?: string | null
          proof_hash?: string | null
          proven_at?: string | null
          ratification_hash?: string | null
          ratified_at?: string | null
          sequence_number?: number | null
          status?: string | null
          tribunal_votes_approve?: number | null
          tribunal_votes_reject?: number | null
          verification_time_ms?: number | null
          violation_found?: string | null
        }
        Update: {
          action?: string | null
          challenge_hash?: string | null
          challenged_at?: string | null
          commit_hash?: string | null
          commit_id?: string | null
          created_at?: string | null
          ed25519_signature?: string | null
          id?: string | null
          merkle_leaf_hash?: string | null
          merkle_proof?: Json | null
          merkle_root?: string | null
          phase?: string | null
          pq_algorithm?: string | null
          pq_signature?: Json | null
          predicate_id?: string | null
          proof_hash?: string | null
          proven_at?: string | null
          ratification_hash?: string | null
          ratified_at?: string | null
          sequence_number?: number | null
          status?: string | null
          tribunal_votes_approve?: number | null
          tribunal_votes_reject?: number | null
          verification_time_ms?: number | null
          violation_found?: string | null
        }
        Relationships: []
      }
      public_supplier_directory: {
        Row: {
          created_at: string | null
          display_name: string | null
          domain: string | null
          id: string | null
          status: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          display_name?: string | null
          domain?: string | null
          id?: string | null
          status?: string | null
        }
        Update: {
          created_at?: string | null
          display_name?: string | null
          domain?: string | null
          id?: string | null
          status?: string | null
        }
        Relationships: []
      }
      public_tribunal_auditors: {
        Row: {
          auditor_name: string | null
          created_at: string | null
          id: string | null
          jurisdiction: string | null
          organization: string | null
          status: string | null
        }
        ComputedFields: never
        Insert: {
          auditor_name?: string | null
          created_at?: string | null
          id?: string | null
          jurisdiction?: string | null
          organization?: string | null
          status?: string | null
        }
        Update: {
          auditor_name?: string | null
          created_at?: string | null
          id?: string | null
          jurisdiction?: string | null
          organization?: string | null
          status?: string | null
        }
        Relationships: []
      }
      public_witness_attestations: {
        Row: {
          action_type: string | null
          created_at: string | null
          credential_id: string | null
          id: string | null
          notes: string | null
          public_key: string | null
          signature: string | null
          target_ref: string | null
        }
        ComputedFields: never
        Insert: {
          action_type?: string | null
          created_at?: string | null
          credential_id?: string | null
          id?: string | null
          notes?: string | null
          public_key?: string | null
          signature?: string | null
          target_ref?: string | null
        }
        Update: {
          action_type?: string | null
          created_at?: string | null
          credential_id?: string | null
          id?: string | null
          notes?: string | null
          public_key?: string | null
          signature?: string | null
          target_ref?: string | null
        }
        Relationships: []
      }
      tribunal_public_verdicts: {
        Row: {
          commit_id: string | null
          created_at: string | null
          verdict: string | null
        }
        ComputedFields: never
        Insert: {
          commit_id?: string | null
          created_at?: string | null
          verdict?: string | null
        }
        Update: {
          commit_id?: string | null
          created_at?: string | null
          verdict?: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      acquire_witness_lock: { Args: { p_seconds: number }; Returns: boolean }
      get_assessment_by_share_id: {
        Args: { p_share_id: string }
        Returns: {
          company_name: string
          industry: string
          score: number
          status: string
        }[]
      }
      get_seal_counts: {
        Args: Record<PropertyKey, never>
        Returns: {
          approved_seals: number
          attestations: number
          confirmed_anchors: number
          ots_proofs: number
          pq_signed_seals: number
          total_seals: number
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      next_lms_slot: { Args: { p_count?: number }; Returns: number }
      provision_free_managed_key: {
        Args: {
          p_key_hash: string
          p_name: string
          p_tier: string
          p_user_id: string
        }
        Returns: Json
      }
      recent_witness_contradictions: {
        Args: { p_limit?: number }
        Returns: {
          created_at: string
          earlier_hash: string
          earlier_observed_at: string
          id: string
          later_hash: string
          later_observed_at: string
          source: string
          source_id: string
        }[]
      }
      reserve_public_notary_quota: {
        Args: {
          p_count: number
          p_daily_limit?: number
          p_minute_limit?: number
          p_visitor_digest: string
        }
        Returns: boolean
      }
      visit_ledger_head: {
        Args: Record<PropertyKey, never>
        Returns: {
          first_entry_at: string
          head_hash: string
          head_sequence: number
          total_visits: number
        }[]
      }
      witness_visit: {
        Args: { p_page_path: string; p_visitor_id: string }
        Returns: {
          created_at: string
          entry_hash: string
          prev_hash: string
          sequence_number: number
          visitor_hash: string
        }[]
      }
    }
    Enums: {
      app_role: "admin" | "moderator" | "user" | "auditor"
      founding_status:
        | "PENDING"
        | "VERIFIED"
        | "RESERVED"
        | "INSCRIBED"
        | "LAPSED"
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
      app_role: ["admin", "moderator", "user", "auditor"],
      founding_status: [
        "PENDING",
        "VERIFIED",
        "RESERVED",
        "INSCRIBED",
        "LAPSED",
      ],
    },
  },
} as const
