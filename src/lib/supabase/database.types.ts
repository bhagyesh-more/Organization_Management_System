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
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      announcements: {
        Row: {
          author_membership_id: string | null
          body: string
          created_at: string
          id: string
          is_pinned: boolean
          org_id: string
          title: string
          unit_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_membership_id?: string | null
          body: string
          created_at?: string
          id?: string
          is_pinned?: boolean
          org_id: string
          title: string
          unit_id?: string | null
          updated_at?: string
        }
        Update: {
          author_membership_id?: string | null
          body?: string
          created_at?: string
          id?: string
          is_pinned?: boolean
          org_id?: string
          title?: string
          unit_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "announcements_org_id_author_membership_id_fkey"
            columns: ["org_id", "author_membership_id"]
            isOneToOne: false
            referencedRelation: "org_memberships"
            referencedColumns: ["org_id", "id"]
          },
          {
            foreignKeyName: "announcements_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "announcements_org_id_unit_id_fkey"
            columns: ["org_id", "unit_id"]
            isOneToOne: false
            referencedRelation: "org_units"
            referencedColumns: ["org_id", "id"]
          },
        ]
      }
      audit_logs: {
        Row: {
          action: string
          actor_user_id: string | null
          created_at: string
          entity_id: string | null
          entity_type: string
          id: string
          metadata: NonNullable<Json>
          org_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_user_id?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type: string
          id?: string
          metadata?: NonNullable<Json>
          org_id: string
        }
        Update: {
          action?: string
          actor_user_id?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type?: string
          id?: string
          metadata?: NonNullable<Json>
          org_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "audit_logs_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_channel_members: {
        Row: {
          channel_id: string
          id: string
          joined_at: string
          last_read_at: string
          membership_id: string
          muted: boolean
          org_id: string
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          channel_id: string
          id?: string
          joined_at?: string
          last_read_at?: string
          membership_id: string
          muted?: boolean
          org_id: string
          role?: string
          user_id: string
        }
        Update: {
          channel_id?: string
          id?: string
          joined_at?: string
          last_read_at?: string
          membership_id?: string
          muted?: boolean
          org_id?: string
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_channel_members_org_id_channel_id_fkey"
            columns: ["org_id", "channel_id"]
            isOneToOne: false
            referencedRelation: "chat_channels"
            referencedColumns: ["org_id", "id"]
          },
          {
            foreignKeyName: "chat_channel_members_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_channel_members_org_id_membership_id_fkey"
            columns: ["org_id", "membership_id"]
            isOneToOne: false
            referencedRelation: "org_memberships"
            referencedColumns: ["org_id", "id"]
          },
        ]
      }
      chat_channels: {
        Row: {
          created_at: string
          created_by_user_id: string | null
          description: string
          dm_pair_key: string | null
          id: string
          is_archived: boolean
          is_read_only: boolean
          kind: Database["public"]["Enums"]["chat_channel_kind"]
          last_message_at: string | null
          name: string
          org_id: string
          project_id: string | null
          slug: string | null
          unit_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by_user_id?: string | null
          description?: string
          dm_pair_key?: string | null
          id?: string
          is_archived?: boolean
          is_read_only?: boolean
          kind: Database["public"]["Enums"]["chat_channel_kind"]
          last_message_at?: string | null
          name: string
          org_id: string
          project_id?: string | null
          slug?: string | null
          unit_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by_user_id?: string | null
          description?: string
          dm_pair_key?: string | null
          id?: string
          is_archived?: boolean
          is_read_only?: boolean
          kind?: Database["public"]["Enums"]["chat_channel_kind"]
          last_message_at?: string | null
          name?: string
          org_id?: string
          project_id?: string | null
          slug?: string | null
          unit_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_channels_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_channels_org_id_project_id_fkey"
            columns: ["org_id", "project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["org_id", "id"]
          },
          {
            foreignKeyName: "chat_channels_org_id_unit_id_fkey"
            columns: ["org_id", "unit_id"]
            isOneToOne: false
            referencedRelation: "org_units"
            referencedColumns: ["org_id", "id"]
          },
        ]
      }
      chat_message_reactions: {
        Row: {
          channel_id: string
          created_at: string
          emoji: string
          id: string
          message_id: string
          org_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          channel_id: string
          created_at?: string
          emoji: string
          id?: string
          message_id: string
          org_id: string
          user_id: string
        }
        Update: {
          channel_id?: string
          created_at?: string
          emoji?: string
          id?: string
          message_id?: string
          org_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_message_reactions_org_id_channel_id_fkey"
            columns: ["org_id", "channel_id"]
            isOneToOne: false
            referencedRelation: "chat_channels"
            referencedColumns: ["org_id", "id"]
          },
          {
            foreignKeyName: "chat_message_reactions_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_message_reactions_org_id_message_id_fkey"
            columns: ["org_id", "message_id"]
            isOneToOne: false
            referencedRelation: "chat_messages"
            referencedColumns: ["org_id", "id"]
          },
        ]
      }
      chat_messages: {
        Row: {
          attachment_mime: string | null
          attachment_name: string | null
          attachment_path: string | null
          attachment_size: number | null
          body: string
          channel_id: string
          created_at: string
          deleted_at: string | null
          edited_at: string | null
          id: string
          linked_doc_id: string | null
          linked_task_id: string | null
          mentioned_user_ids: string[]
          org_id: string
          pinned_at: string | null
          pinned_by_user_id: string | null
          reply_to_message_id: string | null
          search_vector: unknown
          sender_membership_id: string | null
          sender_user_id: string
        }
        ComputedFields: never
        Insert: {
          attachment_mime?: string | null
          attachment_name?: string | null
          attachment_path?: string | null
          attachment_size?: number | null
          body?: string
          channel_id: string
          created_at?: string
          deleted_at?: string | null
          edited_at?: string | null
          id?: string
          linked_doc_id?: string | null
          linked_task_id?: string | null
          mentioned_user_ids?: string[]
          org_id: string
          pinned_at?: string | null
          pinned_by_user_id?: string | null
          reply_to_message_id?: string | null
          search_vector?: never
          sender_membership_id?: string | null
          sender_user_id: string
        }
        Update: {
          attachment_mime?: string | null
          attachment_name?: string | null
          attachment_path?: string | null
          attachment_size?: number | null
          body?: string
          channel_id?: string
          created_at?: string
          deleted_at?: string | null
          edited_at?: string | null
          id?: string
          linked_doc_id?: string | null
          linked_task_id?: string | null
          mentioned_user_ids?: string[]
          org_id?: string
          pinned_at?: string | null
          pinned_by_user_id?: string | null
          reply_to_message_id?: string | null
          search_vector?: never
          sender_membership_id?: string | null
          sender_user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_messages_org_id_channel_id_fkey"
            columns: ["org_id", "channel_id"]
            isOneToOne: false
            referencedRelation: "chat_channels"
            referencedColumns: ["org_id", "id"]
          },
          {
            foreignKeyName: "chat_messages_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_messages_org_id_linked_doc_id_fkey"
            columns: ["org_id", "linked_doc_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["org_id", "id"]
          },
          {
            foreignKeyName: "chat_messages_org_id_linked_task_id_fkey"
            columns: ["org_id", "linked_task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["org_id", "id"]
          },
          {
            foreignKeyName: "chat_messages_org_id_reply_to_message_id_fkey"
            columns: ["org_id", "reply_to_message_id"]
            isOneToOne: false
            referencedRelation: "chat_messages"
            referencedColumns: ["org_id", "id"]
          },
          {
            foreignKeyName: "chat_messages_org_id_sender_membership_id_fkey"
            columns: ["org_id", "sender_membership_id"]
            isOneToOne: false
            referencedRelation: "org_memberships"
            referencedColumns: ["org_id", "id"]
          },
        ]
      }
      chat_poll_votes: {
        Row: {
          channel_id: string
          created_at: string
          id: string
          option_id: string
          org_id: string
          poll_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          channel_id: string
          created_at?: string
          id?: string
          option_id: string
          org_id: string
          poll_id: string
          user_id: string
        }
        Update: {
          channel_id?: string
          created_at?: string
          id?: string
          option_id?: string
          org_id?: string
          poll_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_poll_votes_org_id_channel_id_fkey"
            columns: ["org_id", "channel_id"]
            isOneToOne: false
            referencedRelation: "chat_channels"
            referencedColumns: ["org_id", "id"]
          },
          {
            foreignKeyName: "chat_poll_votes_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_poll_votes_org_id_poll_id_fkey"
            columns: ["org_id", "poll_id"]
            isOneToOne: false
            referencedRelation: "chat_polls"
            referencedColumns: ["org_id", "id"]
          },
        ]
      }
      chat_polls: {
        Row: {
          allow_multiple: boolean
          channel_id: string
          closed_at: string | null
          created_at: string
          created_by_user_id: string | null
          id: string
          message_id: string
          options: NonNullable<Json>
          org_id: string
          question: string
        }
        ComputedFields: never
        Insert: {
          allow_multiple?: boolean
          channel_id: string
          closed_at?: string | null
          created_at?: string
          created_by_user_id?: string | null
          id?: string
          message_id: string
          options: NonNullable<Json>
          org_id: string
          question: string
        }
        Update: {
          allow_multiple?: boolean
          channel_id?: string
          closed_at?: string | null
          created_at?: string
          created_by_user_id?: string | null
          id?: string
          message_id?: string
          options?: NonNullable<Json>
          org_id?: string
          question?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_polls_org_id_channel_id_fkey"
            columns: ["org_id", "channel_id"]
            isOneToOne: false
            referencedRelation: "chat_channels"
            referencedColumns: ["org_id", "id"]
          },
          {
            foreignKeyName: "chat_polls_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_polls_org_id_message_id_fkey"
            columns: ["org_id", "message_id"]
            isOneToOne: false
            referencedRelation: "chat_messages"
            referencedColumns: ["org_id", "id"]
          },
        ]
      }
      contribution_categories: {
        Row: {
          id: string
          key: string
          name: string
          org_id: string
          requires_evidence: boolean
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          id?: string
          key: string
          name: string
          org_id: string
          requires_evidence?: boolean
          sort_order?: number
        }
        Update: {
          id?: string
          key?: string
          name?: string
          org_id?: string
          requires_evidence?: boolean
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "contribution_categories_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      contributions: {
        Row: {
          category_id: string
          created_at: string
          evidence_url: string | null
          hours_contributed: number | null
          id: string
          membership_id: string
          occurred_on: string
          org_id: string
          project_id: string | null
          public_verify_token: string | null
          reviewer_note: string | null
          summary: string
          title: string
          unit_id: string | null
          updated_at: string
          verification_status: Database["public"]["Enums"]["verification_status"]
          verified_at: string | null
          verified_by_user_id: string | null
        }
        ComputedFields: never
        Insert: {
          category_id: string
          created_at?: string
          evidence_url?: string | null
          hours_contributed?: number | null
          id?: string
          membership_id: string
          occurred_on?: string
          org_id: string
          project_id?: string | null
          public_verify_token?: string | null
          reviewer_note?: string | null
          summary?: string
          title: string
          unit_id?: string | null
          updated_at?: string
          verification_status?: Database["public"]["Enums"]["verification_status"]
          verified_at?: string | null
          verified_by_user_id?: string | null
        }
        Update: {
          category_id?: string
          created_at?: string
          evidence_url?: string | null
          hours_contributed?: number | null
          id?: string
          membership_id?: string
          occurred_on?: string
          org_id?: string
          project_id?: string | null
          public_verify_token?: string | null
          reviewer_note?: string | null
          summary?: string
          title?: string
          unit_id?: string | null
          updated_at?: string
          verification_status?: Database["public"]["Enums"]["verification_status"]
          verified_at?: string | null
          verified_by_user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "contributions_org_id_category_id_fkey"
            columns: ["org_id", "category_id"]
            isOneToOne: false
            referencedRelation: "contribution_categories"
            referencedColumns: ["org_id", "id"]
          },
          {
            foreignKeyName: "contributions_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contributions_org_id_membership_id_fkey"
            columns: ["org_id", "membership_id"]
            isOneToOne: false
            referencedRelation: "org_memberships"
            referencedColumns: ["org_id", "id"]
          },
          {
            foreignKeyName: "contributions_org_id_project_id_fkey"
            columns: ["org_id", "project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["org_id", "id"]
          },
          {
            foreignKeyName: "contributions_org_id_unit_id_fkey"
            columns: ["org_id", "unit_id"]
            isOneToOne: false
            referencedRelation: "org_units"
            referencedColumns: ["org_id", "id"]
          },
        ]
      }
      decisions: {
        Row: {
          approved_at: string | null
          approved_by_user_id: string | null
          context: string
          created_at: string
          decision_text: string
          id: string
          org_id: string
          source_document_id: string | null
          status: string
          supersedes_decision_id: string | null
          title: string
          unit_id: string | null
          updated_at: string
          visibility: Database["public"]["Enums"]["content_visibility"]
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by_user_id?: string | null
          context: string
          created_at?: string
          decision_text: string
          id?: string
          org_id: string
          source_document_id?: string | null
          status?: string
          supersedes_decision_id?: string | null
          title: string
          unit_id?: string | null
          updated_at?: string
          visibility?: Database["public"]["Enums"]["content_visibility"]
        }
        Update: {
          approved_at?: string | null
          approved_by_user_id?: string | null
          context?: string
          created_at?: string
          decision_text?: string
          id?: string
          org_id?: string
          source_document_id?: string | null
          status?: string
          supersedes_decision_id?: string | null
          title?: string
          unit_id?: string | null
          updated_at?: string
          visibility?: Database["public"]["Enums"]["content_visibility"]
        }
        Relationships: [
          {
            foreignKeyName: "decisions_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "decisions_org_id_source_document_id_fkey"
            columns: ["org_id", "source_document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["org_id", "id"]
          },
          {
            foreignKeyName: "decisions_org_id_supersedes_decision_id_fkey"
            columns: ["org_id", "supersedes_decision_id"]
            isOneToOne: false
            referencedRelation: "decisions"
            referencedColumns: ["org_id", "id"]
          },
          {
            foreignKeyName: "decisions_org_id_unit_id_fkey"
            columns: ["org_id", "unit_id"]
            isOneToOne: false
            referencedRelation: "org_units"
            referencedColumns: ["org_id", "id"]
          },
        ]
      }
      document_tag_links: {
        Row: {
          document_id: string
          org_id: string
          tag_id: string
        }
        ComputedFields: never
        Insert: {
          document_id: string
          org_id: string
          tag_id: string
        }
        Update: {
          document_id?: string
          org_id?: string
          tag_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "document_tag_links_org_id_document_id_fkey"
            columns: ["org_id", "document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["org_id", "id"]
          },
          {
            foreignKeyName: "document_tag_links_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "document_tag_links_org_id_tag_id_fkey"
            columns: ["org_id", "tag_id"]
            isOneToOne: false
            referencedRelation: "document_tags"
            referencedColumns: ["org_id", "id"]
          },
        ]
      }
      document_tags: {
        Row: {
          id: string
          name: string
          org_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          name: string
          org_id: string
        }
        Update: {
          id?: string
          name?: string
          org_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "document_tags_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      documents: {
        Row: {
          author_membership_id: string | null
          body_markdown: string
          created_at: string
          doc_type: string
          id: string
          org_id: string
          project_id: string | null
          search_vector: unknown
          title: string
          unit_id: string | null
          updated_at: string
          visibility: Database["public"]["Enums"]["content_visibility"]
        }
        ComputedFields: never
        Insert: {
          author_membership_id?: string | null
          body_markdown?: string
          created_at?: string
          doc_type?: string
          id?: string
          org_id: string
          project_id?: string | null
          search_vector?: never
          title: string
          unit_id?: string | null
          updated_at?: string
          visibility?: Database["public"]["Enums"]["content_visibility"]
        }
        Update: {
          author_membership_id?: string | null
          body_markdown?: string
          created_at?: string
          doc_type?: string
          id?: string
          org_id?: string
          project_id?: string | null
          search_vector?: never
          title?: string
          unit_id?: string | null
          updated_at?: string
          visibility?: Database["public"]["Enums"]["content_visibility"]
        }
        Relationships: [
          {
            foreignKeyName: "documents_org_id_author_membership_id_fkey"
            columns: ["org_id", "author_membership_id"]
            isOneToOne: false
            referencedRelation: "org_memberships"
            referencedColumns: ["org_id", "id"]
          },
          {
            foreignKeyName: "documents_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documents_org_id_project_id_fkey"
            columns: ["org_id", "project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["org_id", "id"]
          },
          {
            foreignKeyName: "documents_org_id_unit_id_fkey"
            columns: ["org_id", "unit_id"]
            isOneToOne: false
            referencedRelation: "org_units"
            referencedColumns: ["org_id", "id"]
          },
        ]
      }
      event_certificates: {
        Row: {
          certificate_code: string
          event_id: string
          id: string
          issued_at: string
          issued_by_user_id: string | null
          org_id: string
          recipient_name: string
          registration_id: string
        }
        ComputedFields: never
        Insert: {
          certificate_code: string
          event_id: string
          id?: string
          issued_at?: string
          issued_by_user_id?: string | null
          org_id: string
          recipient_name: string
          registration_id: string
        }
        Update: {
          certificate_code?: string
          event_id?: string
          id?: string
          issued_at?: string
          issued_by_user_id?: string | null
          org_id?: string
          recipient_name?: string
          registration_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_certificates_org_id_event_id_fkey"
            columns: ["org_id", "event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["org_id", "id"]
          },
          {
            foreignKeyName: "event_certificates_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_certificates_org_id_registration_id_fkey"
            columns: ["org_id", "registration_id"]
            isOneToOne: false
            referencedRelation: "event_registrations"
            referencedColumns: ["org_id", "id"]
          },
        ]
      }
      event_feedback: {
        Row: {
          comments: string
          event_id: string
          id: string
          membership_id: string | null
          org_id: string
          rating: number
          submitted_at: string
        }
        ComputedFields: never
        Insert: {
          comments?: string
          event_id: string
          id?: string
          membership_id?: string | null
          org_id: string
          rating: number
          submitted_at?: string
        }
        Update: {
          comments?: string
          event_id?: string
          id?: string
          membership_id?: string | null
          org_id?: string
          rating?: number
          submitted_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_feedback_org_id_event_id_fkey"
            columns: ["org_id", "event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["org_id", "id"]
          },
          {
            foreignKeyName: "event_feedback_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_feedback_org_id_membership_id_fkey"
            columns: ["org_id", "membership_id"]
            isOneToOne: false
            referencedRelation: "org_memberships"
            referencedColumns: ["org_id", "id"]
          },
        ]
      }
      event_registrations: {
        Row: {
          attendee_email: string
          attendee_name: string
          checked_in_at: string | null
          event_id: string
          id: string
          membership_id: string | null
          org_id: string
          registered_at: string
        }
        ComputedFields: never
        Insert: {
          attendee_email: string
          attendee_name: string
          checked_in_at?: string | null
          event_id: string
          id?: string
          membership_id?: string | null
          org_id: string
          registered_at?: string
        }
        Update: {
          attendee_email?: string
          attendee_name?: string
          checked_in_at?: string | null
          event_id?: string
          id?: string
          membership_id?: string | null
          org_id?: string
          registered_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_registrations_org_id_event_id_fkey"
            columns: ["org_id", "event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["org_id", "id"]
          },
          {
            foreignKeyName: "event_registrations_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_registrations_org_id_membership_id_fkey"
            columns: ["org_id", "membership_id"]
            isOneToOne: false
            referencedRelation: "org_memberships"
            referencedColumns: ["org_id", "id"]
          },
        ]
      }
      events: {
        Row: {
          capacity: number | null
          created_at: string
          created_by_membership_id: string | null
          description: string
          ends_at: string | null
          id: string
          location: string | null
          org_id: string
          post_event_report: string | null
          project_id: string | null
          starts_at: string
          state: Database["public"]["Enums"]["event_state"]
          title: string
          unit_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          capacity?: number | null
          created_at?: string
          created_by_membership_id?: string | null
          description?: string
          ends_at?: string | null
          id?: string
          location?: string | null
          org_id: string
          post_event_report?: string | null
          project_id?: string | null
          starts_at: string
          state?: Database["public"]["Enums"]["event_state"]
          title: string
          unit_id?: string | null
          updated_at?: string
        }
        Update: {
          capacity?: number | null
          created_at?: string
          created_by_membership_id?: string | null
          description?: string
          ends_at?: string | null
          id?: string
          location?: string | null
          org_id?: string
          post_event_report?: string | null
          project_id?: string | null
          starts_at?: string
          state?: Database["public"]["Enums"]["event_state"]
          title?: string
          unit_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "events_org_id_created_by_membership_id_fkey"
            columns: ["org_id", "created_by_membership_id"]
            isOneToOne: false
            referencedRelation: "org_memberships"
            referencedColumns: ["org_id", "id"]
          },
          {
            foreignKeyName: "events_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "events_org_id_project_id_fkey"
            columns: ["org_id", "project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["org_id", "id"]
          },
          {
            foreignKeyName: "events_org_id_unit_id_fkey"
            columns: ["org_id", "unit_id"]
            isOneToOne: false
            referencedRelation: "org_units"
            referencedColumns: ["org_id", "id"]
          },
        ]
      }
      handover_items: {
        Row: {
          handover_id: string
          id: string
          is_completed: boolean
          item_type: string
          linked_entity_id: string | null
          notes: string | null
          org_id: string
          sort_order: number
          title: string
        }
        ComputedFields: never
        Insert: {
          handover_id: string
          id?: string
          is_completed?: boolean
          item_type: string
          linked_entity_id?: string | null
          notes?: string | null
          org_id: string
          sort_order?: number
          title: string
        }
        Update: {
          handover_id?: string
          id?: string
          is_completed?: boolean
          item_type?: string
          linked_entity_id?: string | null
          notes?: string | null
          org_id?: string
          sort_order?: number
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "handover_items_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "handover_items_org_id_handover_id_fkey"
            columns: ["org_id", "handover_id"]
            isOneToOne: false
            referencedRelation: "handovers"
            referencedColumns: ["org_id", "id"]
          },
        ]
      }
      handover_signoffs: {
        Row: {
          handover_id: string
          id: string
          note: string | null
          org_id: string
          signed_at: string
          signer_membership_id: string
          signer_role: string
        }
        ComputedFields: never
        Insert: {
          handover_id: string
          id?: string
          note?: string | null
          org_id: string
          signed_at?: string
          signer_membership_id: string
          signer_role: string
        }
        Update: {
          handover_id?: string
          id?: string
          note?: string | null
          org_id?: string
          signed_at?: string
          signer_membership_id?: string
          signer_role?: string
        }
        Relationships: [
          {
            foreignKeyName: "handover_signoffs_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "handover_signoffs_org_id_handover_id_fkey"
            columns: ["org_id", "handover_id"]
            isOneToOne: false
            referencedRelation: "handovers"
            referencedColumns: ["org_id", "id"]
          },
          {
            foreignKeyName: "handover_signoffs_org_id_signer_membership_id_fkey"
            columns: ["org_id", "signer_membership_id"]
            isOneToOne: false
            referencedRelation: "org_memberships"
            referencedColumns: ["org_id", "id"]
          },
        ]
      }
      handovers: {
        Row: {
          created_at: string
          credential_pointer_guidance: string
          id: string
          incoming_membership_id: string | null
          lessons_learned: string
          org_id: string
          outgoing_membership_id: string | null
          role_title: string
          signed_off_at: string | null
          state: string
          term_label: string
          unit_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          credential_pointer_guidance?: string
          id?: string
          incoming_membership_id?: string | null
          lessons_learned?: string
          org_id: string
          outgoing_membership_id?: string | null
          role_title: string
          signed_off_at?: string | null
          state?: string
          term_label: string
          unit_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          credential_pointer_guidance?: string
          id?: string
          incoming_membership_id?: string | null
          lessons_learned?: string
          org_id?: string
          outgoing_membership_id?: string | null
          role_title?: string
          signed_off_at?: string | null
          state?: string
          term_label?: string
          unit_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "handovers_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "handovers_org_id_incoming_membership_id_fkey"
            columns: ["org_id", "incoming_membership_id"]
            isOneToOne: false
            referencedRelation: "org_memberships"
            referencedColumns: ["org_id", "id"]
          },
          {
            foreignKeyName: "handovers_org_id_outgoing_membership_id_fkey"
            columns: ["org_id", "outgoing_membership_id"]
            isOneToOne: false
            referencedRelation: "org_memberships"
            referencedColumns: ["org_id", "id"]
          },
          {
            foreignKeyName: "handovers_org_id_unit_id_fkey"
            columns: ["org_id", "unit_id"]
            isOneToOne: false
            referencedRelation: "org_units"
            referencedColumns: ["org_id", "id"]
          },
        ]
      }
      member_role_assignments: {
        Row: {
          assigned_by: string | null
          created_at: string
          id: string
          membership_id: string
          org_id: string
          role_id: string
          unit_id: string | null
        }
        ComputedFields: never
        Insert: {
          assigned_by?: string | null
          created_at?: string
          id?: string
          membership_id: string
          org_id: string
          role_id: string
          unit_id?: string | null
        }
        Update: {
          assigned_by?: string | null
          created_at?: string
          id?: string
          membership_id?: string
          org_id?: string
          role_id?: string
          unit_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "member_role_assignments_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "member_role_assignments_org_id_membership_id_fkey"
            columns: ["org_id", "membership_id"]
            isOneToOne: false
            referencedRelation: "org_memberships"
            referencedColumns: ["org_id", "id"]
          },
          {
            foreignKeyName: "member_role_assignments_org_id_role_id_fkey"
            columns: ["org_id", "role_id"]
            isOneToOne: false
            referencedRelation: "roles"
            referencedColumns: ["org_id", "id"]
          },
          {
            foreignKeyName: "member_role_assignments_org_id_unit_id_fkey"
            columns: ["org_id", "unit_id"]
            isOneToOne: false
            referencedRelation: "org_units"
            referencedColumns: ["org_id", "id"]
          },
        ]
      }
      notifications: {
        Row: {
          body: string
          created_at: string
          id: string
          link_path: string | null
          org_id: string
          read_at: string | null
          recipient_user_id: string
          title: string
        }
        ComputedFields: never
        Insert: {
          body?: string
          created_at?: string
          id?: string
          link_path?: string | null
          org_id: string
          read_at?: string | null
          recipient_user_id: string
          title: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          link_path?: string | null
          org_id?: string
          read_at?: string | null
          recipient_user_id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      org_api_tokens: {
        Row: {
          created_at: string
          id: string
          last_used_at: string | null
          name: string
          org_id: string
          revoked_at: string | null
          scopes: string[]
          token_hash: string
          token_prefix: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          last_used_at?: string | null
          name: string
          org_id: string
          revoked_at?: string | null
          scopes?: string[]
          token_hash: string
          token_prefix: string
        }
        Update: {
          created_at?: string
          id?: string
          last_used_at?: string | null
          name?: string
          org_id?: string
          revoked_at?: string | null
          scopes?: string[]
          token_hash?: string
          token_prefix?: string
        }
        Relationships: [
          {
            foreignKeyName: "org_api_tokens_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      org_invitations: {
        Row: {
          accepted_at: string | null
          created_at: string
          delivery_status: string
          email: string
          expires_at: string
          id: string
          invited_by: string | null
          last_sent_at: string | null
          org_id: string
          revoked_at: string | null
          role_id: string
          token_hash: string
          unit_id: string | null
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          created_at?: string
          delivery_status?: string
          email: string
          expires_at: string
          id?: string
          invited_by?: string | null
          last_sent_at?: string | null
          org_id: string
          revoked_at?: string | null
          role_id: string
          token_hash: string
          unit_id?: string | null
        }
        Update: {
          accepted_at?: string | null
          created_at?: string
          delivery_status?: string
          email?: string
          expires_at?: string
          id?: string
          invited_by?: string | null
          last_sent_at?: string | null
          org_id?: string
          revoked_at?: string | null
          role_id?: string
          token_hash?: string
          unit_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "org_invitations_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "org_invitations_org_id_role_id_fkey"
            columns: ["org_id", "role_id"]
            isOneToOne: false
            referencedRelation: "roles"
            referencedColumns: ["org_id", "id"]
          },
          {
            foreignKeyName: "org_invitations_org_id_unit_id_fkey"
            columns: ["org_id", "unit_id"]
            isOneToOne: false
            referencedRelation: "org_units"
            referencedColumns: ["org_id", "id"]
          },
        ]
      }
      org_memberships: {
        Row: {
          availability: Database["public"]["Enums"]["availability_status"]
          availability_note: string | null
          created_at: string
          custom_fields: NonNullable<Json>
          id: string
          joined_at: string
          left_at: string | null
          org_id: string
          status: Database["public"]["Enums"]["membership_status"]
          title: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          availability?: Database["public"]["Enums"]["availability_status"]
          availability_note?: string | null
          created_at?: string
          custom_fields?: NonNullable<Json>
          id?: string
          joined_at?: string
          left_at?: string | null
          org_id: string
          status?: Database["public"]["Enums"]["membership_status"]
          title?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          availability?: Database["public"]["Enums"]["availability_status"]
          availability_note?: string | null
          created_at?: string
          custom_fields?: NonNullable<Json>
          id?: string
          joined_at?: string
          left_at?: string | null
          org_id?: string
          status?: Database["public"]["Enums"]["membership_status"]
          title?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "org_memberships_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      org_publish_queue: {
        Row: {
          approved_by_user_id: string | null
          created_at: string
          id: string
          org_id: string
          public_payload: NonNullable<Json>
          published_at: string | null
          resource_type: string
          slug: string
          state: Database["public"]["Enums"]["publish_state"]
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          approved_by_user_id?: string | null
          created_at?: string
          id?: string
          org_id: string
          public_payload?: NonNullable<Json>
          published_at?: string | null
          resource_type: string
          slug: string
          state?: Database["public"]["Enums"]["publish_state"]
          title: string
          updated_at?: string
        }
        Update: {
          approved_by_user_id?: string | null
          created_at?: string
          id?: string
          org_id?: string
          public_payload?: NonNullable<Json>
          published_at?: string | null
          resource_type?: string
          slug?: string
          state?: Database["public"]["Enums"]["publish_state"]
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "org_publish_queue_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      org_units: {
        Row: {
          created_at: string
          description: string | null
          id: string
          is_archived: boolean
          name: string
          org_id: string
          parent_unit_id: string | null
          slug: string
          sort_order: number
          unit_type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          is_archived?: boolean
          name: string
          org_id: string
          parent_unit_id?: string | null
          slug: string
          sort_order?: number
          unit_type?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          is_archived?: boolean
          name?: string
          org_id?: string
          parent_unit_id?: string | null
          slug?: string
          sort_order?: number
          unit_type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "org_units_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "org_units_org_id_parent_unit_id_fkey"
            columns: ["org_id", "parent_unit_id"]
            isOneToOne: false
            referencedRelation: "org_units"
            referencedColumns: ["org_id", "id"]
          },
        ]
      }
      organizations: {
        Row: {
          brand_color: string
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          is_active: boolean
          logo_url: string | null
          name: string
          settings: NonNullable<Json>
          slug: string
          template_key: string
          terminology: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          brand_color?: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          is_active?: boolean
          logo_url?: string | null
          name: string
          settings?: NonNullable<Json>
          slug: string
          template_key?: string
          terminology?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          brand_color?: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          is_active?: boolean
          logo_url?: string | null
          name?: string
          settings?: NonNullable<Json>
          slug?: string
          template_key?: string
          terminology?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          bio: string | null
          created_at: string
          email: string
          full_name: string
          id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          bio?: string | null
          created_at?: string
          email: string
          full_name?: string
          id: string
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          bio?: string | null
          created_at?: string
          email?: string
          full_name?: string
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
      project_milestones: {
        Row: {
          completed_at: string | null
          created_at: string
          description: string | null
          due_at: string | null
          id: string
          org_id: string
          project_id: string
          sort_order: number
          title: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string
          description?: string | null
          due_at?: string | null
          id?: string
          org_id: string
          project_id: string
          sort_order?: number
          title: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          description?: string | null
          due_at?: string | null
          id?: string
          org_id?: string
          project_id?: string
          sort_order?: number
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_milestones_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_milestones_org_id_project_id_fkey"
            columns: ["org_id", "project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["org_id", "id"]
          },
        ]
      }
      projects: {
        Row: {
          created_at: string
          custom_fields: NonNullable<Json>
          id: string
          org_id: string
          owner_membership_id: string | null
          risk_notes: string | null
          state: string
          summary: string | null
          target_end_at: string | null
          target_start_at: string | null
          title: string
          unit_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          custom_fields?: NonNullable<Json>
          id?: string
          org_id: string
          owner_membership_id?: string | null
          risk_notes?: string | null
          state?: string
          summary?: string | null
          target_end_at?: string | null
          target_start_at?: string | null
          title: string
          unit_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          custom_fields?: NonNullable<Json>
          id?: string
          org_id?: string
          owner_membership_id?: string | null
          risk_notes?: string | null
          state?: string
          summary?: string | null
          target_end_at?: string | null
          target_start_at?: string | null
          title?: string
          unit_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "projects_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "projects_org_id_owner_membership_id_fkey"
            columns: ["org_id", "owner_membership_id"]
            isOneToOne: false
            referencedRelation: "org_memberships"
            referencedColumns: ["org_id", "id"]
          },
          {
            foreignKeyName: "projects_org_id_unit_id_fkey"
            columns: ["org_id", "unit_id"]
            isOneToOne: false
            referencedRelation: "org_units"
            referencedColumns: ["org_id", "id"]
          },
        ]
      }
      role_permissions: {
        Row: {
          created_at: string
          org_id: string
          permission_key: string
          role_id: string
          scope: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          org_id: string
          permission_key: string
          role_id: string
          scope?: string
        }
        Update: {
          created_at?: string
          org_id?: string
          permission_key?: string
          role_id?: string
          scope?: string
        }
        Relationships: [
          {
            foreignKeyName: "role_permissions_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "role_permissions_org_id_role_id_fkey"
            columns: ["org_id", "role_id"]
            isOneToOne: false
            referencedRelation: "roles"
            referencedColumns: ["org_id", "id"]
          },
        ]
      }
      roles: {
        Row: {
          created_at: string
          description: string | null
          id: string
          is_admin: boolean
          is_system: boolean
          key: string
          name: string
          org_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          is_admin?: boolean
          is_system?: boolean
          key: string
          name: string
          org_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          is_admin?: boolean
          is_system?: boolean
          key?: string
          name?: string
          org_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "roles_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      task_assignees: {
        Row: {
          assigned_at: string
          membership_id: string
          org_id: string
          task_id: string
        }
        ComputedFields: never
        Insert: {
          assigned_at?: string
          membership_id: string
          org_id: string
          task_id: string
        }
        Update: {
          assigned_at?: string
          membership_id?: string
          org_id?: string
          task_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_assignees_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_assignees_org_id_membership_id_fkey"
            columns: ["org_id", "membership_id"]
            isOneToOne: false
            referencedRelation: "org_memberships"
            referencedColumns: ["org_id", "id"]
          },
          {
            foreignKeyName: "task_assignees_org_id_task_id_fkey"
            columns: ["org_id", "task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["org_id", "id"]
          },
        ]
      }
      task_attachments: {
        Row: {
          created_at: string
          file_name: string
          id: string
          mime_type: string
          org_id: string
          size_bytes: number
          storage_path: string
          task_id: string
          uploaded_by_user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          file_name: string
          id?: string
          mime_type: string
          org_id: string
          size_bytes: number
          storage_path: string
          task_id: string
          uploaded_by_user_id?: string | null
        }
        Update: {
          created_at?: string
          file_name?: string
          id?: string
          mime_type?: string
          org_id?: string
          size_bytes?: number
          storage_path?: string
          task_id?: string
          uploaded_by_user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "task_attachments_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_attachments_org_id_task_id_fkey"
            columns: ["org_id", "task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["org_id", "id"]
          },
        ]
      }
      task_comments: {
        Row: {
          author_membership_id: string | null
          body: string
          created_at: string
          id: string
          org_id: string
          task_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_membership_id?: string | null
          body: string
          created_at?: string
          id?: string
          org_id: string
          task_id: string
          updated_at?: string
        }
        Update: {
          author_membership_id?: string | null
          body?: string
          created_at?: string
          id?: string
          org_id?: string
          task_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_comments_org_id_author_membership_id_fkey"
            columns: ["org_id", "author_membership_id"]
            isOneToOne: false
            referencedRelation: "org_memberships"
            referencedColumns: ["org_id", "id"]
          },
          {
            foreignKeyName: "task_comments_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_comments_org_id_task_id_fkey"
            columns: ["org_id", "task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["org_id", "id"]
          },
        ]
      }
      task_dependencies: {
        Row: {
          created_at: string
          depends_on_task_id: string
          org_id: string
          task_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          depends_on_task_id: string
          org_id: string
          task_id: string
        }
        Update: {
          created_at?: string
          depends_on_task_id?: string
          org_id?: string
          task_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_dependencies_org_id_depends_on_task_id_fkey"
            columns: ["org_id", "depends_on_task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["org_id", "id"]
          },
          {
            foreignKeyName: "task_dependencies_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_dependencies_org_id_task_id_fkey"
            columns: ["org_id", "task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["org_id", "id"]
          },
        ]
      }
      task_status_history: {
        Row: {
          changed_by_user_id: string | null
          created_at: string
          evidence_url: string | null
          from_status_id: string | null
          id: string
          org_id: string
          reason: string | null
          task_id: string
          to_status_id: string
        }
        ComputedFields: never
        Insert: {
          changed_by_user_id?: string | null
          created_at?: string
          evidence_url?: string | null
          from_status_id?: string | null
          id?: string
          org_id: string
          reason?: string | null
          task_id: string
          to_status_id: string
        }
        Update: {
          changed_by_user_id?: string | null
          created_at?: string
          evidence_url?: string | null
          from_status_id?: string | null
          id?: string
          org_id?: string
          reason?: string | null
          task_id?: string
          to_status_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_status_history_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_status_history_org_id_from_status_id_fkey"
            columns: ["org_id", "from_status_id"]
            isOneToOne: false
            referencedRelation: "workflow_statuses"
            referencedColumns: ["org_id", "id"]
          },
          {
            foreignKeyName: "task_status_history_org_id_task_id_fkey"
            columns: ["org_id", "task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["org_id", "id"]
          },
          {
            foreignKeyName: "task_status_history_org_id_to_status_id_fkey"
            columns: ["org_id", "to_status_id"]
            isOneToOne: false
            referencedRelation: "workflow_statuses"
            referencedColumns: ["org_id", "id"]
          },
        ]
      }
      task_subtasks: {
        Row: {
          created_at: string
          id: string
          is_done: boolean
          org_id: string
          sort_order: number
          task_id: string
          title: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_done?: boolean
          org_id: string
          sort_order?: number
          task_id: string
          title: string
        }
        Update: {
          created_at?: string
          id?: string
          is_done?: boolean
          org_id?: string
          sort_order?: number
          task_id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_subtasks_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_subtasks_org_id_task_id_fkey"
            columns: ["org_id", "task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["org_id", "id"]
          },
        ]
      }
      task_templates: {
        Row: {
          created_at: string
          description: string | null
          id: string
          items: NonNullable<Json>
          name: string
          org_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          items?: NonNullable<Json>
          name: string
          org_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          items?: NonNullable<Json>
          name?: string
          org_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_templates_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      tasks: {
        Row: {
          blocker_note: string | null
          completed_at: string | null
          created_at: string
          created_by_membership_id: string | null
          custom_fields: NonNullable<Json>
          description: string | null
          due_at: string | null
          evidence_summary: string | null
          id: string
          org_id: string
          priority: Database["public"]["Enums"]["task_priority"]
          project_id: string | null
          status_id: string
          title: string
          unit_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          blocker_note?: string | null
          completed_at?: string | null
          created_at?: string
          created_by_membership_id?: string | null
          custom_fields?: NonNullable<Json>
          description?: string | null
          due_at?: string | null
          evidence_summary?: string | null
          id?: string
          org_id: string
          priority?: Database["public"]["Enums"]["task_priority"]
          project_id?: string | null
          status_id: string
          title: string
          unit_id?: string | null
          updated_at?: string
        }
        Update: {
          blocker_note?: string | null
          completed_at?: string | null
          created_at?: string
          created_by_membership_id?: string | null
          custom_fields?: NonNullable<Json>
          description?: string | null
          due_at?: string | null
          evidence_summary?: string | null
          id?: string
          org_id?: string
          priority?: Database["public"]["Enums"]["task_priority"]
          project_id?: string | null
          status_id?: string
          title?: string
          unit_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tasks_org_id_created_by_membership_id_fkey"
            columns: ["org_id", "created_by_membership_id"]
            isOneToOne: false
            referencedRelation: "org_memberships"
            referencedColumns: ["org_id", "id"]
          },
          {
            foreignKeyName: "tasks_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_org_id_project_id_fkey"
            columns: ["org_id", "project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["org_id", "id"]
          },
          {
            foreignKeyName: "tasks_org_id_status_id_fkey"
            columns: ["org_id", "status_id"]
            isOneToOne: false
            referencedRelation: "workflow_statuses"
            referencedColumns: ["org_id", "id"]
          },
          {
            foreignKeyName: "tasks_org_id_unit_id_fkey"
            columns: ["org_id", "unit_id"]
            isOneToOne: false
            referencedRelation: "org_units"
            referencedColumns: ["org_id", "id"]
          },
        ]
      }
      workflow_statuses: {
        Row: {
          color_hex: string
          created_at: string
          id: string
          is_default: boolean
          is_terminal: boolean
          key: string
          label: string
          lifecycle: Database["public"]["Enums"]["lifecycle_category"]
          org_id: string
          requires_evidence: boolean
          requires_reason: boolean
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          color_hex?: string
          created_at?: string
          id?: string
          is_default?: boolean
          is_terminal?: boolean
          key: string
          label: string
          lifecycle: Database["public"]["Enums"]["lifecycle_category"]
          org_id: string
          requires_evidence?: boolean
          requires_reason?: boolean
          sort_order?: number
          updated_at?: string
        }
        Update: {
          color_hex?: string
          created_at?: string
          id?: string
          is_default?: boolean
          is_terminal?: boolean
          key?: string
          label?: string
          lifecycle?: Database["public"]["Enums"]["lifecycle_category"]
          org_id?: string
          requires_evidence?: boolean
          requires_reason?: boolean
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "workflow_statuses_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      accept_org_invitation: { Args: { p_token_hash: string }; Returns: string }
      bootstrap_organization: {
        Args: {
          p_brand_color?: string
          p_contribution_categories?: Json
          p_description?: string
          p_name: string
          p_roles?: Json
          p_slug: string
          p_statuses?: Json
          p_template_key?: string
          p_terminology?: Json
        }
        Returns: string
      }
      can_access_chat_channel: {
        Args: { target_channel_id: string }
        Returns: boolean
      }
      can_moderate_chat_channel: {
        Args: { target_channel_id: string }
        Returns: boolean
      }
      can_post_chat_channel: {
        Args: { target_channel_id: string }
        Returns: boolean
      }
      create_group_chat_channel: {
        Args: {
          channel_description: string
          channel_name: string
          member_membership_ids: string[]
          target_org_id: string
        }
        Returns: string
      }
      ensure_org_chat_channels: {
        Args: { target_org_id: string }
        Returns: undefined
      }
      get_my_organizations: {
        Args: Record<PropertyKey, never>
        Returns: {
          brand_color: string
          membership_id: string
          membership_status: Database["public"]["Enums"]["membership_status"]
          name: string
          org_id: string
          slug: string
          template_key: string
          title: string
        }[]
      }
      get_or_create_dm_channel: {
        Args: { other_membership_id: string; target_org_id: string }
        Returns: string
      }
      get_or_create_project_chat_channel: {
        Args: { target_org_id: string; target_project_id: string }
        Returns: string
      }
      get_org_chat_total_unread: {
        Args: { target_org_id: string }
        Returns: number
      }
      get_org_chat_unread_counts: {
        Args: { target_org_id: string }
        Returns: {
          channel_id: string
          unread_count: number
        }[]
      }
      get_org_invitation_preview: {
        Args: { p_token_hash: string }
        Returns: {
          brand_color: string
          expires_at: string
          invited_email: string
          org_name: string
          org_slug: string
          role_name: string
          status: string
          unit_name: string
        }[]
      }
      get_published_public_items: {
        Args: {
          p_org_slug: string
          p_resource_type: string
          p_token_hash: string
        }
        Returns: {
          id: string
          public_payload: Json
          published_at: string
          resource_type: string
          slug: string
          title: string
        }[]
      }
      has_org_permission: {
        Args: {
          perm_key: string
          target_org_id: string
          target_unit_id?: string
        }
        Returns: boolean
      }
      is_org_member: { Args: { target_org_id: string }; Returns: boolean }
      is_unit_member: {
        Args: { target_org_id: string; target_unit_id: string }
        Returns: boolean
      }
      search_authorized_documents: {
        Args: {
          max_results?: number
          search_query: string
          target_org_id: string
        }
        Returns: {
          doc_type: string
          id: string
          rank: number
          title: string
          unit_id: string
          updated_at: string
          visibility: Database["public"]["Enums"]["content_visibility"]
        }[]
      }
      verify_contribution_token: {
        Args: { p_token: string }
        Returns: {
          category_name: string
          hours_contributed: number
          member_name: string
          occurred_on: string
          org_name: string
          org_slug: string
          summary: string
          title: string
          verified_at: string
        }[]
      }
      verify_public_api_token: {
        Args: { p_org_slug: string; p_token_hash: string }
        Returns: boolean
      }
    }
    Enums: {
      availability_status:
        | "available"
        | "balanced"
        | "stretched"
        | "unavailable"
      chat_channel_kind:
        | "org_general"
        | "org_announcements"
        | "unit"
        | "project"
        | "group"
        | "dm"
      content_visibility:
        | "public_publishable"
        | "org_members"
        | "unit_members"
        | "restricted_roles"
      event_state: "draft" | "planned" | "open" | "completed" | "cancelled"
      lifecycle_category:
        | "backlog"
        | "assigned"
        | "accepted"
        | "in_progress"
        | "blocked"
        | "under_review"
        | "revision_required"
        | "completed"
        | "cancelled"
      membership_status: "invited" | "active" | "alumni" | "suspended"
      publish_state: "draft" | "approved" | "published" | "unpublished"
      task_priority: "critical" | "high" | "medium" | "low"
      verification_status: "draft" | "pending" | "verified" | "rejected"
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
      availability_status: [
        "available",
        "balanced",
        "stretched",
        "unavailable",
      ],
      chat_channel_kind: [
        "org_general",
        "org_announcements",
        "unit",
        "project",
        "group",
        "dm",
      ],
      content_visibility: [
        "public_publishable",
        "org_members",
        "unit_members",
        "restricted_roles",
      ],
      event_state: ["draft", "planned", "open", "completed", "cancelled"],
      lifecycle_category: [
        "backlog",
        "assigned",
        "accepted",
        "in_progress",
        "blocked",
        "under_review",
        "revision_required",
        "completed",
        "cancelled",
      ],
      membership_status: ["invited", "active", "alumni", "suspended"],
      publish_state: ["draft", "approved", "published", "unpublished"],
      task_priority: ["critical", "high", "medium", "low"],
      verification_status: ["draft", "pending", "verified", "rejected"],
    },
  },
} as const
