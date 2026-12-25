import { MigrationInterface, QueryRunner } from "typeorm";

export class EnsureHouseholdChangeResidentId1770000000000 implements MigrationInterface {
  name = "EnsureHouseholdChangeResidentId1770000000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE household_changes
      ADD COLUMN IF NOT EXISTS resident_id UUID
    `);

    await queryRunner.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1
          FROM pg_constraint
          WHERE conname = 'fk_household_changes_resident'
        ) THEN
          ALTER TABLE household_changes
          ADD CONSTRAINT fk_household_changes_resident
          FOREIGN KEY (resident_id)
          REFERENCES residents(id)
          ON DELETE SET NULL;
        END IF;
      END
      $$;
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_household_changes_resident_date
      ON household_changes(resident_id, effective_date DESC)
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS idx_household_changes_resident_date`);
    // Keep resident_id and its foreign key: older deployments may already rely on them.
  }
}
