
import {
  MigrationInterface,
  QueryRunner
} from "typeorm";

export class CreateCoreTables1700000000000
  implements MigrationInterface {

  name = "CreateCoreTables1700000000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    // 1. Bảng nhân khẩu
    await queryRunner.query(`
      CREATE TABLE residents (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

        resident_code VARCHAR(30) NOT NULL UNIQUE,

        full_name VARCHAR(150) NOT NULL,
        normalized_name VARCHAR(150),

        birth_date DATE,
        gender VARCHAR(20),

        national_id VARCHAR(20),
        national_id_issue_date DATE,
        national_id_issue_place VARCHAR(255),

        place_of_origin TEXT,
        place_of_birth TEXT,
        permanent_address TEXT,
        temporary_address TEXT,

        ethnicity VARCHAR(100),
        nationality VARCHAR(100) DEFAULT 'Việt Nam',
        religion VARCHAR(100),

        occupation VARCHAR(150),
        workplace VARCHAR(255),

        phone VARCHAR(30),
        email VARCHAR(150),

        marital_status VARCHAR(30),

        status VARCHAR(30) NOT NULL DEFAULT 'active',

        notes TEXT,

        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        archived_at TIMESTAMPTZ,

        CONSTRAINT chk_residents_gender
          CHECK (
            gender IS NULL OR
            gender IN ('male', 'female', 'other')
          ),

        CONSTRAINT chk_residents_status
          CHECK (
            status IN (
              'active',
              'deceased',
              'moved_out',
              'archived'
            )
          ),

        CONSTRAINT chk_residents_marital_status
          CHECK (
            marital_status IS NULL OR
            marital_status IN (
              'single',
              'married',
              'divorced',
              'widowed',
              'other'
            )
          ),

        CONSTRAINT chk_residents_birth_date
          CHECK (
            birth_date IS NULL OR birth_date <= CURRENT_DATE
          )
      );
    `);

    // 2. Bảng hộ gia đình
    await queryRunner.query(`
      CREATE TABLE households (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

        household_code VARCHAR(30) NOT NULL UNIQUE,

        address TEXT NOT NULL,
        hamlet VARCHAR(150),

        household_type VARCHAR(50),

        status VARCHAR(30) NOT NULL DEFAULT 'active',

        notes TEXT,

        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        archived_at TIMESTAMPTZ,

        CONSTRAINT chk_households_status
          CHECK (
            status IN (
              'active',
              'separated',
              'archived'
            )
          )
      );
    `);

    // 3. Bảng thành viên hộ gia đình
    await queryRunner.query(`
      CREATE TABLE household_members (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

        household_id UUID NOT NULL,
        resident_id UUID NOT NULL,

        relationship VARCHAR(50) NOT NULL,
        is_head BOOLEAN NOT NULL DEFAULT FALSE,

        start_date DATE NOT NULL DEFAULT CURRENT_DATE,
        end_date DATE,

        notes TEXT,

        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

        CONSTRAINT fk_household_members_household
          FOREIGN KEY (household_id)
          REFERENCES households(id)
          ON DELETE RESTRICT,

        CONSTRAINT fk_household_members_resident
          FOREIGN KEY (resident_id)
          REFERENCES residents(id)
          ON DELETE RESTRICT,

        CONSTRAINT chk_household_members_dates
          CHECK (
            end_date IS NULL OR end_date >= start_date
          )
      );
    `);

    // Một người chỉ có một hộ hiện tại tại một thời điểm.
    await queryRunner.query(`
      CREATE UNIQUE INDEX uq_household_members_active_resident
      ON household_members(resident_id)
      WHERE end_date IS NULL;
    `);

    // Mỗi hộ chỉ có một chủ hộ hiện tại.
    await queryRunner.query(`
      CREATE UNIQUE INDEX uq_household_members_active_head
      ON household_members(household_id)
      WHERE is_head = TRUE AND end_date IS NULL;
    `);

    await queryRunner.query(`
      CREATE INDEX idx_household_members_household
      ON household_members(household_id);
    `);

    // 4. Lịch sử biến động nhân khẩu
    await queryRunner.query(`
      CREATE TABLE resident_changes (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

        resident_id UUID NOT NULL,

        change_type VARCHAR(50) NOT NULL,
        effective_date DATE NOT NULL,

        previous_value JSONB,
        new_value JSONB,
        details JSONB,

        document_number VARCHAR(100),
        document_date DATE,

        notes TEXT,

        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

        CONSTRAINT fk_resident_changes_resident
          FOREIGN KEY (resident_id)
          REFERENCES residents(id)
          ON DELETE RESTRICT
      );
    `);

    await queryRunner.query(`
      CREATE INDEX idx_resident_changes_resident_date
      ON resident_changes(resident_id, effective_date DESC);
    `);

    await queryRunner.query(`
      CREATE INDEX idx_resident_changes_type
      ON resident_changes(change_type);
    `);

    // 5. Lịch sử biến động hộ gia đình
    await queryRunner.query(`
      CREATE TABLE household_changes (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

        household_id UUID NOT NULL,

        change_type VARCHAR(50) NOT NULL,
        effective_date DATE NOT NULL,

        previous_value JSONB,
        new_value JSONB,
        details JSONB,

        document_number VARCHAR(100),
        document_date DATE,

        notes TEXT,

        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

        CONSTRAINT fk_household_changes_household
          FOREIGN KEY (household_id)
          REFERENCES households(id)
          ON DELETE RESTRICT
      );
    `);

    await queryRunner.query(`
      CREATE INDEX idx_household_changes_household_date
      ON household_changes(household_id, effective_date DESC);
    `);

    await queryRunner.query(`
      CREATE INDEX idx_household_changes_type
      ON household_changes(change_type);
    `);

    // Index tìm kiếm nhân khẩu
    await queryRunner.query(`
      CREATE INDEX idx_residents_full_name
      ON residents(full_name);
    `);

    await queryRunner.query(`
      CREATE INDEX idx_residents_birth_date
      ON residents(birth_date);
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX uq_residents_national_id
      ON residents(national_id)
      WHERE national_id IS NOT NULL AND national_id <> '';
    `);

    await queryRunner.query(`
      CREATE INDEX idx_households_hamlet
      ON households(hamlet);
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS household_changes`);
    await queryRunner.query(`DROP TABLE IF EXISTS resident_changes`);
    await queryRunner.query(`DROP TABLE IF EXISTS household_members`);
    await queryRunner.query(`DROP TABLE IF EXISTS households`);
    await queryRunner.query(`DROP TABLE IF EXISTS residents`);
  }
}
