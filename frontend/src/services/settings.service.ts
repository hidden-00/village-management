import api from "./api";
import { getAccessToken } from "./auth.service";

export interface UserRole { id:string; code:string; name:string }
export interface ManagedUser { id:string; username:string; fullName:string; email:string|null; phone:string|null; status:"active"|"inactive"|"locked"; mustChangePassword:boolean; lastLoginAt:string|null; createdAt:string; roles:UserRole[] }
export interface PermissionItem { id:string; code:string; name:string; description:string|null }
export interface ManagedRole { id:string; code:string; name:string; description:string|null; permissions:PermissionItem[] }
export interface UserListResult { data:ManagedUser[]; pagination:{page:number;limit:number;total:number;totalPages:number} }
const config=()=>({headers:{Authorization:`Bearer ${getAccessToken()}`}});
export async function getUsers(params:{page?:number;limit?:number;search?:string;status?:string}={}) { const {data}=await api.get<UserListResult & {success:boolean}>("/settings/users",{...config(),params}); return data; }
export async function createUser(payload:{username:string;fullName:string;password:string;email?:string;phone?:string;roleIds:string[]}) { const {data}=await api.post("/settings/users",payload,config()); return data.data as ManagedUser; }
export async function updateUser(id:string,payload:Partial<Pick<ManagedUser,"fullName"|"email"|"phone">>&{password?:string}) { const {data}=await api.patch(`/settings/users/${id}`,payload,config()); return data.data as ManagedUser; }
export async function updateUserStatus(id:string,status:"active"|"inactive"|"locked") { const {data}=await api.patch(`/settings/users/${id}/status`,{status},config()); return data; }
export async function updateUserRoles(id:string,roleIds:string[]) { const {data}=await api.patch(`/settings/users/${id}/roles`,{roleIds},config()); return data.data as ManagedUser; }
export async function getRoles() { const {data}=await api.get<{data:ManagedRole[]}>('/settings/roles',config()); return data.data; }
export async function getPermissions() { const {data}=await api.get<{data:PermissionItem[]}>('/settings/permissions',config()); return data.data; }
export async function updateRolePermissions(id:string,permissionIds:string[]) { const {data}=await api.patch(`/settings/roles/${id}/permissions`,{permissionIds},config()); return data.data; }

export async function changeMyPassword(currentPassword:string,newPassword:string) { const {data}=await api.patch("/auth/password",{currentPassword,newPassword},config()); return data; }

export interface LoginRequestItem {
  id: string; username: string; fullName: string; userAgent: string|null;
  ipAddress: string|null; requestedAt: string; expiresAt: string|null;
}
export interface LoginSessionItem {
  id: string; userId: string; username: string; fullName: string;
  status: "pending"|"approved"|"active"|"denied"|"revoked"|"expired";
  userAgent: string|null; ipAddress: string|null; requestedAt: string;
  lastActiveAt: string|null; expiresAt: string; revokeReason: string|null;
}
export async function getLoginRequests() {
  const {data}=await api.get<{data:LoginRequestItem[]}>("/auth/login-requests",config());
  return data.data;
}
export async function getLoginSessions() {
  const {data}=await api.get<{data:LoginSessionItem[]}>("/auth/sessions",config());
  return data.data;
}
export async function approveLoginRequest(id:string) {
  const {data}=await api.post(`/auth/sessions/${id}/approve`,{},config()); return data;
}
export async function denyLoginRequest(id:string) {
  const {data}=await api.post(`/auth/sessions/${id}/deny`,{},config()); return data;
}
export async function revokeLoginSession(id:string) {
  const {data}=await api.delete(`/auth/sessions/${id}`,config()); return data;
}
