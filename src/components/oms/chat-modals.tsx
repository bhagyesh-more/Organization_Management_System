"use client";

import { useState } from "react";
import { Loader2, Plus, Trash2, X } from "lucide-react";
import type { ChatMemberOption, ChatMessageView } from "@/modules/chat/helpers";

function ModalFrame({
  title,
  subtitle,
  onClose,
  children,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-slate-900">{title}</h3>
            {subtitle ? <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p> : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <div className="mt-4">{children}</div>
      </div>
    </div>
  );
}

export function NewDmModal({
  members,
  currentUserId,
  onStartDm,
  onClose,
}: {
  members: ChatMemberOption[];
  currentUserId: string;
  onStartDm: (membershipId: string) => Promise<void>;
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const candidates = members.filter((m) => {
    if (m.userId === currentUserId) return false;
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return m.name.toLowerCase().includes(q) || m.email.toLowerCase().includes(q);
  });

  return (
    <ModalFrame
      title="New direct message"
      subtitle="Strictly private 1-on-1 chat enforced by database RLS — even managers cannot read others' DMs."
      onClose={onClose}
    >
      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search members by name or email..."
        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
      />
      <div className="mt-3 max-h-64 divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200">
        {candidates.length === 0 ? (
          <p className="p-4 text-center text-xs text-slate-500">
            No other active members found. Invite teammates from Members first.
          </p>
        ) : (
          candidates.map((m) => (
            <button
              key={m.membershipId}
              type="button"
              disabled={busyId !== null}
              onClick={async () => {
                setBusyId(m.membershipId);
                await onStartDm(m.membershipId);
                setBusyId(null);
              }}
              className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left hover:bg-slate-50 disabled:opacity-60"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-slate-900">{m.name}</p>
                <p className="truncate text-xs text-slate-500">
                  {m.title ? `${m.title} · ` : ""}
                  {m.email}
                </p>
              </div>
              {busyId === m.membershipId ? (
                <Loader2 className="h-4 w-4 shrink-0 animate-spin text-blue-600" />
              ) : (
                <span className="shrink-0 text-xs font-medium text-blue-700">Message</span>
              )}
            </button>
          ))
        )}
      </div>
    </ModalFrame>
  );
}

export function NewGroupModal({
  members,
  currentUserId,
  onCreate,
  onClose,
}: {
  members: ChatMemberOption[];
  currentUserId: string;
  onCreate: (input: { name: string; description: string; memberIds: string[] }) => Promise<string | null>;
  onClose: () => void;
}) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const others = members.filter((m) => m.userId !== currentUserId);

  function toggleMember(membershipId: string) {
    setSelected((prev) =>
      prev.includes(membershipId) ? prev.filter((id) => id !== membershipId) : [...prev, membershipId]
    );
  }

  return (
    <ModalFrame
      title="Create private group chat"
      subtitle="Only invited members can view or send messages in this group."
      onClose={onClose}
    >
      <form
        className="space-y-3"
        onSubmit={async (e) => {
          e.preventDefault();
          setError(null);
          setBusy(true);
          const err = await onCreate({ name, description, memberIds: selected });
          setBusy(false);
          if (err) setError(err);
        }}
      >
        <div>
          <label className="text-xs font-medium text-slate-700">Group name</label>
          <input
            required
            minLength={2}
            maxLength={80}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Annual Fest Core"
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
          />
        </div>
        <div>
          <label className="text-xs font-medium text-slate-700">Description (optional)</label>
          <input
            maxLength={300}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Purpose of this group"
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
          />
        </div>
        <div>
          <label className="text-xs font-medium text-slate-700">
            Invite members ({selected.length} selected)
          </label>
          <div className="mt-1 max-h-40 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200">
            {others.length === 0 ? (
              <p className="p-3 text-xs text-slate-500">You are currently the only active member.</p>
            ) : (
              others.map((m) => (
                <label
                  key={m.membershipId}
                  className="flex cursor-pointer items-center gap-2.5 px-3 py-2 text-xs hover:bg-slate-50"
                >
                  <input
                    type="checkbox"
                    checked={selected.includes(m.membershipId)}
                    onChange={() => toggleMember(m.membershipId)}
                    className="h-4 w-4 rounded border-slate-300 text-blue-600"
                  />
                  <span className="truncate font-medium text-slate-800">{m.name}</span>
                  <span className="truncate text-slate-500">{m.email}</span>
                </label>
              ))
            )}
          </div>
        </div>
        {error ? <p className="text-xs text-red-700">{error}</p> : null}
        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={busy}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-60"
          >
            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
            Create group
          </button>
        </div>
      </form>
    </ModalFrame>
  );
}

export function ProjectChannelModal({
  projects,
  onOpenProject,
  onClose,
}: {
  projects: Array<{ id: string; title: string }>;
  onOpenProject: (projectId: string) => Promise<void>;
  onClose: () => void;
}) {
  const [busyId, setBusyId] = useState<string | null>(null);
  return (
    <ModalFrame
      title="Open project channel"
      subtitle="Link a dedicated discussion channel to any project or event initiative."
      onClose={onClose}
    >
      <div className="max-h-64 divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200">
        {projects.length === 0 ? (
          <p className="p-4 text-center text-xs text-slate-500">
            No projects created yet. Create a project first.
          </p>
        ) : (
          projects.map((p) => (
            <button
              key={p.id}
              type="button"
              disabled={busyId !== null}
              onClick={async () => {
                setBusyId(p.id);
                await onOpenProject(p.id);
                setBusyId(null);
              }}
              className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left hover:bg-slate-50"
            >
              <span className="truncate text-sm font-medium text-slate-900">{p.title}</span>
              {busyId === p.id ? (
                <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
              ) : (
                <span className="text-xs font-medium text-blue-700">Open</span>
              )}
            </button>
          ))
        )}
      </div>
    </ModalFrame>
  );
}

export function AddGroupMembersModal({
  members,
  currentMemberUserIds = [],
  currentUserId,
  onAdd,
  onRemove,
  onClose,
}: {
  members: ChatMemberOption[];
  currentMemberUserIds?: string[];
  currentUserId: string;
  onAdd: (memberIds: string[]) => Promise<string | null>;
  onRemove: (userId: string) => Promise<string | null>;
  onClose: () => void;
}) {
  const [selected, setSelected] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [removingUserId, setRemovingUserId] = useState<string | null>(null);

  const memberSet = new Set(currentMemberUserIds);
  const currentMembers = members.filter((m) => memberSet.has(m.userId));
  const candidates = members.filter((m) => m.userId !== currentUserId && !memberSet.has(m.userId));

  return (
    <ModalFrame title="Manage group members" onClose={onClose}>
      {currentMembers.length > 0 ? (
        <div className="mb-4">
          <p className="mb-1.5 text-xs font-semibold text-slate-700">
            Current members ({currentMembers.length})
          </p>
          <div className="max-h-40 divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200">
            {currentMembers.map((m) => (
              <div
                key={m.userId}
                className="flex items-center justify-between gap-2 px-3 py-2 text-xs"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium text-slate-800">
                    {m.name} {m.userId === currentUserId ? "(you)" : ""}
                  </p>
                  <p className="truncate text-[11px] text-slate-500">{m.email}</p>
                </div>
                {m.userId !== currentUserId ? (
                  <button
                    type="button"
                    disabled={removingUserId !== null}
                    onClick={async () => {
                      setError(null);
                      setRemovingUserId(m.userId);
                      const err = await onRemove(m.userId);
                      setRemovingUserId(null);
                      if (err) setError(err);
                    }}
                    className="inline-flex shrink-0 items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-600 hover:border-red-200 hover:bg-red-50 hover:text-red-700 disabled:opacity-50"
                  >
                    {removingUserId === m.userId ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <Trash2 className="h-3 w-3" />
                    )}
                    Remove
                  </button>
                ) : null}
              </div>
            ))}
          </div>
        </div>
      ) : null}

      <p className="mb-1.5 text-xs font-semibold text-slate-700">Add members</p>
      <div className="max-h-44 divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200">
        {candidates.length === 0 ? (
          <p className="p-4 text-center text-xs text-slate-500">
            All active members are already in this group.
          </p>
        ) : (
          candidates.map((m) => (
            <label
              key={m.membershipId}
              className="flex cursor-pointer items-center gap-2.5 px-3 py-2 text-xs hover:bg-slate-50"
            >
              <input
                type="checkbox"
                checked={selected.includes(m.membershipId)}
                onChange={() =>
                  setSelected((prev) =>
                    prev.includes(m.membershipId)
                      ? prev.filter((id) => id !== m.membershipId)
                      : [...prev, m.membershipId]
                  )
                }
                className="h-4 w-4 rounded border-slate-300 text-blue-600"
              />
              <span className="truncate font-medium text-slate-800">{m.name}</span>
              <span className="truncate text-slate-500">{m.email}</span>
            </label>
          ))
        )}
      </div>
      {error ? <p className="mt-2 text-xs text-red-700">{error}</p> : null}
      <div className="mt-3 flex justify-end gap-2">
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
        >
          Close
        </button>
        {candidates.length > 0 ? (
          <button
            type="button"
            disabled={busy || selected.length === 0}
            onClick={async () => {
              setError(null);
              setBusy(true);
              const err = await onAdd(selected);
              setBusy(false);
              if (err) setError(err);
            }}
            className="rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-60"
          >
            Add selected
          </button>
        ) : null}
      </div>
    </ModalFrame>
  );
}

