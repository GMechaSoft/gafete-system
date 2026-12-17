import { AsyncLocalStorage } from 'node:async_hooks';
import type { UnitOfWork } from '@core/application';
import type { DataSource, EntityManager } from 'typeorm';

/**
 * `UnitOfWork` on a TypeORM data source (ADR-009 §6, ADR-022 §1).
 *
 * `run` opens a transaction and keeps its `EntityManager` in an `AsyncLocalStorage`, so
 * every repository that reads `entityManager` inside the callback joins that transaction
 * without receiving it as an argument. The transaction commits when the callback resolves
 * and rolls back when it rejects. A nested `run` joins the outer transaction.
 */
export class TypeOrmUnitOfWork implements UnitOfWork {
  readonly #transactions = new AsyncLocalStorage<EntityManager>();

  constructor(private readonly dataSource: DataSource) {}

  /** The manager of the current transaction, or the data source's own outside `run`. */
  get entityManager(): EntityManager {
    return this.#transactions.getStore() ?? this.dataSource.manager;
  }

  run<TResult>(work: () => Promise<TResult>): Promise<TResult> {
    if (this.#transactions.getStore()) return work();
    return this.dataSource.transaction((manager) => this.#transactions.run(manager, work));
  }
}
