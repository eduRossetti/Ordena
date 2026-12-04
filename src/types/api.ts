/**
 * Contrato de tipos da API (`/api/v1`).
 *
 * Arquivo só de tipos (zero código em runtime). Models devolvem os `*Resource`
 * (com `Date`) e o front recebe a versão serializada em JSON via `Jsonify<T>`
 * (onde `Date` vira `string` ISO).
 */

export type Jsonify<T> = T extends Date
  ? string
  : T extends Array<infer U>
    ? Jsonify<U>[]
    : T extends object
      ? { [K in keyof T]: Jsonify<T[K]> }
      : T;

export type TaskStatus = 'TODO' | 'DONE';
export type TaskPriority = 'LOW' | 'MEDIUM' | 'HIGH';
export type GroupRole = 'OWNER' | 'ADMIN' | 'MEMBER';
export type InviteStatus = 'PENDING' | 'ACCEPTED' | 'DECLINED' | 'CANCELED';

export type ApiErrorBody = {
  name: string;
  message: string;
  action: string;
  statusCode: number;
};

export type Status = {
  updatedAt: string;
  dependencies: {
    database: {
      version: string;
      maxConnections: number;
      openedConnections: number;
    };
  };
};

export type UserSummary = {
  id: string;
  username: string;
  name: string;
};

export type UserResource = {
  id: string;
  username: string;
  name: string;
  email: string;
  createdAt: Date;
  updatedAt: Date;
};

export type User = Jsonify<UserResource>;

export type Membership = {
  groupId: string;
  groupName: string;
  role: GroupRole;
};

export type CurrentUserResource = UserResource & {
  membership: Membership | null;
};

export type CurrentUser = Jsonify<CurrentUserResource>;

export type GroupResource = {
  id: string;
  name: string;
  description: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export type Group = Jsonify<GroupResource>;

export type GroupMemberResource = {
  userId: string;
  username: string;
  name: string;
  role: GroupRole;
  joinedAt: Date;
};

export type GroupMember = Jsonify<GroupMemberResource>;

export type InviteResource = {
  id: string;
  groupId: string;
  groupName: string;
  status: InviteStatus;
  invitedUser: UserSummary;
  invitedBy: UserSummary | null;
  createdAt: Date;
  respondedAt: Date | null;
};

export type Invite = Jsonify<InviteResource>;

export type AcceptedInviteResource = InviteResource & {
  membership: Membership;
};

export type AcceptedInvite = Jsonify<AcceptedInviteResource>;

export type TaskAssigneeResource = {
  userId: string;
  username: string;
  name: string;
  assignedAt: Date;
};

export type TaskAssignee = Jsonify<TaskAssigneeResource>;

export type TaskResource = {
  id: string;
  groupId: string;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate: Date | null;
  createdBy: UserSummary | null;
  assignees: TaskAssigneeResource[];
  completedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

export type Task = Jsonify<TaskResource>;
