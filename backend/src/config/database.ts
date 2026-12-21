
import "reflect-metadata";
import dotenv from "dotenv";
import { DataSource } from "typeorm";

dotenv.config();

export const AppDataSource = new DataSource({
  type: "postgres",

  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 5432),

  username: process.env.DB_USERNAME,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_DATABASE,

  synchronize: false,
  logging: process.env.NODE_ENV === "development",

  entities: [
    // Sẽ đăng ký các Entity tại đây
  ],

  migrations: [
    // Sẽ đăng ký các Migration tại đây
  ],

  migrationsTableName: "typeorm_migrations",

  extra: {
    max: 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 5000
  }
});
