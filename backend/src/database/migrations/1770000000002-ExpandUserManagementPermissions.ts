import { MigrationInterface, QueryRunner } from "typeorm";
export class ExpandUserManagementPermissions1770000000002 implements MigrationInterface {
  name="ExpandUserManagementPermissions1770000000002";
  public async up(q:QueryRunner):Promise<void> {
    await q.query(`INSERT INTO permissions(code,name,description) VALUES
      ('users.view','Xem tài khoản','Xem danh sách và thông tin tài khoản'),
      ('users.create','Tạo tài khoản','Tạo tài khoản người dùng mới'),
      ('users.update','Cập nhật tài khoản','Sửa thông tin và vai trò tài khoản'),
      ('users.lock','Khóa tài khoản','Khóa hoặc mở khóa tài khoản'),
      ('roles.view','Xem vai trò và quyền','Xem danh sách vai trò và quyền hạn')
      ON CONFLICT(code) DO NOTHING`);
    await q.query(`INSERT INTO role_permissions(role_id,permission_id)
      SELECT rp.role_id,p.id FROM role_permissions rp
      JOIN permissions oldp ON oldp.id=rp.permission_id AND oldp.code='users.manage'
      CROSS JOIN permissions p WHERE p.code IN ('users.view','users.create','users.update','users.lock','roles.view')
      ON CONFLICT DO NOTHING`);
    await q.query(`INSERT INTO role_permissions(role_id,permission_id)
      SELECT rp.role_id,p.id FROM role_permissions rp
      JOIN permissions oldp ON oldp.id=rp.permission_id AND oldp.code='roles.manage'
      JOIN permissions p ON p.code='roles.view' ON CONFLICT DO NOTHING`);
  }
  public async down(q:QueryRunner):Promise<void> {
    await q.query(`DELETE FROM role_permissions WHERE permission_id IN (SELECT id FROM permissions WHERE code IN ('users.view','users.create','users.update','users.lock','roles.view'))`);
    await q.query(`DELETE FROM permissions WHERE code IN ('users.view','users.create','users.update','users.lock','roles.view')`);
  }
}
