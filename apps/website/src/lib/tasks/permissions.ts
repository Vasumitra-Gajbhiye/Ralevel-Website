/**
 * Who can do what in /tasks. Pure functions, shared by the API and the UI.
 *
 * - Inbox lists are private to their owner, who can do everything in them.
 * - Department lists: every member can view and add tasks; heads (and admins)
 *   manage lists, sections and every task. Members edit, move and delete the
 *   tasks they added, until a head puts a star reward on one. The assignee of a
 *   task can complete it, comment, and add or tick off subtasks.
 * - Assigning: heads within their department, admins anyone; members only
 *   themselves, and only on their own tasks that aren't someone else's.
 * - Claimable tasks: any member can take one while it has no assignee.
 * - Tasks with a star reward are reviewed: the assignee submits, and a head
 *   other than the assignee (or an admin) approves, which awards the stars.
 */
import { isAdmin, isStaff, type Role } from "@/lib/roles";
import { isHeadOf, isMemberRoleSet } from "./departments";

export type TasksActor = { id: string; roles: Role[] };

export type ListScope = {
  kind: "inbox" | "department";
  departmentKey: string | null;
  ownerId: string | null;
};

export type SubmissionState = "submitted" | "changes_requested" | "approved";

export type TaskScope = ListScope & {
  assigneeId: string | null;
  createdBy?: string | null;
  /** Set for subtasks: the parent task's assignee. */
  parentAssigneeId?: string | null;
  isSubtask?: boolean;
  completed?: boolean;
  claimable?: boolean;
  stars?: number;
  submissionState?: SubmissionState | null;
};

const isInbox = (scope: ListScope) => scope.kind === "inbox";

export function canViewList(actor: TasksActor, scope: ListScope): boolean {
  if (!isStaff(actor.roles)) return false;
  if (isInbox(scope)) return scope.ownerId === actor.id;
  return Boolean(scope.departmentKey && isMemberRoleSet(actor.roles, scope.departmentKey));
}

/** Create, rename and archive lists and sections; create, edit, move and delete tasks. */
export function canManageList(actor: TasksActor, scope: ListScope): boolean {
  if (!isStaff(actor.roles)) return false;
  if (isInbox(scope)) return scope.ownerId === actor.id;
  return Boolean(scope.departmentKey && isHeadOf(actor.roles, scope.departmentKey));
}

/** Add tasks to a list: its managers, plus every member of a department list. */
export function canAddTask(actor: TasksActor, scope: ListScope): boolean {
  if (canManageList(actor, scope)) return true;
  return !isInbox(scope) && canViewList(actor, scope);
}

/** A department task the actor added themselves, without a star reward. */
function isOwnTask(actor: TasksActor, task: TaskScope): boolean {
  return (
    !isInbox(task) &&
    task.createdBy != null &&
    task.createdBy === actor.id &&
    !(task.stars ?? 0) &&
    canViewList(actor, task)
  );
}

function isAssignee(actor: TasksActor, task: TaskScope): boolean {
  return (
    (task.assigneeId !== null && task.assigneeId === actor.id) ||
    (task.parentAssigneeId != null && task.parentAssigneeId === actor.id)
  );
}

export function canViewTask(actor: TasksActor, task: TaskScope): boolean {
  if (!isStaff(actor.roles)) return false;
  return canViewList(actor, task) || (!isInbox(task) && isAssignee(actor, task));
}

/** Edit, move and delete a task: managers, or the member who added it. */
export function canEditTask(actor: TasksActor, task: TaskScope): boolean {
  return canManageList(actor, task) || isOwnTask(actor, task);
}

/** Add subtasks, tick off subtasks, and complete tasks without a reward. */
export function canActOnTask(actor: TasksActor, task: TaskScope): boolean {
  if (canEditTask(actor, task)) return true;
  return isStaff(actor.roles) && !isInbox(task) && isAssignee(actor, task);
}

/** A star reward means the task closes through review, not the checkbox. */
export function needsReview(task: TaskScope): boolean {
  return (task.stars ?? 0) > 0 && !task.isSubtask && !isInbox(task);
}

