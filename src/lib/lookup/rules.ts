import { type LookupType, MEMBERSHIP_PARENTS, SEARCHABLE_TYPES } from "./types";

export type LookupRule = {
  /** Singular, as shown to the user. */
  label: string;
  /** The operation that lists the choices. */
  endpoint: string;
  /** Parameter name to the type of object that fills it. */
  parents: Record<string, LookupType>;
  /** Parameters that never change. */
  fixed?: Record<string, string>;
  /** What to call a choice: fields of each item, joined by commas. */
  show: string[];
  /** Fields to ask for, when the spec does not offer the ones in `show`. */
  fields?: string[];
  /** Where the choices are inside the response's `data`. */
  from?: string;
  /** The choice is this object inside each item, not the item itself. */
  object?: string;
  /** Asana does the searching. Otherwise the loaded choices are filtered. */
  search?: boolean;
  /** False when the endpoint returns everything at once. */
  paged?: boolean;
};

/** `endpoint: null` means Asana offers no way to list these. */
export type Rule = LookupRule | { label: string; endpoint: null };

const list = (
  label: string,
  endpoint: string,
  parents: LookupRule["parents"],
  more: Partial<LookupRule> = {},
): LookupRule => ({ label, endpoint, parents, show: ["name"], ...more });

const byName = (type: string, label: string) =>
  list(
    label,
    "typeaheadForWorkspace",
    { workspace_gid: "workspace" },
    { fixed: { resource_type: type }, search: true, paged: false },
  );

const SEARCH_LABELS = { custom_field: "custom field", project_template: "project template" } as Record<string, string>;

/** Asana lists memberships of these without naming the member in `opt_fields`; the default answer has it. */
const memberships = Object.fromEntries(
  MEMBERSHIP_PARENTS.map((type) => [
    `${type}_membership`,
    list(
      `${type.replace(/_/g, " ")} membership`,
      "getMemberships",
      { parent: type },
      { show: ["member.name"], fields: [] },
    ),
  ]),
) as Record<`${(typeof MEMBERSHIP_PARENTS)[number]}_membership`, LookupRule>;

const commandMembership = (type: "teamspace" | "release" | "ticket") =>
  list(`${type} membership`, "getCommandMemberships", { parent: type }, { show: ["member.name"] });

const story = (label: string, endpoint: string, param: string, type: LookupType) =>
  list(label, endpoint, { [param]: type }, { show: ["created_by.name", "text"] });

const attachment = (type: LookupType, on: string) =>
  list(`attachment on a ${on}`, "getAttachmentsForObject", { parent: type });

const update = (type: LookupType) =>
  list(`${type} status update`, "getStatusesForObject", { parent: type }, { show: ["title"] });

const accessRequest = (type: LookupType) =>
  list(`${type} access request`, "getAccessRequests", { target: type }, { show: ["requester.name"], paged: false });

const inside = (label: string, endpoint: string, parents: LookupRule["parents"], from: string, show = ["name"]) =>
  list(label, endpoint, parents, { from, show, paged: false });

const fieldSetting = (type: LookupType, endpoint: string) =>
  list("custom field setting", endpoint, { [`${type}_gid`]: type }, { show: ["custom_field.name"] });

const unlisted = (label: string): Rule => ({ label, endpoint: null });

