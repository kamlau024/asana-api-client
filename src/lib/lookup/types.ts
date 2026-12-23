/** The object types found by Asana's own name search. */
export const SEARCHABLE_TYPES = [
  "project",
  "task",
  "user",
  "team",
  "portfolio",
  "goal",
  "tag",
  "custom_field",
  "project_template",
] as const;

/** Containers whose memberships `GET /memberships` lists. */
export const MEMBERSHIP_PARENTS = [
  "goal",
  "project",
  "portfolio",
  "custom_type",
  "custom_field",
  "table",
  "record",
] as const;

/** Every kind of ID an input can take. The lookup table says how each one is found. */
export const LOOKUP_TYPES = [
  ...SEARCHABLE_TYPES,
  "agent",
  "workspace",
  "custom_type",
  "time_period",
  "role",
  "table",
  "time_tracking_category",
  "webhook",
  "timesheet_approval_status",
  "workspace_membership",
  "coding_agent",
  "teamspace",
  "release",
  "section",
  "my_tasks_section",
  "task_template",
  "project_status",
  "project_membership",
  "team_membership",
  "portfolio_membership",
  "goal_membership",
  "custom_type_membership",
  "custom_field_membership",
  "table_membership",
  "record_membership",
  "teamspace_membership",
  "release_membership",
  "ticket_membership",
  "project_portfolio_setting",
  "allocation",
  "budget",
  "rate",
  "story",
  "goal_story",
  "record_story",
  "task_attachment",
  "project_attachment",
  "brief_attachment",
  "project_update",
  "portfolio_update",
  "goal_update",
  "project_access_request",
  "portfolio_access_request",
  "time_tracking_entry",
  "goal_relationship",
  "subgoal",
  "record",
  "ticket",
  "user_task_list",
  "ooo_entry",
  "notification",
  "enum_option",
  "status_option",
  "label",
  "work_stage",
  "project_brief",
  "todo",
  "coding_agent_session",
  "template_date",
  "template_role",
  "goal_field_setting",
  "project_field_setting",
  "table_field_setting",
  "portfolio_field_setting",
  "section_task",
  "project_task",
  "subtask",
  "portfolio_item",
  "job",
  "organization_export",
  "rule_trigger",
  "division",
] as const;

export type LookupType = (typeof LOOKUP_TYPES)[number];

/** Says that an input takes the ID of another object. */
export type Reference = {
  types: LookupType[];
  /** One text value holding several IDs separated by commas. */
  commaSeparated?: boolean;
  /** Take the parent from this input instead of the first of its type on the page. */
  parentFrom?: string;
};

export type Choice = { id: string; name: string };
