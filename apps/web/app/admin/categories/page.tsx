'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from '@/components/link';
import { FolderTree, CornerDownRight, ArrowRight, Search, AlertCircle } from 'lucide-react';
import { adminCategoriesApi } from '@/lib/api';
import { PageHeader, Panel, StatCard, EmptyState, LoadingBlock } from '@/components/ui/page';

export default function AdminCategoriesPage() {
  const [categories, setCategories] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [query, setQuery] = useState('');

  useEffect(() => {
    setLoading(true);
    setLoadError(false);
    adminCategoriesApi
      .listFlat()
      .then(setCategories)
      .catch(() => setLoadError(true))
      .finally(() => setLoading(false));
  }, [reloadKey]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return categories;
    const nameById = new Map<string, string>(
      categories.map((category) => [category.id, category.name] as [string, string]),
    );
    return categories.filter((category) => {
      const parentName = category.parentId ? nameById.get(category.parentId) ?? '' : '';
      return `${category.name} ${parentName}`.toLowerCase().includes(needle);
    });
  }, [categories, query]);

  if (loading) {
    return (
      <main className="page-workspace py-6 md:py-8">
        <LoadingBlock label="Loading categories…" />
      </main>
    );
  }

  if (loadError) {
    return (
      <main className="page-workspace py-6 md:py-8">
        <EmptyState
          icon={AlertCircle}
          title="Could not load categories"
          body="Check your connection and try again."
          action={
            <button
              type="button"
              onClick={() => setReloadKey((key) => key + 1)}
              className="btn-primary btn-sm"
            >
              Try again
            </button>
          }
        />
      </main>
    );
  }

  const topLevel = categories.filter((c) => !c.parentId);
  const children = categories.length - topLevel.length;
  const disabled = categories.filter((c) => !c.isActive).length;

  return (
    <main className="page-workspace py-6 md:py-8">
      <PageHeader
        title="Categories"
        description="The services people can search for and offer."
      />

      {categories.length > 0 && (
        <div className="stat-strip">
          <StatCard label="Categories" value={String(categories.length)} sub="Across the whole tree" />
          <StatCard label="Top level" value={String(topLevel.length)} sub="Parent categories" />
          <StatCard label="Subcategories" value={String(children)} sub="Nested under a parent" />
          <StatCard
            label="Disabled"
            tone={disabled > 0 ? 'warning' : 'neutral'}
            value={String(disabled)}
            sub="Hidden from clients"
          />
        </div>
      )}

      {categories.length === 0 ? (
        <EmptyState
          icon={FolderTree}
          title="No categories yet"
          body="Categories are seeded from the API. Once they exist you can attach attributes to each one."
        />
      ) : (
        <Panel
          title="Category tree"
          description="Indented rows are subcategories — they inherit nothing, but they read as nested in search."
          bodyClassName="p-0"
        >
          <div className="flex flex-col gap-3 border-b border-ink-200 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative w-full sm:max-w-xs">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search categories…"
                aria-label="Search categories"
                className="!pl-9"
              />
            </div>
            <p className="text-sm font-medium text-ink-600">
              {filtered.length} of {categories.length} categories
            </p>
          </div>
          <div className="table-wrap">
            <table className="table table-fixed data-table">
              <thead>
                <tr>
                  <th scope="col">Category</th>
                  <th scope="col" className="w-20 sm:w-28">
                    Status
                  </th>
                  <th scope="col" className="w-20 text-right sm:w-40">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="px-4 py-8 text-center text-sm text-ink-600">
                      No categories match “{query.trim()}”.
                    </td>
                  </tr>
                ) : (
                  filtered.map((c) => (
                    <tr key={c.id}>
                      <td className="is-primary">
                        <Link
                          href={`/admin/categories/${c.id}`}
                          className="group inline-flex min-h-11 max-w-full items-center gap-2 md:min-h-0"
                        >
                          {c.parentId && (
                            <CornerDownRight
                              className="h-3.5 w-3.5 shrink-0 text-ink-300"
                              aria-hidden="true"
                            />
                          )}
                          <span
                            className={`truncate text-sm font-semibold group-hover:text-brand-700 ${
                              c.parentId ? 'text-ink-600' : 'text-ink-950'
                            }`}
                          >
                            {c.name}
                          </span>
                        </Link>
                      </td>
                      <td data-label="Status">
                        {c.isActive ? (
                          <span className="badge badge-success">Active</span>
                        ) : (
                          <span className="badge badge-neutral">Disabled</span>
                        )}
                      </td>
                      <td className="text-right is-actions">
                        <Link
                          href={`/admin/categories/${c.id}`}
                          className="btn-secondary btn-sm"
                          aria-label={`Manage attributes for ${c.name}`}
                        >
                          Questions
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </Link>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Panel>
      )}
    </main>
  );
}
