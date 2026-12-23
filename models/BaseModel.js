export class BaseModel {
  #attributes;

  constructor(attributes = {}) {
    this.#attributes = { ...attributes };
    Object.keys(this.#attributes).forEach((key) => {
      Object.defineProperty(this, key, {
        enumerable: true,
        get: () => this.#attributes[key],
      });
    });
  }

  get(key) {
    return this.#attributes[key];
  }

  toJSON() {
    return { ...this.#attributes };
  }

  toFirestore() {
    throw new Error("Model subclasses must implement toFirestore().");
  }
}
