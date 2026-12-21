
import { MigrationInterface, QueryRunner } from "typeorm";

export class CreateAuthTables1766350000000
  implements MigrationInterface
{
  name = "CreateAuthTables1766350000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE users (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        username VARCHAR(100) NOT NULL UNIQUE,
        password_hash VARCHAR(255) NOT NULL,
        full_name VARCHAR(150) NOT NULL,
        email VARCHAR(150),
        phone VARCHAR(20),
        status VARCHAR(20) NOT NULL DEFAULT 'active',
        must_change_password BOOLEAN NOT NULL DEFAULT TRUE,
        last_login_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

        CONSTRAINT chk_users_status
          CHECK (status IN ('active', 'inactive', 'locked'))
      );
    `);

    await queryRunner.query(`
      CREATE TABLE roles (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        code VARCHAR(50) NOT NULL UNIQUE,
        name VARCHAR(100) NOT NULL,
        description TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);

    await queryRunner.query(`
      CREATE TABLE permissions (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        code VARCHAR(100) NOT NULL UNIQUE,
        name VARCHAR(150) NOT NULL,
        description TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);

    await queryRunner.query(`
      CREATE TABLE user_roles (
        user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        role_id UUID NOT NULL REFERENCES roles(id) ON DELETE RESTRICT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        PRIMARY KEY (user_id, role_id)
      );
    `);

    await queryRunner.query(`
      CREATE TABLE role_permissions (
        role_id UUID NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
        permission_id UUID NOT NULL REFERENCES permissions(id) ON DELETE CASCADE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        PRIMARY KEY (role_id, permission_id)
      );
    `);

    await queryRunner.query(`
      CREATE TABLE refresh_tokens (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        token_hash VARCHAR(64) NOT NULL UNIQUE,
        expires_at TIMESTAMPTZ NOT NULL,
        revoked_at TIMESTAMPTZ,
        user_agent TEXT,
        ip_address VARCHAR(100),
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);

    await queryRunner.query(`
      CREATE INDEX idx_user_roles_role_id
      ON user_roles(role_id);
    `);

    await queryRunner.query(`
      CREATE INDEX idx_role_permissions_permission_id
      ON role_permissions(permission_id);
    `);

    await queryRunner.query(`
      CREATE INDEX idx_refresh_tokens_user_id
      ON refresh_tokens(user_id);
    `);

    await queryRunner.query(`
      CREATE INDEX idx_refresh_tokens_expires_at
      ON refresh_tokens(expires_at);
    `);

    // Initial roles
    await queryRunner.query(`
      INSERT INTO roles (code, name, description) VALUES
      ('ADMIN', 'Quản trị viên', 'Toàn quyền quản trị hệ thống'),
      ('VILLAGE_HEAD', 'Trưởng thôn', 'Quản lý dữ liệu dân cư'),
      ('DEPUTY_HEAD', 'Phó trưởng thôn', 'Hỗ trợ quản lý dữ liệu dân cư'),
      ('DATA_ENTRY', 'Người nhập liệu', 'Nhập và cập nhật dữ liệu'),
      ('VIEWER', 'Người xem', 'Chỉ xem và tra cứu dữ liệu');
    `);

    // Initial permissions
    await queryRunner.query(`
      INSERT INTO permissions (code, name, description) VALUES
      ('dashboard.view', 'Xem dashboard', 'Xem thống kê tổng quan'),
      ('residents.view', 'Xem nhân khẩu', 'Tra cứu hồ sơ nhân khẩu'),
      ('residents.create', 'Thêm nhân khẩu', 'Tạo hồ sơ nhân khẩu'),
      ('residents.update', 'Sửa nhân khẩu', 'Cập nhật hồ sơ nhân khẩu'),
      ('residents.archive', 'Lưu trữ nhân khẩu', 'Lưu trữ hồ sơ nhân khẩu'),
      ('households.view', 'Xem hộ gia đình', 'Tra cứu hộ gia đình'),
      ('households.create', 'Thêm hộ gia đình', 'Tạo hộ gia đình'),
      ('households.update', 'Sửa hộ gia đình', 'Cập nhật hộ gia đình'),
      ('changes.view', 'Xem biến động', 'Xem lịch sử biến động'),
      ('changes.create', 'Ghi nhận biến động', 'Tạo bản ghi biến động'),
      ('reports.view', 'Xem báo cáo', 'Xem và xuất báo cáo'),
      ('users.manage', 'Quản lý tài khoản', 'Tạo và quản lý tài khoản'),
      ('roles.manage', 'Quản lý phân quyền', 'Quản lý vai trò và quyền');
    `);

    // ADMIN receives all permissions
    await queryRunner.query(`
      INSERT INTO role_permissions (role_id, permission_id)
      SELECT r.id, p.id
      FROM roles r CROSS JOIN permissions p
      WHERE r.code = 'ADMIN';
    `);

    // VILLAGE_HEAD receives operational permissions, but not account/role management
    await queryRunner.query(`
      INSERT INTO role_permissions (role_id, permission_id)
      SELECT r.id, p.id
      FROM roles r
      CROSS JOIN permissions p
      WHERE r.code = 'VILLAGE_HEAD'
        AND p.code NOT IN ('users.manage', 'roles.manage');
    `);

    // DEPUTY_HEAD receives operational permissions, but not account/role management
    await queryRunner.query(`
      INSERT INTO role_permissions (role_id, permission_id)
      SELECT r.id, p.id
      FROM roles r
      CROSS JOIN permissions p
      WHERE r.code = 'DEPUTY_HEAD'
        AND p.code NOT IN ('users.manage', 'roles.manage');
    `);

    // DATA_ENTRY can view and create/update records, but cannot archive or manage users
    await queryRunner.query(`
      INSERT INTO role_permissions (role_id, permission_id)
      SELECT r.id, p.id
      FROM roles r
      CROSS JOIN permissions p
      WHERE r.code = 'DATA_ENTRY'
        AND p.code IN (
          'dashboard.view',
          'residents.view',
          'residents.create',
          'residents.update',
          'households.view',
          'households.create',
          'households.update',
          'changes.view',
          'changes.create',
          'reports.view'
        );
    `);

    // VIEWER can only view data
    await queryRunner.query(`
      INSERT INTO role_permissions (role_id, permission_id)
      SELECT r.id, p.id
      FROM roles r
      CROSS JOIN permissions p
      WHERE r.code = 'VIEWER'
        AND p.code IN (
          'dashboard.view',
          'residents.view',
          'households.view',
          'changes.view',
          'reports.view'
        );
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS refresh_tokens`);
    await queryRunner.query(`DROP TABLE IF EXISTS role_permissions`);
    await queryRunner.query(`DROP TABLE IF EXISTS user_roles`);
    await queryRunner.query(`DROP TABLE IF EXISTS permissions`);
    await queryRunner.query(`DROP TABLE IF EXISTS roles`);
    await queryRunner.query(`DROP TABLE IF EXISTS users`);
  }
}
