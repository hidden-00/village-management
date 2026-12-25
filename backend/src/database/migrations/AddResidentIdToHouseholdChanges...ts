
import { MigrationInterface, QueryRunner, TableColumn } from "typeorm";

export class AddResidentIdToHouseholdChanges1700000000001
  implements MigrationInterface {

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.addColumn(
      "household_changes",
      new TableColumn({
        name: "resident_id",
        type: "uuid",
        isNullable: true
      })
    );

    await queryRunner.query(`
      ALTER TABLE household_changes
      ADD CONSTRAINT fk_household_changes_resident
      FOREIGN KEY (resident_id)
      REFERENCES residents(id)
      ON DELETE SET NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE household_changes
      DROP CONSTRAINT IF EXISTS fk_household_changes_resident
    `);

    await queryRunner.dropColumn(
      "household_changes",
      "resident_id"
    );
  }
}
