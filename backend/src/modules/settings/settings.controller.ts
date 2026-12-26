import { Request, Response } from "express";
import bcrypt from "bcryptjs";
import { In } from "typeorm";
import { AppDataSource } from "../../config/database";
import { User } from "../auth/entities/user.entity";
import { Role } from "../auth/entities/role.entity";
import { Permission } from "../auth/entities/permission.entity";
import { RefreshToken } from "../auth/entities/refresh-token.entity";
import { LoginSession } from "../auth/entities/login-session.entity";

const message = (error: unknown) => error instanceof Error ? error.message : "Đã xảy ra lỗi";
const status = (error: unknown) => typeof error === "object" && error !== null && "status" in error && typeof error.status === "number" ? error.status : 500;
const safe = (u: User) => ({ id:u.id, username:u.username, fullName:u.fullName, email:u.email, phone:u.phone, status:u.status, mustChangePassword:u.mustChangePassword, lastLoginAt:u.lastLoginAt, createdAt:u.createdAt, roles:(u.roles||[]).map(r=>({id:r.id,code:r.code,name:r.name})) });

export class SettingsController {
  async users(req:Request,res:Response) {
    try {
      const page=Math.max(1,Number(req.query.page)||1), limit=Math.min(100,Math.max(1,Number(req.query.limit)||20));
      const qb=AppDataSource.getRepository(User).createQueryBuilder("u").leftJoinAndSelect("u.roles","role");
      if(typeof req.query.search==="string" && req.query.search.trim()) qb.andWhere("(u.username ILIKE :s OR u.fullName ILIKE :s OR u.email ILIKE :s)",{s:`%${req.query.search.trim()}%`});
      if(typeof req.query.status==="string" && req.query.status) qb.andWhere("u.status=:status",{status:req.query.status});
      qb.orderBy("u.createdAt","DESC").skip((page-1)*limit).take(limit);
      const [rows,total]=await qb.getManyAndCount();
      return res.json({success:true,data:rows.map(safe),pagination:{page,limit,total,totalPages:Math.ceil(total/limit)}});
    } catch(e) { return res.status(status(e)).json({success:false,message:message(e)}); }
  }

  async createUser(req:Request,res:Response) {
    try {
      const {username,fullName,password,email,phone,roleIds=[]}=req.body||{};
      if(typeof username!=="string"||!/^[a-zA-Z0-9._-]{3,50}$/.test(username.trim())) return res.status(400).json({success:false,message:"Tên đăng nhập phải có 3–50 ký tự, chỉ gồm chữ, số, dấu chấm, gạch ngang hoặc gạch dưới"});
      if(typeof fullName!=="string"||!fullName.trim()) return res.status(400).json({success:false,message:"Vui lòng nhập họ và tên"});
      if(typeof password!=="string"||password.length<8) return res.status(400).json({success:false,message:"Mật khẩu khởi tạo phải có ít nhất 8 ký tự"});
      if(!Array.isArray(roleIds)||roleIds.length===0) return res.status(400).json({success:false,message:"Vui lòng chọn ít nhất một vai trò cho tài khoản"});
      const repo=AppDataSource.getRepository(User);
      const normalized=username.trim().toLowerCase();
      if(await repo.createQueryBuilder("u").where("LOWER(u.username)=:username",{username:normalized}).getOne()) return res.status(409).json({success:false,message:"Tên đăng nhập đã tồn tại"});
      const roles=roleIds.length?await AppDataSource.getRepository(Role).findBy({id:In(roleIds)}):[];
      if(roles.length!==roleIds.length) return res.status(400).json({success:false,message:"Có vai trò không tồn tại"});
      if(!req.auth!.roles.includes("ADMIN")) {
        const actor=await repo.findOne({where:{id:req.auth!.userId},relations:{roles:true}});
        const allowed=new Set((actor?.roles||[]).map(r=>r.id));
        if(roles.some(r=>!allowed.has(r.id))) return res.status(403).json({success:false,message:"Bạn chỉ được gán những vai trò mà mình đang sở hữu"});
        if(roles.some(r=>r.code==="ADMIN")) return res.status(403).json({success:false,message:"Không được tự cấp vai trò Quản trị viên"});
      }
      const user=repo.create({username:normalized,fullName:fullName.trim(),email:typeof email==="string"&&email.trim()?email.trim():null,phone:typeof phone==="string"&&phone.trim()?phone.trim():null,passwordHash:await bcrypt.hash(password,12),status:"active",mustChangePassword:true,roles});
      const saved=await repo.save(user);
      const result=await repo.findOne({where:{id:saved.id},relations:{roles:true}});
      return res.status(201).json({success:true,message:"Tạo tài khoản thành công. Người dùng sẽ phải đổi mật khẩu khi đăng nhập lần đầu.",data:result?safe(result):null});
    } catch(e) { return res.status(status(e)).json({success:false,message:message(e)}); }
  }

