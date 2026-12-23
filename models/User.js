import { normalizeRole } from "../helpers/roles";
import { BaseModel } from "./BaseModel";

export class User extends BaseModel {
  constructor(attributes = {}) {
    super({ ...attributes, role: normalizeRole(attributes.role) });
  }

  get canManageListings() {
    return true;
  }

  get isAdmin() {
    return this.get("role") === "admin";
  }

  toFirestore() {
    return { ...this.toJSON(), role: normalizeRole(this.get("role")) };
  }
}
