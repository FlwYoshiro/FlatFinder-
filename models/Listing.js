import { BaseModel } from "./BaseModel";

export class Listing extends BaseModel {
  get ownerUid() {
    return this.get("postedBy") || null;
  }

  toFirestore() {
    return this.toJSON();
  }
}
