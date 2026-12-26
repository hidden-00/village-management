import { MigrationInterface, QueryRunner } from "typeorm";

export class AddSingleDeviceLoginSessions1770000000003 implements MigrationInterface {
  name = "AddSingleDeviceLoginSessions1770000000003";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE login_sessions (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        status VARCHAR(20) NOT NULL DEFAULT 'pending'
          CHECK (status IN ('pending','approved','active','denied','revoked','expired')),
        user_agent TEXT,
        ip_address VARCHAR(100),
        poll_token_hash VARCHAR(64) UNIQUE,
        poll_expires_at TIMESTAMPTZ,
        poll_consumed_at TIMESTAMPTZ,
        approved_by UUID REFERENCES users(id) ON DELETE SET NULL,
        approved_at TIMESTAMPTZ,
        denied_by UUID REFERENCES users(id) ON DELETE SET NULL,
        denied_at TIMESTAMPTZ,
        revoked_at TIMESTAMPTZ,
        revoke_reason VARCHAR(255),
        last_active_at TIMESTAMPTZ,
        expires_at TIMESTAMPTZ NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await queryRunner.query(`ALTER TABLE refresh_tokens ADD COLUMN session_id UUID`);
    await queryRunner.query(`UPDATE refresh_tokens SET revoked_at = NOW() WHERE session_id IS NULL`);
    await queryRunner.query(`
      ALTER TABLE refresh_tokens
      ADD CONSTRAINT fk_refresh_tokens_session
      FOREIGN KEY (session_id) REFERENCES login_sessions(id) ON DELETE CASCADE
    `);
    await queryRunner.query(`CREATE INDEX idx_login_sessions_user_status ON login_sessions(user_id,status)`);
    await queryRunner.query(`CREATE INDEX idx_login_sessions_created_at ON login_sessions(created_at DESC)`);
    await queryRunner.query(`
      CREATE UNIQUE INDEX uq_login_sessions_one_active_user
      ON login_sessions(user_id) WHERE status='active'
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX uq_login_sessions_one_pending_user
      ON login_sessions(user_id) WHERE status IN ('pending','approved')
    `);
    await queryRunner.query(`CREATE INDEX idx_refresh_tokens_session_id ON refresh_tokens(session_id)`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS uq_login_sessions_one_pending_user`);
    await queryRunner.query(`DROP INDEX IF EXISTS uq_login_sessions_one_active_user`);
    await queryRunner.query(`DROP INDEX IF EXISTS idx_login_sessions_created_at`);
    await queryRunner.query(`DROP INDEX IF EXISTS idx_login_sessions_user_status`);
    await queryRunner.query(`DROP INDEX IF EXISTS idx_refresh_tokens_session_id`);
    await queryRunner.query(`ALTER TABLE refresh_tokens DROP CONSTRAINT IF EXISTS fk_refresh_tokens_session`);
    await queryRunner.query(`ALTER TABLE refresh_tokens DROP COLUMN IF EXISTS session_id`);
    await queryRunner.query(`DROP TABLE IF EXISTS login_sessions`);
  }
}