  async updateUser(req:Request,res:Response) {
    try {
      const id = String(req.params.id); const repo=AppDataSource.getRepository(User);
      const user=await repo.findOne({where:{id},relations:{roles:true}});
      if(!user) return res.status(404).json({success:false,message:"Không tìm thấy tài khoản"});
      if(user.id===req.auth!.userId && req.body.status && req.body.status!=="active") return res.status(400).json({success:false,message:"Bạn không thể tự khóa hoặc vô hiệu hóa tài khoản đang sử dụng"});
      if(user.roles.some(r=>r.code==="ADMIN")&&!req.auth!.roles.includes("ADMIN")) return res.status(403).json({success:false,message:"Không có quyền chỉnh sửa tài khoản quản trị viên"});
      const {fullName,email,phone,password}=req.body||{};
      if(Object.prototype.hasOwnProperty.call(req.body||{},"status")) return res.status(400).json({success:false,message:"Hãy sử dụng chức năng cập nhật trạng thái tài khoản"});
      if(fullName!==undefined) { if(typeof fullName!=="string"||!fullName.trim()) return res.status(400).json({success:false,message:"Họ và tên không hợp lệ"}); user.fullName=fullName.trim(); }
      if(email!==undefined) user.email=typeof email==="string"&&email.trim()?email.trim():null;
      if(phone!==undefined) user.phone=typeof phone==="string"&&phone.trim()?phone.trim():null;
      if(password!==undefined) { if(typeof password!=="string"||password.length<8) return res.status(400).json({success:false,message:"Mật khẩu phải có ít nhất 8 ký tự"}); user.passwordHash=await bcrypt.hash(password,12); user.mustChangePassword=true; }
      await repo.save(user);
      if(password) {
        const now=new Date();
        await AppDataSource.getRepository(RefreshToken).createQueryBuilder().update(RefreshToken).set({revokedAt:now}).where("user_id = :id AND revoked_at IS NULL",{id}).execute();
        await AppDataSource.getRepository(LoginSession).createQueryBuilder().update(LoginSession).set({status:"revoked",revokedAt:now,revokeReason:"Mật khẩu tài khoản đã được thay đổi"}).where("user_id = :id AND status IN ('pending','approved','active')",{id}).execute();
      }
      const updated=await repo.findOne({where:{id},relations:{roles:true}});
      return res.json({success:true,message:"Cập nhật tài khoản thành công",data:updated?safe(updated):null});
    } catch(e) { return res.status(status(e)).json({success:false,message:message(e)}); }
  }

  async updateStatus(req:Request,res:Response) {
    try {
      const id = String(req.params.id); const {status:nextStatus}=req.body||{};
      if(!["active","inactive","locked"].includes(nextStatus)) return res.status(400).json({success:false,message:"Trạng thái không hợp lệ"});
      if(id===req.auth!.userId && nextStatus!=="active") return res.status(400).json({success:false,message:"Bạn không thể tự khóa hoặc vô hiệu hóa tài khoản đang sử dụng"});
      const repo=AppDataSource.getRepository(User); const user=await repo.findOne({where:{id},relations:{roles:true}});
      if(!user) return res.status(404).json({success:false,message:"Không tìm thấy tài khoản"});
      if(user.roles.some(r=>r.code==="ADMIN")) {
        if(!req.auth!.roles.includes("ADMIN")) return res.status(403).json({success:false,message:"Không có quyền khóa tài khoản quản trị viên"});
        if(nextStatus!=="active") {
          const activeAdmins=await repo.createQueryBuilder("u").innerJoin("u.roles","r").where("r.code='ADMIN'").andWhere("u.status='active'").getCount();
          if(activeAdmins<=1) return res.status(400).json({success:false,message:"Không thể khóa Quản trị viên cuối cùng đang hoạt động"});
        }
      }
      user.status=nextStatus; await repo.save(user);
      if(nextStatus!=="active") {
        const now=new Date();
        await AppDataSource.getRepository(RefreshToken).createQueryBuilder().update(RefreshToken).set({revokedAt:now}).where("user_id = :id AND revoked_at IS NULL",{id}).execute();
        await AppDataSource.getRepository(LoginSession).createQueryBuilder().update(LoginSession).set({status:"revoked",revokedAt:now,revokeReason:"Tài khoản bị khóa hoặc vô hiệu hóa"}).where("user_id = :id AND status IN ('pending','approved','active')",{id}).execute();
      }
      return res.json({success:true,message:"Cập nhật trạng thái tài khoản thành công"});
    } catch(e) { return res.status(status(e)).json({success:false,message:message(e)}); }
  }

