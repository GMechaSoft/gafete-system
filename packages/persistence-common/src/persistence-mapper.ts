/**
 * Converts one aggregate to and from the representation a store keeps (ADR-007).
 * Port of finance-app's `IEntityMapper<TModel, TEntity>`.
 *
 * `TRecord` is whatever the store persists: a TypeORM entity in
 * `persistence-typeorm-base`, a serialized value in `token-store-redis`. There is one
 * stateless mapper per aggregate and store, inside the adapter package that uses it;
 * repositories delegate to it instead of mapping inline.
 */
export interface PersistenceMapper<TDomain, TRecord> {
  /**
   * Rebuilds the aggregate from a stored record through its `reconstitute()` factory,
   * which does not validate: stored data is trusted, so old rows still load after a
   * domain rule changes.
   */
  toDomain(record: TRecord): TDomain;

  /** Copies the aggregate into a new record ready to be stored. */
  toPersistence(domain: TDomain): TRecord;
}