/** How to find each kind of object by name. */
export const RULES: Record<LookupType, Rule> = {
  ...(Object.fromEntries(SEARCHABLE_TYPES.map((type) => [type, byName(type, SEARCH_LABELS[type] ?? type)])) as Record<
    (typeof SEARCHABLE_TYPES)[number],
    LookupRule
  >),
  agent: byName("agent", "agent"),

  workspace: list("workspace", "getWorkspaces", {}),
  custom_type: list("custom type", "getCustomTypes", { workspace: "workspace" }),
  time_period: list("time period", "getTimePeriods", { workspace: "workspace" }, { show: ["display_name"] }),
  role: list("role", "getRoles", { workspace: "workspace" }),
  table: list("table", "getTablesForWorkspace", { workspace_gid: "workspace" }),
  time_tracking_category: list("time tracking category", "getTimeTrackingCategories", { workspace: "workspace" }),
  webhook: list("webhook", "getWebhooks", { workspace: "workspace" }, { show: ["resource.name", "target"] }),
  timesheet_approval_status: list(
    "timesheet approval status",
    "getTimesheetApprovalStatuses",
    { workspace: "workspace" },
    { show: ["user.name", "start_date", "end_date"] },
  ),
  workspace_membership: list(
    "workspace membership",
    "getWorkspaceMembershipsForWorkspace",
    { workspace_gid: "workspace" },
    { show: ["user.name"] },
  ),
  coding_agent: list("coding agent", "getCommandCodingAgents", { workspace: "workspace" }),
  teamspace: list("Command teamspace", "getCommandTeamspaces", { workspace: "workspace" }),
  release: list("Command release", "getCommandReleases", { workspace: "workspace" }),

  section: list("section", "getSectionsForProject", { project_gid: "project" }),
  // The spec allows a user task list wherever this endpoint takes a project.
  my_tasks_section: list("My tasks section", "getSectionsForProject", { project_gid: "user_task_list" }),
  task_template: list("task template", "getTaskTemplates", { project: "project" }),
  project_status: list(
    "project status",
    "getProjectStatusesForProject",
    { project_gid: "project" },
    { show: ["title"] },
  ),
  project_portfolio_setting: list(
    "project portfolio setting",
    "getProjectPortfolioSettingsForProject",
    { project_gid: "project" },
    { show: ["portfolio.name"], fields: ["portfolio"] },
  ),
  allocation: list(
    "allocation",
    "getAllocations",
    { parent: "project" },
    { show: ["assignee.name", "start_date", "end_date"] },
  ),
  budget: list("budget", "getBudgets", { parent: "project" }, { show: ["budget_type"], fields: [], paged: false }),
  rate: list("rate", "getRates", { parent: "project" }, { show: ["resource.name"], fields: [] }),

  ...memberships,
  project_membership: list(
    "project membership",
    "getProjectMembershipsForProject",
    { project_gid: "project" },
    { show: ["member.name"] },
  ),
  team_membership: list("team membership", "getTeamMembershipsForTeam", { team_gid: "team" }, { show: ["user.name"] }),
  portfolio_membership: list(
    "portfolio membership",
    "getPortfolioMembershipsForPortfolio",
    { portfolio_gid: "portfolio" },
    { show: ["user.name"] },
  ),
  teamspace_membership: commandMembership("teamspace"),
  release_membership: commandMembership("release"),
  ticket_membership: commandMembership("ticket"),

  story: story("story on a task", "getStoriesForTask", "task_gid", "task"),
  goal_story: story("story on a goal", "getStoriesForGoal", "goal_gid", "goal"),
  record_story: story("story on a record", "getStoriesForRecord", "record_gid", "record"),
  task_attachment: attachment("task", "task"),
  project_attachment: attachment("project", "project"),
  brief_attachment: attachment("project_brief", "project brief"),
  project_update: update("project"),
  portfolio_update: update("portfolio"),
  goal_update: update("goal"),
  project_access_request: accessRequest("project"),
  portfolio_access_request: accessRequest("portfolio"),
  time_tracking_entry: list(
    "time tracking entry",
    "getTimeTrackingEntriesForTask",
    { task_gid: "task" },
    { show: ["created_by.name", "entered_on"] },
  ),
  goal_relationship: list(
    "goal relationship",
    "getGoalRelationships",
    { supported_goal: "goal" },
    { show: ["supporting_resource.name"] },
  ),
  subgoal: list("subgoal", "getGoalRelationships", { supported_goal: "goal" }, { object: "supporting_resource" }),
  record: list("record", "getRecordsForTable", { table_gid: "table" }),
  ticket: list("Command ticket", "getCommandTeamspaceTickets", { teamspace_gid: "teamspace" }),
  user_task_list: list(
    "user task list",
    "getUserTaskListForUser",
    { workspace: "workspace", user_gid: "user" },
    { paged: false },
  ),
  ooo_entry: list(
    "out-of-office entry",
    "getOooEntries",
    { workspace: "workspace", user: "user" },
    { show: ["user.name", "start_date", "end_date"] },
  ),
  notification: list(
    "notification",
    "getNotificationsForUser",
    { workspace: "workspace", user_gid: "user" },
    { show: ["created_by.name", "work_objects.name"] },
  ),

  enum_option: inside("option", "getCustomField", { custom_field_gid: "custom_field" }, "enum_options"),
  status_option: inside("status option", "getCustomType", { custom_type_gid: "custom_type" }, "status_options"),
  label: inside("Command label", "getCommandTeamspace", { teamspace_gid: "teamspace" }, "labels"),
  work_stage: inside("work stage", "getCommandTeamspace", { teamspace_gid: "teamspace" }, "work_stages"),
  project_brief: inside("project brief", "getProject", { project_gid: "project" }, "project_brief", []),
  todo: inside("Command to-do", "getCommandTicket", { ticket_gid: "ticket" }, "todos"),
  coding_agent_session: inside(
    "coding agent session",
    "getCommandTicket",
    { ticket_gid: "ticket" },
    "coding_agent_sessions",
    ["status"],
  ),
  template_date: inside(
    "template date",
    "getProjectTemplate",
    { project_template_gid: "project_template" },
    "requested_dates",
  ),
  template_role: inside(
    "template role",
    "getProjectTemplate",
    { project_template_gid: "project_template" },
    "requested_roles",
  ),

  goal_field_setting: fieldSetting("goal", "getCustomFieldSettingsForGoal"),
  project_field_setting: fieldSetting("project", "getCustomFieldSettingsForProject"),
  table_field_setting: fieldSetting("table", "getCustomFieldSettingsForTable"),
  portfolio_field_setting: fieldSetting("portfolio", "getCustomFieldSettingsForPortfolio"),
  section_task: list("task in a section", "getTasksForSection", { section_gid: "section" }),
  project_task: list("task in a project", "getTasksForProject", { project_gid: "project" }),
  subtask: list("subtask", "getSubtasksForTask", { task_gid: "task" }),
  portfolio_item: list("portfolio item", "getItemsForPortfolio", { portfolio_gid: "portfolio" }, { fields: [] }),

  job: unlisted("job"),
  organization_export: unlisted("organization export"),
  rule_trigger: unlisted("rule trigger"),
  division: unlisted("AI Studio division"),
};

/** The `opt_fields` a rule needs so that Asana returns what is shown. */
export function requestedFields({ fields, show, from, object }: LookupRule): string[] {
  if (fields) return fields;
  const prefix = [from, object]
    .filter(Boolean)
    .map((part) => `${part}.`)
    .join("");
  return show.length ? show.map((field) => prefix + field) : from ? [from] : [];
}
