import type { Role, User } from "@prisma/client";

export type PublicUser = {
  id: string;
  name: string | null;
  email: string | null;
  phone: string | null;
  role: Role;
};

export function toPublicUser(user: User): PublicUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
  };
}
