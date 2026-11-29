import {
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
} from "@deadlock-mods/common/client-errors";
import {
  type AddSquadPickInput,
  type CreateFriendInvitationsInput,
  type CreateInviteInput,
  type CreateSquadInput,
  type CreateSquadResponse,
  createSquadResponseSchema,
  type IncomingFriendInvitation,
  incomingFriendInvitationsResponseSchema,
  type JoinSquadInput,
  type SetPickUsesInput,
  type Squad,
  type SquadInvite,
  squadInviteSchema,
  type UpdateProfileInput,
  type UpdateSquadPickInput,
  type UpdateStatusInput,
  squadSchema,
  squadsResponseSchema,
} from "@deadlock-mods/shared";
import { z } from "zod";
import { syncRequest } from "@/lib/sync/sync-client";

const SQUADS_ROUTE = "/v1/squads";
const INVITATIONS_ROUTE = "/v1/invitations";
const noContent = z.null();

const squadRoute = (squadId: string) =>
  `${SQUADS_ROUTE}/${encodeURIComponent(squadId)}`;

export const listSquads = (serverOrigin: string): Promise<Squad[]> =>
  syncRequest(serverOrigin, "GET", SQUADS_ROUTE, squadsResponseSchema);

export const createSquad = (
  serverOrigin: string,
  input: CreateSquadInput,
): Promise<CreateSquadResponse> =>
  syncRequest(
    serverOrigin,
    "POST",
    SQUADS_ROUTE,
    createSquadResponseSchema,
    input,
  );

export const joinSquad = (
  serverOrigin: string,
  input: JoinSquadInput,
): Promise<Squad> =>
  syncRequest(serverOrigin, "POST", `${SQUADS_ROUTE}/join`, squadSchema, input);

export const createSquadInvite = (
  serverOrigin: string,
  squadId: string,
  input: CreateInviteInput,
): Promise<SquadInvite> =>
  syncRequest(
    serverOrigin,
    "POST",
    `${squadRoute(squadId)}/invites`,
    squadInviteSchema,
    input,
  );

export const leaveSquad = (
  serverOrigin: string,
  squadId: string,
): Promise<null> =>
  syncRequest(serverOrigin, "POST", `${squadRoute(squadId)}/leave`, noContent);

export const deleteSquad = (
  serverOrigin: string,
  squadId: string,
): Promise<null> =>
  syncRequest(serverOrigin, "DELETE", squadRoute(squadId), noContent);

export const kickSquadMember = (
  serverOrigin: string,
  squadId: string,
  steamId: string,
): Promise<null> =>
  syncRequest(
    serverOrigin,
    "DELETE",
    `${squadRoute(squadId)}/members/${encodeURIComponent(steamId)}`,
    noContent,
  );

export const setSquadSharesSkins = (
  serverOrigin: string,
  squadId: string,
  sharesSkins: boolean,
): Promise<null> =>
  syncRequest(serverOrigin, "PATCH", `${squadRoute(squadId)}/me`, noContent, {
    sharesSkins,
  });

export const addSquadPick = (
  serverOrigin: string,
  squadId: string,
  input: AddSquadPickInput,
): Promise<Squad> =>
  syncRequest(
    serverOrigin,
    "POST",
    `${squadRoute(squadId)}/picks`,
    squadSchema,
    input,
  );

export const removeSquadPick = (
  serverOrigin: string,
  squadId: string,
  remoteId: string,
): Promise<null> =>
  syncRequest(
    serverOrigin,
    "DELETE",
    `${squadRoute(squadId)}/picks/${encodeURIComponent(remoteId)}`,
    noContent,
  );

export const updateSquadPickNote = (
  serverOrigin: string,
  squadId: string,
  remoteId: string,
  input: UpdateSquadPickInput,
): Promise<null> =>
  syncRequest(
    serverOrigin,
    "PATCH",
    `${squadRoute(squadId)}/picks/${encodeURIComponent(remoteId)}`,
    noContent,
    input,
  );

export const setPickUses = (
  serverOrigin: string,
  squadId: string,
  input: SetPickUsesInput,
): Promise<null> =>
  syncRequest(
    serverOrigin,
    "PUT",
    `${squadRoute(squadId)}/picks/uses`,
    noContent,
    input,
  );

export const inviteSteamFriends = (
  serverOrigin: string,
  squadId: string,
  input: CreateFriendInvitationsInput,
): Promise<null> =>
  syncRequest(
    serverOrigin,
    "POST",
    `${squadRoute(squadId)}/invitations`,
    noContent,
    input,
  );

export const revokeFriendInvitation = (
  serverOrigin: string,
  squadId: string,
  steamId: string,
): Promise<null> =>
  syncRequest(
    serverOrigin,
    "DELETE",
    `${squadRoute(squadId)}/invitations/${encodeURIComponent(steamId)}`,
    noContent,
  );

const invitationRoute = (squadId: string) =>
  `${INVITATIONS_ROUTE}/${encodeURIComponent(squadId)}`;

export const listIncomingInvitations = (
  serverOrigin: string,
): Promise<IncomingFriendInvitation[]> =>
  syncRequest(
    serverOrigin,
    "GET",
    INVITATIONS_ROUTE,
    incomingFriendInvitationsResponseSchema,
  );

export const acceptFriendInvitation = (
  serverOrigin: string,
  squadId: string,
): Promise<Squad> =>
  syncRequest(
    serverOrigin,
    "POST",
    `${invitationRoute(squadId)}/accept`,
    squadSchema,
  );

export const declineFriendInvitation = (
  serverOrigin: string,
  squadId: string,
): Promise<null> =>
  syncRequest(serverOrigin, "DELETE", invitationRoute(squadId), noContent);

export const updateProfile = (
  serverOrigin: string,
  input: UpdateProfileInput,
): Promise<null> =>
  syncRequest(serverOrigin, "PUT", "/v1/me", noContent, input);

export const updateGameStatus = (
  serverOrigin: string,
  input: UpdateStatusInput,
): Promise<null> =>
  syncRequest(serverOrigin, "PUT", "/v1/me/status", noContent, input);

export type SquadErrorKind =
  | "unauthorized"
  | "forbidden"
  | "notFound"
  | "unavailable";

/** Anything but a recognised HTTP answer is shown as the server being unavailable. */
export const classifySquadError = (error: Error): SquadErrorKind => {
  if (error instanceof UnauthorizedError) return "unauthorized";
  if (error instanceof ForbiddenError) return "forbidden";
  if (error instanceof NotFoundError) return "notFound";
  return "unavailable";
};
