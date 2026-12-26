import { MigrationInterface, QueryRunner } from "typeorm";

export class CreateReportData1770000000004 implements MigrationInterface {
  name = "CreateReportData1770000000004";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE household_classifications (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        household_id UUID NOT NULL REFERENCES households(id) ON DELETE RESTRICT,
        classification VARCHAR(30) NOT NULL
          CHECK (classification IN ('poor', 'near_poor', 'average', 'other')),
        effective_from DATE NOT NULL,
        effective_to DATE,
        decision_number VARCHAR(100),
        decision_date DATE,
        notes TEXT,
        created_by UUID REFERENCES users(id) ON DELETE SET NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        CONSTRAINT chk_household_classification_dates
          CHECK (effective_to IS NULL OR effective_to >= effective_from)
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX uq_household_classification_open
      ON household_classifications(household_id)
      WHERE effective_to IS NULL
    `);
    await queryRunner.query(`
      CREATE INDEX idx_household_classifications_effective
      ON household_classifications(household_id, effective_from DESC, effective_to)
    `);
    await queryRunner.query(`
      INSERT INTO permissions(code, name, description)
      VALUES ('reports.view', 'Xem báo cáo thống kê', 'Xem trước và xuất các báo cáo thống kê')
      ON CONFLICT (code) DO NOTHING
    `);
    await queryRunner.query(`
      INSERT INTO role_permissions(role_id, permission_id)
      SELECT DISTINCT rp.role_id, p.id
      FROM role_permissions rp
      JOIN permissions source_permission ON source_permission.id = rp.permission_id
        AND source_permission.code IN ('residents.view', 'households.view')
      CROSS JOIN permissions p
      WHERE p.code = 'reports.view'
      ON CONFLICT DO NOTHING
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DELETE FROM role_permissions WHERE permission_id IN (SELECT id FROM permissions WHERE code = 'reports.view')`);
    await queryRunner.query(`DELETE FROM permissions WHERE code = 'reports.view'`);
    await queryRunner.query(`DROP TABLE IF EXISTS household_classifications`);
  }
}
