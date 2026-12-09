/** Worker-local, bounded, single-flight cache. Failures are never cached. */
export class SigningCache<T> {
  private readonly ready = new Map<string, T>();
  private readonly pending = new Map<string, Promise<T>>();

  constructor(private readonly capacity: number) {
    if (!Number.isInteger(capacity) || capacity < 1) throw new Error("Invalid signing cache capacity");
  }

  get(key: string, initialize: () => Promise<T>): Promise<T> {
    const active = this.pending.get(key);
    if (active) return active;
    if (this.ready.has(key)) {
      const value = this.ready.get(key) as T;
      this.ready.delete(key);
      this.ready.set(key, value);
      return Promise.resolve(value);
    }
    if (this.pending.size >= this.capacity) return Promise.reject(new Error("Signing initialization capacity reached"));
    const promise = Promise.resolve().then(initialize).then((value) => {
      if (this.ready.size >= this.capacity) {
        const oldest = this.ready.keys().next().value;
        if (oldest !== undefined) this.ready.delete(oldest);
      }
      this.ready.set(key, value);
      return value;
    }).finally(() => { this.pending.delete(key); });
    this.pending.set(key, promise);
    return promise;
  }
}