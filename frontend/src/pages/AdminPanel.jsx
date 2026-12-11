import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Lock,
  LogOut,
  Watch,
  PackageCheck,
  Clock,
  DollarSign,
  PlusCircle,
  Trash2,
  Edit3,
  ExternalLink,
} from 'lucide-react';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

export default function AdminPanel() {
  const [token, setToken] = useState(() => localStorage.getItem('timezone_admin_token') || '');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');

  const [activeTab, setActiveTab] = useState('orders'); // 'orders' | 'products'
  const [stats, setStats] = useState({
    totalWatches: 0,
    pendingOrders: 0,
    confirmedOrders: 0,
    totalRevenue: 0,
  });
  const [orders, setOrders] = useState([]);
  const [products, setProducts] = useState([]);

  // Add / Edit Product Form State
  const [editingId, setEditingId] = useState(null);
  const [productForm, setProductForm] = useState({
    name: '',
    brand: '',
    price: '',
    description: '',
    image_url: '',
    in_stock: true,
  });
  const [imageFile, setImageFile] = useState(null);
  const [savingProduct, setSavingProduct] = useState(false);

  useEffect(() => {
    if (token) {
      loadAdminData();
    }
  }, [token]);

  async function loadAdminData() {
    try {
      const headers = { Authorization: `Bearer ${token}` };
      const [statsRes, ordersRes, productsRes] = await Promise.all([
        fetch(`${API_URL}/api/admin/stats`, { headers }),
        fetch(`${API_URL}/api/orders`, { headers }),
        fetch(`${API_URL}/api/products`),
      ]);

      if (statsRes.status === 401 || statsRes.status === 403) {
        handleLogout();
        return;
      }

      setStats(await statsRes.json());
      setOrders(await ordersRes.json());
      setProducts(await productsRes.json());
    } catch (err) {
      console.error('Failed to load admin dashboard:', err);
    }
  }

  async function handleLogin(e) {
    e.preventDefault();
    setLoginError('');
    try {
      const res = await fetch(`${API_URL}/api/admin/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Login failed');

      localStorage.setItem('timezone_admin_token', data.token);
      setToken(data.token);
    } catch (err) {
      setLoginError(err.message);
    }
  }

  function handleLogout() {
    localStorage.removeItem('timezone_admin_token');
    setToken('');
  }

  // Update Order Status
  async function handleStatusChange(orderId, newStatus) {
    try {
      await fetch(`${API_URL}/api/orders/${orderId}/status`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status: newStatus }),
      });
      loadAdminData();
    } catch (err) {
      alert('Failed to update order status');
    }
  }

  // Add or Update Watch
  async function handleSaveProduct(e) {
    e.preventDefault();
    setSavingProduct(true);
    try {
      const formData = new FormData();
      formData.append('name', productForm.name);
      formData.append('brand', productForm.brand);
      formData.append('price', productForm.price);
      formData.append('description', productForm.description);
      formData.append('image_url', productForm.image_url);
      formData.append('in_stock', productForm.in_stock ? '1' : '0');
      if (imageFile) {
        formData.append('image', imageFile);
      }

      const url = editingId
        ? `${API_URL}/api/products/${editingId}`
        : `${API_URL}/api/products`;
      const method = editingId ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to save watch');

      resetProductForm();
      loadAdminData();
    } catch (err) {
      alert(err.message);
    } finally {
      setSavingProduct(false);
    }
  }

  function startEditProduct(watch) {
    setEditingId(watch.id);
    setProductForm({
      name: watch.name,
      brand: watch.brand,
      price: watch.price,
      description: watch.description || '',
      image_url: watch.image_url,
      in_stock: Boolean(watch.in_stock),
    });
    setImageFile(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function resetProductForm() {
    setEditingId(null);
    setProductForm({
      name: '',
      brand: '',
      price: '',
      description: '',
      image_url: '',
      in_stock: true,
    });
    setImageFile(null);
  }

  async function handleDeleteProduct(id) {
    if (!window.confirm('Delete this watch from your store?')) return;
    try {
      await fetch(`${API_URL}/api/products/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      loadAdminData();
    } catch (err) {
      alert('Failed to delete watch');
    }
  }

  // ================= ADMIN LOGIN VIEW =================
  if (!token) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 px-4">
        <form
          onSubmit={handleLogin}
          className="w-full max-w-sm rounded-2xl border border-slate-800 bg-slate-900 p-7 text-white shadow-xl"
        >
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-amber-500 text-slate-950">
            <Lock className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-center text-xl font-bold">TimeZone Admin</h2>
          <p className="mt-1 text-center text-xs text-slate-400">
            Authorized Store Owner Access Only
          </p>

          {loginError && (
            <div className="mt-4 rounded-xl bg-red-500/20 p-3 text-xs text-red-300">
              {loginError}
            </div>
          )}

          <div className="mt-5 space-y-4">
            <div>
              <label className="mb-1 block text-xs text-slate-300">Admin Email</label>
              <input
                type="email"
                required
                placeholder="admin@timezone.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2.5 text-sm text-white focus:border-amber-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs text-slate-300">Password</label>
              <input
                type="password"
                required
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2.5 text-sm text-white focus:border-amber-500 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              className="w-full rounded-xl bg-amber-500 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400 cursor-pointer"
            >
              Sign In to Dashboard
            </button>
          </div>
        </form>
      </div>
    );
  }

  // ================= PROTECTED ADMIN DASHBOARD =================
  return (
    <div className="min-h-screen bg-slate-100 text-slate-900">
      {/* Top Bar */}
      <header className="bg-slate-950 text-white shadow">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
          <div className="flex items-center gap-2">
            <Watch className="h-6 w-6 text-amber-400" />
            <span className="text-lg font-bold">TimeZone Admin Panel</span>
          </div>

          <div className="flex items-center gap-3">
            <Link
              to="/"
              className="flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
            >
              <span>View Store</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>
            <button
              onClick={handleLogout}
              className="flex items-center gap-1.5 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-500 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Logout</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8">
        {/* Summary Stats */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            icon={<Watch className="h-5 w-5 text-amber-600" />}
            label="Total Watches"
            value={stats.totalWatches}
          />
          <StatCard
            icon={<Clock className="h-5 w-5 text-orange-600" />}
            label="Pending Orders"
            value={stats.pendingOrders}
          />
          <StatCard
            icon={<PackageCheck className="h-5 w-5 text-emerald-600" />}
            label="Confirmed Orders"
            value={stats.confirmedOrders}
          />
          <StatCard
            icon={<DollarSign className="h-5 w-5 text-blue-600" />}
            label="Total Revenue"
            value={`$${Number(stats.totalRevenue).toFixed(2)}`}
          />
        </div>

        {/* Navigation Tabs */}
        <div className="mt-8 flex gap-2 border-b border-slate-300">
          <button
            onClick={() => setActiveTab('orders')}
            className={`rounded-t-xl px-5 py-2.5 text-sm font-bold cursor-pointer ${
              activeTab === 'orders'
                ? 'bg-white text-slate-950 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Customer Orders ({orders.length})
          </button>
          <button
            onClick={() => setActiveTab('products')}
            className={`rounded-t-xl px-5 py-2.5 text-sm font-bold cursor-pointer ${
              activeTab === 'products'
                ? 'bg-white text-slate-950 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Manage Watches ({products.length})
          </button>
        </div>

        {/* TAB 1: ORDERS MANAGEMENT */}
        {activeTab === 'orders' && (
          <div className="rounded-b-2xl rounded-tr-2xl bg-white p-6 shadow-sm">
            {orders.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">
                No customer orders yet.
              </p>
            ) : (
              <div className="space-y-4">
                {orders.map((order) => (
                  <div
                    key={order.id}
                    className="rounded-xl border border-slate-200 p-4 transition hover:border-slate-300"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-extrabold">
                            Order #{order.id}
                          </span>
                          <StatusBadge status={order.status} />
                        </div>
                        <p className="mt-1 text-xs text-slate-600">
                          <strong>{order.customer_name}</strong> • 📞 {order.phone} •{' '}
                          {order.city}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          Address: {order.address}
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="mr-2 text-base font-extrabold text-slate-900">
                          ${Number(order.total_amount).toFixed(2)}
                        </span>
                        <select
                          value={order.status}
                          onChange={(e) => handleStatusChange(order.id, e.target.value)}
                          className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-semibold focus:border-amber-500 focus:outline-none cursor-pointer"
                        >
                          <option value="Pending">Pending</option>
                          <option value="Confirmed">Confirmed</option>
                          <option value="Delivered">Delivered</option>
                          <option value="Cancelled">Cancelled</option>
                        </select>
                      </div>
                    </div>

                    {/* Ordered Watches List */}
                    <div className="mt-3 flex flex-wrap gap-2">
                      {order.items?.map((item, idx) => (
                        <span
                          key={idx}
                          className="rounded-lg bg-slate-100 px-3 py-1 text-xs text-slate-700"
                        >
                          {item.product_name || 'Watch'} × <strong>{item.quantity}</strong> ($
                          {Number(item.price).toFixed(2)})
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: MANAGE WATCHES (CRUD) */}
        {activeTab === 'products' && (
          <div className="rounded-b-2xl rounded-tr-2xl bg-white p-6 shadow-sm">
            {/* Add / Edit Watch Form */}
            <form
              onSubmit={handleSaveProduct}
              className="mb-8 rounded-2xl border border-slate-200 bg-slate-50 p-5"
            >
              <h3 className="flex items-center gap-2 text-base font-bold">
                <PlusCircle className="h-5 w-5 text-amber-600" />
                <span>{editingId ? 'Edit Watch Details' : 'Add New Watch'}</span>
              </h3>

              <div className="mt-4 grid gap-4 sm:grid-cols-3">
                <input
                  type="text"
                  required
                  placeholder="Watch Name (e.g. Daytona Gold)"
                  value={productForm.name}
                  onChange={(e) =>
                    setProductForm({ ...productForm, name: e.target.value })
                  }
                  className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm"
                />
                <input
                  type="text"
                  required
                  placeholder="Brand (e.g. Rolex, Casio)"
                  value={productForm.brand}
                  onChange={(e) =>
                    setProductForm({ ...productForm, brand: e.target.value })
                  }
                  className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm"
                />
                <input
                  type="number"
                  step="0.01"
                  required
                  placeholder="Price ($)"
                  value={productForm.price}
                  onChange={(e) =>
                    setProductForm({ ...productForm, price: e.target.value })
                  }
                  className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm"
                />
              </div>

              <div className="mt-3 grid gap-4 sm:grid-cols-2">
                <input
                  type="text"
                  placeholder="Image URL (or upload a file on the right)"
                  value={productForm.image_url}
                  onChange={(e) =>
                    setProductForm({ ...productForm, image_url: e.target.value })
                  }
                  className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm"
                />
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setImageFile(e.target.files[0])}
                  className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs"
                />
              </div>

              <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center">
                <input
                  type="text"
                  placeholder="Short description..."
                  value={productForm.description}
                  onChange={(e) =>
                    setProductForm({ ...productForm, description: e.target.value })
                  }
                  className="flex-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm"
                />

                <label className="flex items-center gap-2 text-xs font-semibold">
                  <input
                    type="checkbox"
                    checked={productForm.in_stock}
                    onChange={(e) =>
                      setProductForm({ ...productForm, in_stock: e.target.checked })
                    }
                  />
                  <span>In Stock</span>
                </label>

                <div className="flex gap-2">
                  {editingId && (
                    <button
                      type="button"
                      onClick={resetProductForm}
                      className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold hover:bg-slate-200 cursor-pointer"
                    >
                      Cancel
                    </button>
                  )}
                  <button
                    type="submit"
                    disabled={savingProduct}
                    className="rounded-xl bg-slate-950 px-5 py-2 text-xs font-bold text-white hover:bg-amber-500 hover:text-slate-950 cursor-pointer"
                  >
                    {savingProduct
                      ? 'Saving...'
                      : editingId
                      ? 'Update Watch'
                      : 'Add Watch'}
                  </button>
                </div>
              </div>
            </form>

            {/* Existing Watches List */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {products.map((watch) => (
                <div
                  key={watch.id}
                  className="flex items-center gap-3 rounded-xl border border-slate-200 p-3"
                >
                  <img
                    src={watch.image_url}
                    alt={watch.name}
                    className="h-16 w-16 rounded-lg object-cover"
                  />
                  <div className="flex-1">
                    <h4 className="text-sm font-bold">{watch.name}</h4>
                    <p className="text-xs text-slate-500">
                      {watch.brand} • ${Number(watch.price).toFixed(2)}
                    </p>
                    <span
                      className={`mt-1 inline-block rounded px-1.5 py-0.5 text-[10px] font-bold ${
                        watch.in_stock
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-red-100 text-red-700'
                      }`}
                    >
                      {watch.in_stock ? 'In Stock' : 'Out of Stock'}
                    </span>
                  </div>
                  <div className="flex flex-col gap-2">
                    <button
                      onClick={() => startEditProduct(watch)}
                      className="rounded-lg bg-slate-100 p-1.5 text-slate-700 hover:bg-amber-100 cursor-pointer"
                      title="Edit"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => handleDeleteProduct(watch.id)}
                      className="rounded-lg bg-red-50 p-1.5 text-red-600 hover:bg-red-100 cursor-pointer"
                      title="Delete"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

function StatCard({ icon, label, value }) {
  return (
    <div className="flex items-center gap-4 rounded-2xl bg-white p-5 shadow-sm">
      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100">
        {icon}
      </div>
      <div>
        <p className="text-xs text-slate-500">{label}</p>
        <p className="text-xl font-extrabold text-slate-900">{value}</p>
      </div>
    </div>
  );
}

function StatusBadge({ status }) {
  const styles = {
    Pending: 'bg-amber-100 text-amber-800',
    Confirmed: 'bg-blue-100 text-blue-800',
    Delivered: 'bg-emerald-100 text-emerald-800',
    Cancelled: 'bg-red-100 text-red-800',
  };
  return (
    <span
      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
        styles[status] || 'bg-slate-100 text-slate-700'
      }`}
    >
      {status}
    </span>
  );
}