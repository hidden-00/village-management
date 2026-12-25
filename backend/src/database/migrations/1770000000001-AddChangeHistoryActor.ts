import { MigrationInterface, QueryRunner } from "typeorm";

export class AddChangeHistoryActor1770000000001 implements MigrationInterface {
  name = "AddChangeHistoryActor1770000000001";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE household_changes
      ADD COLUMN IF NOT EXISTS created_by UUID
    `);
    await queryRunner.query(`
      ALTER TABLE resident_changes
      ADD COLUMN IF NOT EXISTS created_by UUID
    `);

    await queryRunner.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_household_changes_created_by') THEN
          ALTER TABLE household_changes
          ADD CONSTRAINT fk_household_changes_created_by
          FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_resident_changes_created_by') THEN
          ALTER TABLE resident_changes
          ADD CONSTRAINT fk_resident_changes_created_by
          FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL;
        END IF;
      END
      $$;
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_household_changes_created_by
      ON household_changes(created_by)
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_resident_changes_created_by
      ON resident_changes(created_by)
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS idx_household_changes_created_by`);
    await queryRunner.query(`DROP INDEX IF EXISTS idx_resident_changes_created_by`);
    await queryRunner.query(`ALTER TABLE household_changes DROP CONSTRAINT IF EXISTS fk_household_changes_created_by`);
    await queryRunner.query(`ALTER TABLE resident_changes DROP CONSTRAINT IF EXISTS fk_resident_changes_created_by`);
    await queryRunner.query(`ALTER TABLE household_changes DROP COLUMN IF EXISTS created_by`);
    await queryRunner.query(`ALTER TABLE resident_changes DROP COLUMN IF EXISTS created_by`);
  }
}
