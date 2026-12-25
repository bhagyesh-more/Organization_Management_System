import { notFound } from "next/navigation";
import { loadOrgWorkspace } from "@/modules/organizations/context";
import {
  HandoverCreateForm,
  HandoverSignOffButton,
} from "@/components/oms/handover-client";
import { toggleHandoverItemAction } from "@/modules/work/detail-actions";
import { CheckSquare, Square } from "lucide-react";

export default async function HandoversPage({
  params,
}: {
  params: Promise<{ orgSlug: string }>;
}) {
  const { orgSlug } = await params;
  const ctx = await loadOrgWorkspace(orgSlug);
  if (!ctx) notFound();

  const [{ data: handovers }, { data: items }, { data: signoffs }] = await Promise.all([
    ctx.supabase
      .from("handovers")
      .select("id, role_title, term_label, state, lessons_learned, credential_pointer_guidance, created_at")
      .eq("org_id", ctx.org.id)
      .order("created_at", { ascending: false }),
    ctx.supabase
      .from("handover_items")
      .select("id, handover_id, title, is_completed, sort_order")
      .eq("org_id", ctx.org.id)
      .order("sort_order", { ascending: true }),
    ctx.supabase
      .from("handover_signoffs")
      .select("id, handover_id, signer_role, note, signed_at")
      .eq("org_id", ctx.org.id)
      .order("signed_at", { ascending: true }),
  ]);

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">
          Transition Continuity
        </p>
        <h1 className="mt-1 text-2xl font-bold text-slate-900">Leadership Handovers</h1>
        <p className="mt-1 text-sm text-slate-600">
          Structured transition records with checklist items and explicit sign-off — zero passwords stored.
        </p>
      </header>

      <HandoverCreateForm
        orgSlug={ctx.org.slug}
        unitLabel={ctx.terminology.unitSingular}
        units={ctx.units.map((u) => ({ id: u.id, name: u.name }))}
      />

      <section className="space-y-3">
        {(handovers ?? []).length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
            No handover records visible yet.
          </div>
        ) : (
          (handovers ?? []).map((handover) => (
            <article key={handover.id} className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    {handover.role_title}
                  </h2>
                  <p className="text-xs text-slate-500">Term: {handover.term_label}</p>
                </div>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium capitalize text-slate-700">
                  {handover.state.replace("_", " ")}
                </span>
              </div>
              {handover.lessons_learned ? (
                <p className="mt-3 text-sm text-slate-700">{handover.lessons_learned}</p>
              ) : null}
              {handover.credential_pointer_guidance ? (
                <p className="mt-2 rounded-lg bg-slate-50 p-2.5 text-xs text-slate-600">
                  <strong className="text-slate-800">Credential pointer:</strong>{" "}
                  {handover.credential_pointer_guidance}
                </p>
              ) : null}

              <div className="mt-4 space-y-1.5 border-t border-slate-100 pt-3">
                <p className="text-xs font-semibold text-slate-700">Checklist</p>
                {(items ?? [])
                  .filter((it) => it.handover_id === handover.id)
                  .map((it) => (
                    <form key={it.id} action={toggleHandoverItemAction} className="flex items-center gap-2">
                      <input type="hidden" name="orgSlug" value={ctx.org.slug} />
                      <input type="hidden" name="itemId" value={it.id} />
                      <input
                        type="hidden"
                        name="nextCompleted"
                        value={it.is_completed ? "false" : "true"}
                      />
                      <button
                        type="submit"
                        className="flex items-center gap-2 text-left text-xs text-slate-800 hover:text-blue-700"
                      >
                        {it.is_completed ? (
                          <CheckSquare className="h-4 w-4 shrink-0 text-emerald-600" />
                        ) : (
                          <Square className="h-4 w-4 shrink-0 text-slate-400" />
                        )}
                        <span className={it.is_completed ? "line-through text-slate-400" : ""}>
                          {it.title}
                        </span>
                      </button>
                    </form>
                  ))}
              </div>

              {(signoffs ?? []).filter((s) => s.handover_id === handover.id).length > 0 ? (
                <div className="mt-3 flex flex-wrap gap-2">
                  {(signoffs ?? [])
                    .filter((s) => s.handover_id === handover.id)
                    .map((s) => (
                      <span
                        key={s.id}
                        className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium capitalize text-emerald-800"
                      >
                        Signed: {s.signer_role}
                      </span>
                    ))}
                </div>
              ) : null}

              {handover.state !== "signed_off" ? (
                <HandoverSignOffButton orgSlug={ctx.org.slug} handoverId={handover.id} />
              ) : null}
            </article>
          ))
        )}
      </section>
    </div>
  );
}
