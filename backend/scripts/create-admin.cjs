
require("dotenv").config();

const readline = require("readline");
const bcrypt = require("bcryptjs");
const { AppDataSource } = require("../dist/config/database");
const { User } = require("../dist/modules/auth/entities/user.entity");
const { Role } = require("../dist/modules/auth/entities/role.entity");

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

function ask(question) {
  return new Promise(resolve => {
    rl.question(question, resolve);
  });
}

async function main() {
  try {
    const username = (await ask("Username: ")).trim().toLowerCase();
    const fullName = (await ask("Ho va ten: ")).trim();
    const password = await ask("Mat khau (toi thieu 12 ky tu): ");

    if (!/^[a-z0-9._-]{3,100}$/.test(username)) {
      throw new Error("Username khong hop le.");
    }

    if (!fullName) {
      throw new Error("Ho ten khong duoc de trong.");
    }

    if (password.length < 12) {
      throw new Error("Mat khau phai co it nhat 12 ky tu.");
    }

    await AppDataSource.initialize();

    const userRepository = AppDataSource.getRepository(User);
    const roleRepository = AppDataSource.getRepository(Role);

    const existingUser = await userRepository.findOne({
      where: { username }
    });

    if (existingUser) {
      throw new Error("Username da ton tai.");
    }

    const adminRole = await roleRepository.findOne({
      where: { code: "ADMIN" }
    });

    if (!adminRole) {
      throw new Error("Khong tim thay role ADMIN.");
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const admin = userRepository.create({
      username,
      fullName,
      passwordHash,
      status: "active",
      mustChangePassword: true,
      roles: [adminRole]
    });

    await userRepository.save(admin);

    console.log("\nTao tai khoan ADMIN thanh cong!");
    console.log("Username:", username);
    console.log("User ID:", admin.id);
    console.log("Yeu cau doi mat khau: Co");
  } catch (error) {
    console.error("\nLoi:", error.message || error);
    process.exitCode = 1;
  } finally {
    if (AppDataSource.isInitialized) {
      await AppDataSource.destroy();
    }

    rl.close();
  }
}

main();
