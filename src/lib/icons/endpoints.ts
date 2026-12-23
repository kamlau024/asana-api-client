import {
  Bell, BellDot, Check, CircleCheckBig, Copy, CornerLeftUp, FolderMinus, FolderPlus, GitCompareArrows, Hash, Link2,
  Link2Off, ListOrdered, ListTree, type LucideIcon, Megaphone, MessageSquare, Radio, Rocket, Search, SlidersHorizontal,
  Star, Tag, Ticket, Unlink, UserMinus, UserPlus, Users, Waypoints, X, Zap,
} from "lucide-react";
import type { EndpointSummary } from "@/lib/spec/types";
import { groupIcon } from "./groups";

/** The first rule matching the endpoint id wins, so specific rules come first. */
const RULES: [RegExp, LucideIcon][] = [
  [/^add(Followers|Members|User)/, UserPlus],
  [/^remove(Followers?|Members|User)/, UserMinus],
  [/^approve/, Check],
  [/^reject/, X],
  [/^markNotificationsRead/, Bell],
  [/^markNotificationsUnread/, BellDot],
  [/^duplicate|SaveAsTemplate$/, Copy],
  [/^instantiate/, Rocket],
  [/^trigger/, Zap],
  [/^rollup/, Waypoints],
  [/^search/, Search],
  [/Favorites/, Star],
  [/CustomFieldSetting/, SlidersHorizontal],
  [/^add\w*Depend/, Link2],
  [/^remove\w*Depend/, Link2Off],
  [/Depend/, GitCompareArrows],
  [/^addSupporting/, Link2],
  [/^removeSupporting/, Unlink],
  [/Subtask/, ListTree],
  [/Parent/, CornerLeftUp],
  [/EnumOption|insertSection/, ListOrdered],
  [/ByCustomID|ForCustomID/, Hash],
  [/(Tag|Labels)(s?For|$)/, Tag],
  [/ReleaseTickets|TeamspaceTickets/, Ticket],
  [/^addProjectFor|^addItemFor/, FolderPlus],
  [/^removeProjectFor|^removeItemFor/, FolderMinus],
  [/Stor(y|ies)For/, MessageSquare],
  [/Status(es)?For(Object|Project)/, Megaphone],
  [/TaskCounts|^addTaskFor/, CircleCheckBig],
  [/^getUsersFor/, Users],
  [/WorkspaceEvents/, Radio],
];

export function endpointIcon(endpoint: Pick<EndpointSummary, "id" | "group">): LucideIcon {
  return RULES.find(([pattern]) => pattern.test(endpoint.id))?.[1] ?? groupIcon(endpoint.group);
}
