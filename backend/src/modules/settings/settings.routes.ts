import { Router } from "express";
import { authorize } from "../../middlewares/authorize";
import { settingsController } from "./settings.controller";
const router=Router();
const authorizeAny=(...permissions:string[])=> (req:import("express").Request,res:import("express").Response,next:import("express").NextFunction)=>{
  if(!req.auth) return res.status(401).json({success:false,message:"Bạn chưa đăng nhập"});
  if(req.auth.roles.includes("ADMIN")||permissions.some(p=>req.auth!.permissions.includes(p))) return next();
  return res.status(403).json({success:false,message:"Bạn không có quyền thực hiện chức năng này"});
};
router.get("/users",authorizeAny("users.view","users.create","users.update","users.lock"), (req,res)=>settingsController.users(req,res));
router.post("/users",authorize("users.create"), (req,res)=>settingsController.createUser(req,res));
router.patch("/users/:id",authorize("users.update"), (req,res)=>settingsController.updateUser(req,res));
router.patch("/users/:id/status",authorize("users.lock"), (req,res)=>settingsController.updateStatus(req,res));
router.patch("/users/:id/roles",authorize("users.update"), (req,res)=>settingsController.assignRoles(req,res));
router.get("/roles",authorizeAny("roles.view","users.create","users.update"), (req,res)=>settingsController.roles(req,res));
router.get("/permissions",authorize("roles.view"), (req,res)=>settingsController.permissions(req,res));
router.patch("/roles/:id/permissions",authorize("roles.manage"), (req,res)=>settingsController.updateRolePermissions(req,res));
export default router;
