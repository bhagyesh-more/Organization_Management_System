# RBAC & Permission Matrix

Permissions are **key-based and configurable per organization**. Organizations can create, rename, or clone roles to match their governance structure without code changes.

## Canonical Permission Keys

| Key | Description |
|---|---|
| `org.manage` | Update workspace settings, branding, terminology, and custom fields |
| `org.export` | Export full organization snapshot archive |
| `unit.manage` | Create, rename, archive, and nest units (committees / teams / chapters) |
| `member.read` | View internal member directory (respects visibility settings) |
| `member.invite` | Invite new members and resend/revoke invitations |
| `member.manage` | Update member lifecycle status, archive/alumni transition, assign roles |
| `role.manage` | Create/edit custom roles and permission assignments |
| `workflow.manage` | Configure status workflows, evidence gates, and task templates |
| `project.read` | View projects within authorized scope |
| `project.manage` | Create/edit projects, milestones, and deliverables |
| `task.create` | Create tasks under projects, units, or general operations |
| `task.assign` | Assign/reassign tasks to members or units |
| `task.update_own` | Update progress, comments, and evidence on assigned tasks |
| `task.review` | Approve or request revisions on tasks under review |
| `doc.read` | View authorized documents, meeting minutes, and decisions |
| `doc.write` | Create/edit documents and meeting minutes |
| `doc.read_restricted` | View `restricted_roles` documents |
| `decision.approve` | Officially approve or supersede recorded decisions |
| `contribution.submit` | Submit personal contribution entries |
| `contribution.verify` | Verify or reject submitted member contribution entries |
| `handover.manage` | Create/edit leadership handover records and checklists |
| `handover.signoff` | Officially sign off completed handovers |
| `report.read` | View organization dashboards, workload views, and summaries |
| `publish.approve` | Approve records for the external public publishing API |
| `audit.read` | Inspect append-only administrative audit logs |

## Default Preset Roles (Configurable Example — *Student Branch / Club Template*)

| Permission | Owner / Admin | Org Leader (e.g., Chair/Secretary) | Unit Lead (e.g., Committee Head) | Core Member | Member | Guest / Observer |
|---|:---:|:---:|:---:|:---:|:---:|:---:|
| `org.manage` / `role.manage` / `org.export` | ✓ | — | — | — | — | — |
| `unit.manage` / `workflow.manage` | ✓ | ✓ | — | — | — | — |
| `member.read` | ✓ | ✓ | ✓ | ✓ | ✓ | Limited |
| `member.invite` / `member.manage` | ✓ | ✓ | — | — | — | — |
| `project.read` / `task.update_own` | ✓ | ✓ | ✓ | ✓ | ✓ | Read only |
| `project.manage` | ✓ | ✓ | Unit | — | — | — |
| `task.create` / `task.assign` / `task.review` | ✓ | ✓ | Unit | Create | — | — |
| `doc.read` | ✓ | ✓ | ✓ | ✓ | Org-wide | Explicit |
| `doc.write` | ✓ | ✓ | Unit | Unit | — | — |
| `doc.read_restricted` | ✓ | ✓ | — | — | — | — |
| `decision.approve` | ✓ | ✓ | — | — | — | — |
| `contribution.submit` | ✓ | ✓ | ✓ | ✓ | ✓ | — |
| `contribution.verify` | ✓ | ✓ | Unit | — | — | — |
| `handover.manage` / `handover.signoff` | ✓ | ✓ | Unit | — | — | — |
| `report.read` | ✓ | ✓ | Unit | — | — | — |
| `publish.approve` | ✓ | ✓ | — | — | — | — |
| `audit.read` | ✓ | ✓ | — | — | — | — |

> **Note:** Unit-scoped permissions apply only to the units where the member holds that role assignment. Exact pilot roles for MMIT IEEE Student Branch will be finalized using [mmit-ieee-discovery.md](mmit-ieee-discovery.md).
