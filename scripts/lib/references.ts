import {
  LOOKUP_TYPES,
  type LookupType,
  MEMBERSHIP_PARENTS,
  type Reference,
  SEARCHABLE_TYPES,
} from "../../src/lib/lookup/types";
import type { Endpoint, FieldSchema } from "../../src/lib/spec/types";

const ANY: LookupType[] = [...SEARCHABLE_TYPES];
const UPDATES: LookupType[] = ["project_update", "portfolio_update", "goal_update"];
const STORIES: LookupType[] = ["story", "goal_story", "record_story"];
const ACCESS_REQUESTS: LookupType[] = ["project_access_request", "portfolio_access_request"];

const PEOPLE =
  "user assignee owner follower member people_value assigned_by commented_on_by created_by liked_by actor".split(" ");

/** What a field name means on most endpoints, once `_gid`, `.any` and a plural ending are removed. */
const BY_NAME: Record<string, LookupType[]> = {
  ...Object.fromEntries(LOOKUP_TYPES.map((type) => [type, [type]])),
  ...Object.fromEntries(PEOPLE.map((name) => [name, ["user"]])),
  organization: ["workspace"],
  attributable_to: ["project"],
  dependencies: ["task"],
  dependent: ["task"],
  supported_goal: ["goal"],
  categories: ["time_tracking_category"],
  before_section: ["section"],
  after_section: ["section"],
  before_enum_option: ["enum_option"],
  after_enum_option: ["enum_option"],
  assignee_section: ["my_tasks_section"],
  custom_type_status_option: ["status_option"],
  session: ["coding_agent_session"],
  story: STORIES,
  parent_comment: ["story"],
  attachment: ["task_attachment", "project_attachment", "brief_attachment"],
  status_update: UPDATES,
  access_request: ACCESS_REQUESTS,
  resource: ANY,
  reference_value: ANY,
  supporting_resource: ["goal", "project", "task", "portfolio"],
  item: ["project", "portfolio", "goal"],
};

type Exception = { on: RegExp; field: RegExp; types: LookupType[] | null; parentFrom?: string };

const INSERT = /^insert_(before|after)$/;

/** Names whose meaning depends on the endpoint. The first match wins. */
const EXCEPTIONS: Exception[] = [
  { on: /Allocations?$|Budgets?$|Rates?$/, field: /^parent$/, types: ["project"] },
  { on: /^((create|update)Task|createSubtaskForTask|setParentForTask)$/, field: /^parent$/, types: ["task"] },
  { on: /CommandMemberships?$/, field: /^parent$/, types: ["teamspace", "release", "ticket"] },
  { on: /^(get|create)Memberships?$/, field: /^parent$/, types: [...MEMBERSHIP_PARENTS] },
  { on: /Status(es)?ForObject$/, field: /^parent$/, types: ["project", "portfolio", "goal"] },
  { on: /^createGraphExport$/, field: /^parent$/, types: ["goal", "project", "portfolio", "team"] },
  { on: /Attachments?ForObject$/, field: /^parent$/, types: ["task", "project", "project_brief"] },
  { on: /Memberships?$/, field: /^member$/, types: ["user", "team"] },
  {
    on: /CommandMembership$/,
    field: /^membership_gid$/,
    types: ["teamspace_membership", "release_membership", "ticket_membership"],
  },
  { on: /./, field: /^membership_gid$/, types: MEMBERSHIP_PARENTS.map((parent) => `${parent}_membership` as const) },
  { on: /Rates?$/, field: /^resource$/, types: ["user"] },
  { on: /^triggerRule$/, field: /^resource$/, types: ["task"] },
  { on: /^getEvents$/, field: /^resource$/, types: ["task", "project", "goal"] },
  // Here a role is a word such as "editor", not an object.
  { on: /^createMembership$/, field: /^role$/, types: null },
  { on: /Webhook$/, field: /^target$/, types: null },
  { on: /^getReactionsOnObject$/, field: /^target$/, types: [...UPDATES, ...STORIES] },
  { on: /CodingAgentSession$/, field: /^target$/, types: ["ticket", "todo"] },
  { on: /AccessRequests?$/, field: /^target$/, types: ["project", "portfolio"] },
  { on: /^addCustomFieldSettingForGoal$/, field: INSERT, types: ["goal_field_setting"] },
  { on: /^addCustomFieldSettingForProject$/, field: INSERT, types: ["project_field_setting"] },
  { on: /^addCustomFieldSettingForTable$/, field: INSERT, types: ["table_field_setting"] },
  { on: /^addCustomFieldSettingForPortfolio$/, field: INSERT, types: ["portfolio_field_setting"] },
  { on: /^addTaskForSection$/, field: INSERT, types: ["section_task"] },
  { on: /^addProjectForTask$/, field: INSERT, types: ["project_task"] },
  { on: /^(update|create)Section/, field: INSERT, types: ["section"] },
  { on: /^setParentForTask$/, field: INSERT, types: ["subtask"], parentFrom: "parent" },
  { on: /^addItemForPortfolio$/, field: INSERT, types: ["portfolio_item"] },
  { on: /^addSupportingRelationship$/, field: INSERT, types: ["subgoal"] },
  { on: /^createEnumOptionForCustomField$/, field: INSERT, types: ["enum_option"] },
  { on: /^createCommandTodo$/, field: INSERT, types: ["todo"] },
  { on: /./, field: /^requested_dates\.gid$/, types: ["template_date"] },
  { on: /./, field: /^requested_roles\.gid$/, types: ["template_role"] },
  { on: /./, field: /^requested_roles\.value$/, types: ["user"] },
  { on: /./, field: /^external\.gid$/, types: null },
];

