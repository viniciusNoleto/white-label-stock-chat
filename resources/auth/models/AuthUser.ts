export interface IAuthUser {
  id: number;
  name: string;
  email: string;
  is_admin: boolean;
}

export interface IAuthSession {
  user: IAuthUser;
}
