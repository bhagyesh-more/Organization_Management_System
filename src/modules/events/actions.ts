"use server";

import crypto from "crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { loadOrgWorkspace } from "@/modules/organizations/context";

export interface EventActionState {
  error?: string;
  success?: string;
}

const createEventSchema = z.object({
  orgSlug: z.string().min(1),
  title: z.string().trim().min(2).max(160),
  description: z.string().max(4000).default(""),
  location: z.string().trim().max(160).optional(),
  startsAt: z.string().min(10),
  capacity: z.string().optional().or(z.literal("")),
  unitId: z.string().uuid().optional().or(z.literal("")),
  projectId: z.string().uuid().optional().or(z.literal("")),
});

const registerSchema = z.object({
  orgSlug: z.string().min(1),
  eventId: z.string().uuid(),
  attendeeName: z.string().trim().min(1).max(120),
  attendeeEmail: z.string().trim().email(),
});

const feedbackSchema = z.object({
  orgSlug: z.string().min(1),
  eventId: z.string().uuid(),
  rating: z.coerce.number().int().min(1).max(5),
  comments: z.string().trim().max(2000).default(""),
});

export async function createEventAction(
  _prev: EventActionState,
  formData: FormData
): Promise<EventActionState> {
  const parsed = createEventSchema.safeParse({
    orgSlug: formData.get("orgSlug"),
    title: formData.get("title"),
    description: formData.get("description") || "",
    location: formData.get("location") || undefined,
    startsAt: formData.get("startsAt"),
    capacity: formData.get("capacity") || "",
    unitId: formData.get("unitId") || "",
    projectId: formData.get("projectId") || "",
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid event details." };
  }

  const ctx = await loadOrgWorkspace(parsed.data.orgSlug);
  if (!ctx) return { error: "Workspace not found or unauthorized." };

  const capacityNum = parsed.data.capacity ? Number(parsed.data.capacity) : null;
  if (capacityNum !== null && (!Number.isInteger(capacityNum) || capacityNum < 1)) {
    return { error: "Capacity must be a positive whole number." };
  }

  const { error } = await ctx.supabase.from("events").insert({
    org_id: ctx.org.id,
    title: parsed.data.title,
    description: parsed.data.description,
    location: parsed.data.location ?? null,
    starts_at: new Date(parsed.data.startsAt).toISOString(),
    capacity: capacityNum,
    unit_id: parsed.data.unitId || null,
    project_id: parsed.data.projectId || null,
    created_by_membership_id: ctx.membership.id,
    state: "open",
  });

  if (error) return { error: error.message };

  await ctx.supabase.from("audit_logs").insert({
    org_id: ctx.org.id,
    actor_user_id: ctx.user.id,
    action: "event.created",
    entity_type: "event",
    metadata: { title: parsed.data.title },
  });

  revalidatePath(`/org/${ctx.org.slug}/events`);
  return { success: "Event created." };
}

export async function registerEventAttendeeAction(
  _prev: EventActionState,
  formData: FormData
): Promise<EventActionState> {
  const parsed = registerSchema.safeParse({
    orgSlug: formData.get("orgSlug"),
    eventId: formData.get("eventId"),
    attendeeName: formData.get("attendeeName"),
    attendeeEmail: formData.get("attendeeEmail"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid registration details." };
  }

  const ctx = await loadOrgWorkspace(parsed.data.orgSlug);
  if (!ctx) return { error: "Workspace not found or unauthorized." };

  const { error } = await ctx.supabase.from("event_registrations").insert({
    org_id: ctx.org.id,
    event_id: parsed.data.eventId,
    membership_id: ctx.membership.id,
    attendee_name: parsed.data.attendeeName,
    attendee_email: parsed.data.attendeeEmail.toLowerCase(),
  });

  if (error) {
    if (error.message.includes("duplicate key")) {
      return { error: "That email is already registered for this event." };
    }
    return { error: error.message };
  }

  revalidatePath(`/org/${ctx.org.slug}/events/${parsed.data.eventId}`);
  return { success: "Attendee registered." };
}

export async function toggleEventCheckInAction(formData: FormData) {
  const orgSlug = String(formData.get("orgSlug") ?? "");
  const eventId = String(formData.get("eventId") ?? "");
  const registrationId = String(formData.get("registrationId") ?? "");
  const checkIn = formData.get("nextCheckedIn") === "true";
  if (!orgSlug || !eventId || !registrationId) return;

  const ctx = await loadOrgWorkspace(orgSlug);
  if (!ctx) return;

  await ctx.supabase
    .from("event_registrations")
    .update({ checked_in_at: checkIn ? new Date().toISOString() : null })
    .eq("org_id", ctx.org.id)
    .eq("id", registrationId);

  revalidatePath(`/org/${ctx.org.slug}/events/${eventId}`);
}

export async function submitEventFeedbackAction(
  _prev: EventActionState,
  formData: FormData
): Promise<EventActionState> {
  const parsed = feedbackSchema.safeParse({
    orgSlug: formData.get("orgSlug"),
    eventId: formData.get("eventId"),
    rating: formData.get("rating"),
    comments: formData.get("comments") || "",
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid feedback." };
  }

  const ctx = await loadOrgWorkspace(parsed.data.orgSlug);
  if (!ctx) return { error: "Workspace not found or unauthorized." };

  const { error } = await ctx.supabase.from("event_feedback").insert({
    org_id: ctx.org.id,
    event_id: parsed.data.eventId,
    membership_id: ctx.membership.id,
    rating: parsed.data.rating,
    comments: parsed.data.comments,
  });

  if (error) return { error: error.message };

  revalidatePath(`/org/${ctx.org.slug}/events/${parsed.data.eventId}`);
  return { success: "Feedback recorded." };
}

export async function issueEventCertificateAction(formData: FormData) {
  const orgSlug = String(formData.get("orgSlug") ?? "");
  const eventId = String(formData.get("eventId") ?? "");
  const registrationId = String(formData.get("registrationId") ?? "");
  const recipientName = String(formData.get("recipientName") ?? "").trim();
  if (!orgSlug || !eventId || !registrationId || !recipientName) return;

  const ctx = await loadOrgWorkspace(orgSlug);
  if (!ctx) return;

  const code = `CERT-${crypto.randomBytes(6).toString("hex").toUpperCase()}`;
  await ctx.supabase.from("event_certificates").insert({
    org_id: ctx.org.id,
    event_id: eventId,
    registration_id: registrationId,
    recipient_name: recipientName,
    certificate_code: code,
    issued_by_user_id: ctx.user.id,
  });

  revalidatePath(`/org/${ctx.org.slug}/events/${eventId}`);
}

export async function stageEventToPublicAction(formData: FormData) {
  const orgSlug = String(formData.get("orgSlug") ?? "");
  const eventId = String(formData.get("eventId") ?? "");
  if (!orgSlug || !eventId) return;

  const ctx = await loadOrgWorkspace(orgSlug);
  if (!ctx) return;

  const { data: ev } = await ctx.supabase
    .from("events")
    .select("id, title, description, location, starts_at")
    .eq("org_id", ctx.org.id)
    .eq("id", eventId)
    .maybeSingle();

  if (!ev) return;

  const slug = `${ev.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 50)}-${ev.id.slice(0, 4)}`;
  await ctx.supabase.from("org_publish_queue").insert({
    org_id: ctx.org.id,
    resource_type: "event",
    slug,
    title: ev.title,
    state: "draft",
    public_payload: {
      summary: ev.description,
      location: ev.location,
      startsAt: ev.starts_at,
    },
  });

  revalidatePath(`/org/${ctx.org.slug}/publishing`);
}