/** Inputs that mention IDs or hold digits without naming another Asana object. */
const NOT_REFERENCES = new Set([
  "id_prefix",
  "ticket_prefix",
  "unique_fingerprint",
  "custom_id",
  "sync",
  "date",
  "date_time",
  "due_on",
  "start_on",
  "completed_since",
]);

const lastPart = (path: string) => path.replace(/\.(any|not|all)$/, "").replace(/^.*\./, "");
const exceptionFor = (endpointId: string, path: string) =>
  EXCEPTIONS.find((e) => e.on.test(endpointId) && e.field.test(path));

/** True for inputs that were looked at and deliberately given no lookup. */
export function isNotReference(endpointId: string, path: string): boolean {
  return exceptionFor(endpointId, path)?.types === null || NOT_REFERENCES.has(lastPart(path));
}

/** The kinds of object whose ID a text input takes, or null if it takes none. */
export function referenceFor(endpointId: string, path: string, description: string): Reference | null {
  const exception = exceptionFor(endpointId, path);
  const name = lastPart(path).replace(/_gids?$/, "");
  const types = exception ? exception.types : (BY_NAME[name] ?? BY_NAME[name.replace(/s$/, "")] ?? null);
  if (!types) return null;
  return {
    types,
    ...(/comma[- ]separated|an array of strings/i.test(description) && { commaSeparated: true }),
    ...(exception?.parentFrom && { parentFrom: exception.parentFrom }),
  };
}

/** Marks every input of an endpoint that takes an ID. */
export function tagReferences(endpoint: Endpoint): void {
  const visit = (path: string, schema: FieldSchema, inList = false) => {
    switch (schema.kind) {
      case "object":
        return schema.fields.forEach((f) => visit(`${path}.${f.name}`, f.schema));
      case "array":
        return visit(path, schema.items, true);
      case "oneOf":
        return schema.variants.forEach((v) => visit(path, v.schema, inList));
      case "map":
        if (/^(html_)?custom_fields$/.test(lastPart(path))) schema.keyRef = { types: ["custom_field"] };
        return;
      case "string": {
        if (schema.format || schema.multiline) return;
        const ref = referenceFor(endpoint.id, path, inList ? "" : (schema.description ?? ""));
        if (ref) schema.ref = ref;
      }
    }
  };
  for (const field of [...endpoint.params, ...endpoint.body]) visit(field.name, field.schema);
}