  async assignRoles(req:Request,res:Response) {
    try {
      const id = String(req.params.id); const {roleIds}=req.body||{};
      if(!Array.isArray(roleIds)||roleIds.length===0) return res.status(400).json({success:false,message:"Tài khoản phải có ít nhất một vai trò"});
      const userRepo=AppDataSource.getRepository(User), roleRepo=AppDataSource.getRepository(Role);
      const user=await userRepo.findOne({where:{id},relations:{roles:true}});
      if(!user) return res.status(404).json({success:false,message:"Không tìm thấy tài khoản"});
      if(user.id===req.auth!.userId) return res.status(400).json({success:false,message:"Không thể tự thay đổi vai trò của tài khoản đang đăng nhập"});
      if(user.roles.some(r=>r.code==="ADMIN")&&!req.auth!.roles.includes("ADMIN")) return res.status(403).json({success:false,message:"Không có quyền thay đổi vai trò Quản trị viên"});
      const roles=roleIds.length?await roleRepo.findBy({id:In(roleIds)}):[];
      if(roles.length!==roleIds.length) return res.status(400).json({success:false,message:"Có vai trò không tồn tại"});
      if(!req.auth!.roles.includes("ADMIN")) {
        const actor=await userRepo.findOne({where:{id:req.auth!.userId},relations:{roles:true}}); const allowed=new Set((actor?.roles||[]).map(r=>r.id));
        if(roles.some(r=>!allowed.has(r.id))||roles.some(r=>r.code==="ADMIN")) return res.status(403).json({success:false,message:"Bạn không được cấp vai trò vượt quá quyền của mình"});
      }
      if(user.roles.some(r=>r.code==="ADMIN")&&!roles.some(r=>r.code==="ADMIN")) {
        const activeAdmins=await userRepo.createQueryBuilder("u").innerJoin("u.roles","r").where("r.code='ADMIN'").andWhere("u.status='active'").getCount();
        if(user.status==="active"&&activeAdmins<=1) return res.status(400).json({success:false,message:"Không thể gỡ vai trò Quản trị viên cuối cùng đang hoạt động"});
      }
      user.roles=roles; await userRepo.save(user);
      const now=new Date();
      await AppDataSource.getRepository(RefreshToken).createQueryBuilder().update(RefreshToken).set({revokedAt:now}).where("user_id = :id AND revoked_at IS NULL",{id}).execute();
      await AppDataSource.getRepository(LoginSession).createQueryBuilder().update(LoginSession).set({status:"revoked",revokedAt:now,revokeReason:"Vai trò tài khoản đã thay đổi"}).where("user_id = :id AND status IN ('pending','approved','active')",{id}).execute();
      const updated=await userRepo.findOne({where:{id},relations:{roles:true}});
      return res.json({success:true,message:"Cập nhật vai trò thành công. Người dùng cần đăng nhập lại.",data:updated?safe(updated):null});
    } catch(e) { return res.status(status(e)).json({success:false,message:message(e)}); }
  }

  async roles(_req:Request,res:Response) {
    try { const rows=await AppDataSource.getRepository(Role).find({relations:{permissions:true},order:{name:"ASC"}}); return res.json({success:true,data:rows.map(r=>({id:r.id,code:r.code,name:r.name,description:r.description,permissions:r.permissions.map(p=>({id:p.id,code:p.code,name:p.name,description:p.description}))}))}); }
    catch(e) { return res.status(status(e)).json({success:false,message:message(e)}); }
  }

  async permissions(_req:Request,res:Response) {
    try { const rows=await AppDataSource.getRepository(Permission).find({order:{code:"ASC"}}); return res.json({success:true,data:rows}); }
    catch(e) { return res.status(status(e)).json({success:false,message:message(e)}); }
  }

  async updateRolePermissions(req:Request,res:Response) {
    try {
      const id = String(req.params.id); const {permissionIds}=req.body||{};
      if(!req.auth!.roles.includes("ADMIN")) return res.status(403).json({success:false,message:"Chỉ Quản trị viên được thay đổi cấu hình quyền của vai trò"});
      if(!Array.isArray(permissionIds)) return res.status(400).json({success:false,message:"Danh sách quyền không hợp lệ"});
      const repo=AppDataSource.getRepository(Role); const role=await repo.findOne({where:{id},relations:{permissions:true}});
      if(!role) return res.status(404).json({success:false,message:"Không tìm thấy vai trò"});
      if(role.code==="ADMIN") return res.status(400).json({success:false,message:"Vai trò Quản trị viên luôn có toàn quyền và không thể chỉnh sửa"});
      const permissions=permissionIds.length?await AppDataSource.getRepository(Permission).findBy({id:In(permissionIds)}):[];
      if(permissions.length!==permissionIds.length) return res.status(400).json({success:false,message:"Có quyền không tồn tại"});
      role.permissions=permissions; await repo.save(role);
      return res.json({success:true,message:"Cập nhật phân quyền thành công",data:{id:role.id,code:role.code,permissions:permissions.map(p=>p.code)}});
    } catch(e) { return res.status(status(e)).json({success:false,message:message(e)}); }
  }
}
export const settingsController=new SettingsController();