export function NewPollModal({
  onCreate,
  onClose,
}: {
  onCreate: (input: { question: string; options: string[]; allowMultiple: boolean }) => Promise<string | null>;
  onClose: () => void;
}) {
  const [question, setQuestion] = useState("");
  const [options, setOptions] = useState(["", ""]);
  const [allowMultiple, setAllowMultiple] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  return (
    <ModalFrame
      title="Create channel poll"
      subtitle="Gather quick votes for dates, venues, or decisions right inside the thread."
      onClose={onClose}
    >
      <form
        className="space-y-3"
        onSubmit={async (e) => {
          e.preventDefault();
          const cleaned = options.map((o) => o.trim()).filter(Boolean);
          if (cleaned.length < 2) {
            setError("Provide at least 2 non-empty options.");
            return;
          }
          setError(null);
          setBusy(true);
          const err = await onCreate({ question: question.trim(), options: cleaned, allowMultiple });
          setBusy(false);
          if (err) setError(err);
        }}
      >
        <div>
          <label className="text-xs font-medium text-slate-700">Question</label>
          <input
            required
            minLength={2}
            maxLength={240}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="When should we host the next workshop?"
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
          />
        </div>
        <div className="space-y-2">
          <label className="text-xs font-medium text-slate-700">Options</label>
          {options.map((opt, idx) => (
            <div key={idx} className="flex items-center gap-2">
              <input
                value={opt}
                maxLength={100}
                onChange={(e) =>
                  setOptions((prev) => prev.map((item, i) => (i === idx ? e.target.value : item)))
                }
                placeholder={`Option ${idx + 1}`}
                className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm outline-none focus:border-blue-600"
              />
              {options.length > 2 ? (
                <button
                  type="button"
                  onClick={() => setOptions((prev) => prev.filter((_, i) => i !== idx))}
                  aria-label="Remove option"
                  className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-700"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              ) : null}
            </div>
          ))}
          {options.length < 8 ? (
            <button
              type="button"
              onClick={() => setOptions((prev) => [...prev, ""])}
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline"
            >
              <Plus className="h-3.5 w-3.5" />
              Add option
            </button>
          ) : null}
        </div>
        <label className="flex items-center gap-2 text-xs text-slate-700">
          <input
            type="checkbox"
            checked={allowMultiple}
            onChange={(e) => setAllowMultiple(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-blue-600"
          />
          Allow members to select multiple options
        </label>
        {error ? <p className="text-xs text-red-700">{error}</p> : null}
        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={busy}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-60"
          >
            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
            Post poll
          </button>
        </div>
      </form>
    </ModalFrame>
  );
}

export function ConvertToTaskModal({
  message,
  members,
  canAssign,
  onConvert,
  onClose,
}: {
  message: ChatMessageView;
  members: ChatMemberOption[];
  canAssign: boolean;
  onConvert: (input: {
    title: string;
    assigneeMembershipId: string | null;
    dueDate: string | null;
    priority: "critical" | "high" | "medium" | "low";
  }) => Promise<string | null>;
  onClose: () => void;
}) {
  const [title, setTitle] = useState(message.body.replace(/\s+/g, " ").trim().slice(0, 120));
  const [assigneeId, setAssigneeId] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [priority, setPriority] = useState<"critical" | "high" | "medium" | "low">("medium");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  return (
    <ModalFrame
      title="Turn message into task"
      subtitle="Creates a tracked task linked back to this conversation."
      onClose={onClose}
    >
      <form
        className="space-y-3"
        onSubmit={async (e) => {
          e.preventDefault();
          setError(null);
          setBusy(true);
          const err = await onConvert({
            title,
            assigneeMembershipId: assigneeId || null,
            dueDate: dueDate || null,
            priority,
          });
          setBusy(false);
          if (err) setError(err);
        }}
      >
        <div>
          <label className="text-xs font-medium text-slate-700">Task title</label>
          <input
            required
            minLength={2}
            maxLength={180}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs font-medium text-slate-700">Priority</label>
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as typeof priority)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm outline-none focus:border-blue-600"
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="critical">Critical</option>
            </select>
          </div>
          <div>
            <label className="text-xs font-medium text-slate-700">Due date</label>
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm outline-none focus:border-blue-600"
            />
          </div>
        </div>
        {canAssign ? (
          <div>
            <label className="text-xs font-medium text-slate-700">Assign to (optional)</label>
            <select
              value={assigneeId}
              onChange={(e) => setAssigneeId(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm outline-none focus:border-blue-600"
            >
              <option value="">Unassigned</option>
              {members.map((m) => (
                <option key={m.membershipId} value={m.membershipId}>
                  {m.name} {m.title ? `(${m.title})` : ""}
                </option>
              ))}
            </select>
          </div>
        ) : null}
        {error ? <p className="text-xs text-red-700">{error}</p> : null}
        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={busy}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-60"
          >
            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
            Create task
          </button>
        </div>
      </form>
    </ModalFrame>
  );
}

export function SaveToMemoryModal({
  message,
  onSave,
  onClose,
}: {
  message: ChatMessageView;
  onSave: (input: {
    title: string;
    docType: "minutes" | "policy" | "report" | "runbook" | "event_doc" | "handover_note" | "note";
  }) => Promise<string | null>;
  onClose: () => void;
}) {
  const [title, setTitle] = useState(
    message.body.replace(/\s+/g, " ").trim().slice(0, 80) || "Saved chat decision"
  );
  const [docType, setDocType] = useState<
    "minutes" | "policy" | "report" | "runbook" | "event_doc" | "handover_note" | "note"
  >("note");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  return (
    <ModalFrame
      title="Save message to Memory"
      subtitle="Archives this decision or note in the searchable organization knowledge base."
      onClose={onClose}
    >
      <form
        className="space-y-3"
        onSubmit={async (e) => {
          e.preventDefault();
          setError(null);
          setBusy(true);
          const err = await onSave({ title, docType });
          setBusy(false);
          if (err) setError(err);
        }}
      >
        <div>
          <label className="text-xs font-medium text-slate-700">Document title</label>
          <input
            required
            minLength={2}
            maxLength={180}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
          />
        </div>
        <div>
          <label className="text-xs font-medium text-slate-700">Document type</label>
          <select
            value={docType}
            onChange={(e) => setDocType(e.target.value as typeof docType)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm outline-none focus:border-blue-600"
          >
            <option value="note">Note</option>
            <option value="minutes">Meeting Minutes</option>
            <option value="policy">Policy</option>
            <option value="event_doc">Event Doc</option>
            <option value="handover_note">Handover Note</option>
            <option value="runbook">Runbook / SOP</option>
            <option value="report">Report</option>
          </select>
        </div>
        {error ? <p className="text-xs text-red-700">{error}</p> : null}
        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={busy}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-60"
          >
            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
            Save to Memory
          </button>
        </div>
      </form>
    </ModalFrame>
  );
}
