import type { Role } from '../../generated/prisma/enums';

export interface AuthenticatedUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  regionalId: string;
}