import fs from "fs";
import path from "path";
import crypto from "crypto";
import { fileURLToPath } from "url";

import { writeJSON } from "../utils/atomic_json.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const usersFilePath = path.join(__dirname, "../data/users.json");

class User {
  constructor(username, password) {
    this.id = crypto.randomUUID();
    this.username = username;
    this.password = password;
  }

  static findByUsername(username) {
    const users = User.getUsers();
    return users.find((user) => user.username === username);
  }

  static findById(id) {
    const users = User.getUsers();
    return users.find((user) => user.id === id);
  }

  static save(user) {
    if (!user.id) {
      user.id = crypto.randomUUID();
    }
    const users = User.getUsers();
    if (users.some((existing) => existing.username === user.username)) return false;
    users.push(user);
    User.saveUsers(users);
    return true;
  }
  static getUsers() {
    if (!fs.existsSync(usersFilePath)) return [];
    const data = fs.readFileSync(usersFilePath, "utf-8");
    return JSON.parse(data);
  }
  static saveUsers(users) {
    writeJSON(usersFilePath, users);
  }
}

export default User;