/**
 * Approve a reviewed task (completing it pays the assignee's stars). Heads
 * can't approve their own work; admins can.
 */
export function canReview(actor: TasksActor, task: TaskScope): boolean {
  if (!needsReview(task) || task.completed || !canManageList(actor, task)) return false;
  return task.assigneeId !== actor.id || isAdmin(actor.roles);
}

/** Tick the checkbox: reviewed tasks only through approval; un-ticking them takes a head. */
export function canCompleteTask(actor: TasksActor, task: TaskScope): boolean {
  if (!needsReview(task)) return canActOnTask(actor, task);
  return task.completed ? canManageList(actor, task) : canReview(actor, task);
}

const isOpenTopLevel = (task: TaskScope) => !isInbox(task) && !task.isSubtask && !task.completed;

export function canClaim(actor: TasksActor, task: TaskScope): boolean {
  if (!isOpenTopLevel(task) || !task.claimable || task.assigneeId !== null) return false;
  return canViewList(actor, task);
}

/** Hand a claimed task back, until it's been submitted. */
export function canUnclaim(actor: TasksActor, task: TaskScope): boolean {
  if (!isOpenTopLevel(task) || !task.claimable || task.submissionState === "submitted") return false;
  return isStaff(actor.roles) && task.assigneeId === actor.id;
}

export function canSubmitForReview(actor: TasksActor, task: TaskScope): boolean {
  if (!needsReview(task) || task.completed || task.submissionState === "submitted") return false;
  return isStaff(actor.roles) && task.assigneeId === actor.id;
}

/** Rename or delete a subtask: managers, or the assignee for subtasks they added. */
export function canEditSubtask(actor: TasksActor, subtask: TaskScope): boolean {
  if (canEditTask(actor, subtask)) return true;
  return (
    isStaff(actor.roles) &&
    subtask.parentAssigneeId != null &&
    subtask.parentAssigneeId === actor.id &&
    subtask.createdBy === actor.id
  );
}

export function canComment(actor: TasksActor, task: TaskScope): boolean {
  return canViewTask(actor, task);
}

export function canModerateComment(
  actor: TasksActor,
  task: TaskScope,
  authorId: string,
): boolean {
  return (authorId === actor.id && canViewTask(actor, task)) || canManageList(actor, task);
}

/**
 * Whether the actor may assign a task in `scope` to the user `assigneeId` with
 * `assigneeRoles`. Inbox tasks are never assigned; admins can assign any staff;
 * heads only members of the list's department; other members only themselves.
 */
export function canAssign(
  actor: TasksActor,
  scope: ListScope,
  assignee: { id: string; roles: Role[] | undefined },
): boolean {
  if (isInbox(scope) || !scope.departmentKey) return false;
  if (!isStaff(assignee.roles)) return false;
  if (!canManageList(actor, scope)) return assignee.id === actor.id && canAddTask(actor, scope);
  if (isAdmin(actor.roles)) return true;
  return isMemberRoleSet(assignee.roles, scope.departmentKey);
}

/** Change who a task is assigned to. Members can't take it off someone else. */
export function canChangeAssignee(actor: TasksActor, task: TaskScope): boolean {
  if (isInbox(task) || !canEditTask(actor, task)) return false;
  return canManageList(actor, task) || task.assigneeId === null || task.assigneeId === actor.id;
}

export type TaskPerms = {
  canEdit: boolean;
  /** Star rewards and claiming: heads and admins only. */
  canSetReward: boolean;
  canAct: boolean;
  canComplete: boolean;
  canComment: boolean;
  canClaim: boolean;
  canUnclaim: boolean;
  canSubmit: boolean;
  canReview: boolean;
};

export function permissionsFor(actor: TasksActor, task: TaskScope): TaskPerms {
  return {
    canEdit: canEditTask(actor, task),
    canSetReward: canManageList(actor, task),
    canAct: canActOnTask(actor, task),
    canComplete: canCompleteTask(actor, task),
    canComment: canComment(actor, task),
    canClaim: canClaim(actor, task),
    canUnclaim: canUnclaim(actor, task),
    canSubmit: canSubmitForReview(actor, task),
    canReview: canReview(actor, task),
  };
}
