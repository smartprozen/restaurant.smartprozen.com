import type { Metadata } from 'next';
import Link from 'next/link';
import { CheckCircle2, Pencil, Plus } from 'lucide-react';
import { deleteCategory, deleteMenuItem, saveCategory, saveMenuItem, toggleItemAvailability } from '@/app/admin/actions';
import { formatMoney } from '@/lib/format';
import { getCategories, getMenuItems } from '@/lib/queries';
import { getAdminScope } from '@/lib/tenant';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'Menu' };

export default async function AdminMenuPage({
  searchParams,
}: {
  searchParams: Promise<{ edit?: string; editCat?: string; saved?: string; deleted?: string; error?: string }>;
}) {
  const { edit, editCat, saved, deleted, error } = await searchParams;
  const scope = await getAdminScope();
  const items = getMenuItems(scope.tenantId);
  const categories = getCategories(scope.tenantId);
  const editing = edit ? items.find((item) => item.id === Number(edit)) : undefined;
  const editingCat = editCat ? categories.find((category) => category.id === Number(editCat)) : undefined;
  const counts = new Map<number, number>();
  for (const item of items) counts.set(item.categoryId, (counts.get(item.categoryId) ?? 0) + 1);

  return (
    <>
      <div className="page-head">
        <div>
          <span className="page-eyebrow">Storefront content</span>
          <h1>Menu</h1>
          <p>Add dishes, change prices and keep categories tidy.</p>
        </div>
        <div className="page-head__actions">
          <Link href="/menu" target="_blank" className="abtn abtn--ghost">
            View menu
          </Link>
        </div>
      </div>

      {saved ? (
        <div className="flash flash--ok">
          <CheckCircle2 size={17} /> {saved === 'category' ? 'Category saved.' : 'Dish saved.'}
        </div>
      ) : null}
      {deleted ? (
        <div className="flash flash--ok">
          <CheckCircle2 size={17} /> Dish deleted.
        </div>
      ) : null}
      {error ? <div className="flash flash--error">{error}</div> : null}

      <div className="admin-two-col">
        <section className="card">
          <div className="card-head">
            <h2>Dishes</h2>
            <span className="card-count">{items.length} items</span>
          </div>
          {items.length === 0 ? (
            <div className="empty">
              <p>No dishes yet. Add your first dish with the form.</p>
            </div>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Dish</th>
                    <th>Category</th>
                    <th>Price</th>
                    <th>Cost</th>
                    <th>Status</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => (
                    <tr key={item.id} className={item.available ? '' : 'row-muted'}>
                      <td>
                        <span className="cell-art" aria-hidden="true">
                          {item.image}
                        </span>
                        <strong>{item.name}</strong>
                        <small>
                          {item.badge ? `${item.badge} · ` : ''}
                          {item.isVeg ? 'Veg · ' : ''}
                          {item.featured ? 'Featured' : ''}
                        </small>
                      </td>
                      <td>{item.categoryName}</td>
                      <td>
                        <strong>{formatMoney(item.price)}</strong>
                      </td>
                      <td>{formatMoney(item.costPrice)}</td>
                      <td>
                        <span className={`stock-badge ${item.available ? 'stock-badge--ok' : 'stock-badge--low'}`}>
                          {item.available ? 'Available' : 'Sold out'}
                        </span>
                      </td>
                      <td>
                        <div className="row-actions">
                          <Link href={`/admin/menu?edit=${item.id}`} className="abtn abtn--ghost abtn--sm">
                            <Pencil size={13} /> Edit
                          </Link>
                          <form action={toggleItemAvailability.bind(null, item.id)}>
                            <button type="submit" className="abtn abtn--ghost abtn--sm">
                              {item.available ? 'Mark sold out' : 'Make available'}
                            </button>
                          </form>
                          <form action={deleteMenuItem.bind(null, item.id)}>
                            <button type="submit" className="abtn abtn--danger abtn--sm">
                              Delete
                            </button>
                          </form>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <div className="stack">
          <section className="card">
            <div className="card-head">
              <h2>{editing ? 'Edit dish' : 'Add a dish'}</h2>
              {editing ? (
                <Link href="/admin/menu" className="text-link">
                  Cancel edit
                </Link>
              ) : null}
            </div>
            <form action={saveMenuItem} className="admin-form">
              <input type="hidden" name="id" value={editing?.id ?? 0} />
              <div className="admin-field">
                <label htmlFor="dish-name">Dish name</label>
                <input id="dish-name" name="name" type="text" required minLength={2} maxLength={100} defaultValue={editing?.name ?? ''} placeholder="Chicken Dum Biryani" />
              </div>
              <div className="form-grid">
                <div className="admin-field">
                  <label htmlFor="dish-category">Category</label>
                  <select id="dish-category" name="categoryId" defaultValue={editing?.categoryId ?? categories[0]?.id ?? ''} required>
                    {categories.map((category) => (
                      <option key={category.id} value={category.id}>
                        {category.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="admin-field">
                  <label htmlFor="dish-sort">Sort order</label>
                  <input id="dish-sort" name="sortOrder" type="number" defaultValue={editing?.sortOrder ?? 0} />
                </div>
              </div>
              <div className="admin-field">
                <label htmlFor="dish-desc">Description</label>
                <textarea id="dish-desc" name="description" rows={2} maxLength={400} defaultValue={editing?.description ?? ''} placeholder="Short, tasty description" />
              </div>
              <div className="form-grid form-grid--3">
                <div className="admin-field">
                  <label htmlFor="dish-price">Price (৳)</label>
                  <input id="dish-price" name="price" type="number" min="1" step="0.01" required defaultValue={editing?.price ?? ''} />
                </div>
                <div className="admin-field">
                  <label htmlFor="dish-cost">Cost (৳)</label>
                  <input id="dish-cost" name="costPrice" type="number" min="0" step="0.01" defaultValue={editing?.costPrice ?? 0} />
                </div>
                <div className="admin-field">
                  <label htmlFor="dish-icon">Icon</label>
                  <input id="dish-icon" name="image" type="text" maxLength={8} defaultValue={editing?.image ?? '🍽️'} placeholder="🍔" />
                </div>
              </div>
              <div className="form-grid">
                <div className="admin-field">
                  <label htmlFor="dish-badge">Badge</label>
                  <input id="dish-badge" name="badge" type="text" maxLength={24} defaultValue={editing?.badge ?? ''} placeholder="Popular, New, Spicy" />
                </div>
              </div>
              <div className="check-row">
                <label>
                  <input type="checkbox" name="available" defaultChecked={editing ? editing.available : true} /> Available
                </label>
                <label>
                  <input type="checkbox" name="featured" defaultChecked={editing?.featured ?? false} /> Featured
                </label>
                <label>
                  <input type="checkbox" name="isVeg" defaultChecked={editing?.isVeg ?? false} /> Vegetarian
                </label>
              </div>
              <button type="submit" className="abtn abtn--primary abtn--block">
                <Plus size={16} /> {editing ? 'Save changes' : 'Add dish'}
              </button>
            </form>
          </section>

          <section className="card" id="categories">
            <div className="card-head">
              <h2>Categories</h2>
              <span className="card-count">{categories.length}</span>
            </div>
            <ul className="cat-list">
              {categories.map((category) => (
                <li key={category.id}>
                  <span className="cat-list__icon" aria-hidden="true">
                    {category.icon}
                  </span>
                  <div className="cat-list__info">
                    <strong>{category.name}</strong>
                    <small>
                      {counts.get(category.id) ?? 0} dishes · {category.active ? 'Visible' : 'Hidden'}
                    </small>
                  </div>
                  <div className="row-actions">
                    <Link href={`/admin/menu?editCat=${category.id}#categories`} className="abtn abtn--ghost abtn--sm">
                      Edit
                    </Link>
                    <form action={deleteCategory.bind(null, category.id)}>
                      <button type="submit" className="abtn abtn--danger abtn--sm">
                        Delete
                      </button>
                    </form>
                  </div>
                </li>
              ))}
            </ul>

            <form action={saveCategory} className="admin-form admin-form--compact">
              <input type="hidden" name="id" value={editingCat?.id ?? 0} />
              <div className="card-head">
                <h3>{editingCat ? `Edit “${editingCat.name}”` : 'Add a category'}</h3>
                {editingCat ? (
                  <Link href="/admin/menu#categories" className="text-link">
                    Cancel
                  </Link>
                ) : null}
              </div>
              <div className="form-grid form-grid--3">
                <div className="admin-field">
                  <label htmlFor="cat-icon">Icon</label>
                  <input id="cat-icon" name="icon" type="text" maxLength={8} defaultValue={editingCat?.icon ?? '🍽️'} />
                </div>
                <div className="admin-field admin-field--span2">
                  <label htmlFor="cat-name">Name</label>
                  <input id="cat-name" name="name" type="text" required minLength={2} maxLength={60} defaultValue={editingCat?.name ?? ''} placeholder="Desserts" />
                </div>
              </div>
              <div className="form-grid">
                <div className="admin-field">
                  <label htmlFor="cat-desc">Short description</label>
                  <input id="cat-desc" name="description" type="text" maxLength={160} defaultValue={editingCat?.description ?? ''} />
                </div>
                <div className="admin-field">
                  <label htmlFor="cat-sort">Sort order</label>
                  <input id="cat-sort" name="sortOrder" type="number" defaultValue={editingCat?.sortOrder ?? categories.length + 1} />
                </div>
              </div>
              <div className="check-row">
                <label>
                  <input type="checkbox" name="active" defaultChecked={editingCat ? editingCat.active : true} /> Visible on site
                </label>
              </div>
              <button type="submit" className="abtn abtn--primary abtn--block">
                {editingCat ? 'Save category' : 'Add category'}
              </button>
            </form>
          </section>
        </div>
      </div>
    </>
  );
}
