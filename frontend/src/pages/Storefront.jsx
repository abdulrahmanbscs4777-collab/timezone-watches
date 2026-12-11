import { useEffect, useState } from 'react';
import {
  Watch,
  ShoppingBag,
  Search,
  X,
  Plus,
  Minus,
  Trash2,
  CheckCircle2,
  Truck,
  ShieldCheck,
} from 'lucide-react';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

export default function Storefront() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedBrand, setSelectedBrand] = useState('All');

  // Shopping Cart persisted in localStorage
  const [cart, setCart] = useState(() => {
    try {
      const saved = localStorage.getItem('timezone_cart');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutStep, setCheckoutStep] = useState('cart'); // 'cart' | 'checkout' | 'confirmed'
  const [orderConfirmation, setOrderConfirmation] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Guest Checkout Form State
  const [form, setForm] = useState({
    customer_name: '',
    phone: '',
    city: '',
    address: '',
  });

  useEffect(() => {
    localStorage.setItem('timezone_cart', JSON.stringify(cart));
  }, [cart]);

  useEffect(() => {
    fetchProducts();
  }, []);

  async function fetchProducts() {
    try {
      setLoading(true);
      const res = await fetch(`${API_URL}/api/products`);
      const data = await res.json();
      setProducts(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Error loading products:', err);
    } finally {
      setLoading(false);
    }
  }

  // Dynamic brand list
  const brands = ['All', ...new Set(products.map((p) => p.brand))];

  const filteredProducts = products.filter((p) => {
    const matchesBrand = selectedBrand === 'All' || p.brand === selectedBrand;
    const term = search.toLowerCase();
    const matchesSearch =
      p.name.toLowerCase().includes(term) ||
      p.brand.toLowerCase().includes(term) ||
      (p.description && p.description.toLowerCase().includes(term));
    return matchesBrand && matchesSearch;
  });

  // Cart Actions
  function addToCart(product) {
    setCart((prev) => {
      const existing = prev.find((item) => item.id === product.id);
      if (existing) {
        return prev.map((item) =>
          item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item
        );
      }
      return [...prev, { ...product, quantity: 1 }];
    });
    setCheckoutStep('cart');
    setCartOpen(true);
  }

  function updateQuantity(id, delta) {
    setCart((prev) =>
      prev
        .map((item) =>
          item.id === id ? { ...item, quantity: item.quantity + delta } : item
        )
        .filter((item) => item.quantity > 0)
    );
  }

  function removeFromCart(id) {
    setCart((prev) => prev.filter((item) => item.id !== id));
  }

  const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);
  const totalAmount = cart.reduce(
    (sum, item) => sum + Number(item.price) * item.quantity,
    0
  );

  // Guest Checkout Submit
  async function handlePlaceOrder(e) {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);

    try {
      const payload = {
        ...form,
        items: cart.map((item) => ({
          product_id: item.id,
          quantity: item.quantity,
          price: Number(item.price),
        })),
      };

      const res = await fetch(`${API_URL}/api/orders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || 'Failed to place order');
      }

      setOrderConfirmation({
        orderId: data.orderId,
        customer_name: form.customer_name,
        phone: form.phone,
        city: form.city,
        address: form.address,
        total_amount: data.total_amount,
      });
      setCart([]);
      setForm({ customer_name: '', phone: '', city: '', address: '' });
      setCheckoutStep('confirmed');
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 bg-slate-950 text-white shadow-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500 text-slate-950">
              <Watch className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight">TimeZone Watches</h1>
              <p className="text-xs text-slate-400">Authentic Luxury Timepieces</p>
            </div>
          </div>

          <button
            onClick={() => {
              setCheckoutStep('cart');
              setCartOpen(true);
            }}
            className="relative flex items-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-amber-400 cursor-pointer"
          >
            <ShoppingBag className="h-5 w-5" />
            <span>Cart</span>
            {totalItems > 0 && (
              <span className="ml-1 rounded-full bg-slate-950 px-2 py-0.5 text-xs font-bold text-amber-400">
                {totalItems}
              </span>
            )}
          </button>
        </div>
      </header>

      {/* Hero Section */}
      <section className="bg-gradient-to-br from-slate-900 via-slate-950 to-slate-900 py-14 text-white">
        <div className="mx-auto max-w-6xl px-4 text-center">
          <span className="inline-block rounded-full border border-amber-500/40 bg-amber-500/10 px-4 py-1 text-xs font-medium uppercase tracking-widest text-amber-400">
            Cash on Delivery Available
          </span>
          <h2 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-5xl">
            Precision Crafted for Every Moment
          </h2>
          <p className="mx-auto mt-3 max-w-2xl text-sm text-slate-300 sm:text-base">
            Explore our curated collection of classic and modern wristwatches. Order in seconds with fast doorstep delivery—no account required.
          </p>

          {/* Search & Brand Filter */}
          <div className="mx-auto mt-8 flex max-w-2xl flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-3.5 h-5 w-5 text-slate-400" />
              <input
                type="text"
                placeholder="Search watches by name or brand..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-800/80 py-3 pl-11 pr-4 text-sm text-white placeholder-slate-400 focus:border-amber-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Brand Filter Pills */}
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            {brands.map((brand) => (
              <button
                key={brand}
                onClick={() => setSelectedBrand(brand)}
                className={`rounded-full px-4 py-1.5 text-xs font-semibold transition cursor-pointer ${
                  selectedBrand === brand
                    ? 'bg-amber-500 text-slate-950'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                {brand}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Watches Grid */}
      <main className="mx-auto max-w-6xl px-4 py-12">
        {loading ? (
          <p className="text-center text-slate-500">Loading watches...</p>
        ) : filteredProducts.length === 0 ? (
          <p className="text-center text-slate-500">No watches match your search.</p>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {filteredProducts.map((watch) => {
              const inStock = Boolean(watch.in_stock);
              return (
                <div
                  key={watch.id}
                  className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:shadow-md"
                >
                  <div className="relative h-56 w-full bg-slate-100">
                    <img
                      src={watch.image_url}
                      alt={watch.name}
                      className="h-full w-full object-cover"
                    />
                    <span className="absolute left-3 top-3 rounded-lg bg-slate-950/85 px-2.5 py-1 text-xs font-semibold text-amber-400">
                      {watch.brand}
                    </span>
                    {!inStock && (
                      <span className="absolute right-3 top-3 rounded-lg bg-red-600 px-2.5 py-1 text-xs font-semibold text-white">
                        Out of Stock
                      </span>
                    )}
                  </div>

                  <div className="flex flex-1 flex-col p-4">
                    <h3 className="text-base font-bold text-slate-900">{watch.name}</h3>
                    <p className="mt-1 line-clamp-2 flex-1 text-xs text-slate-500">
                      {watch.description}
                    </p>

                    <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                      <span className="text-lg font-extrabold text-slate-900">
                        ${Number(watch.price).toFixed(2)}
                      </span>
                      <button
                        disabled={!inStock}
                        onClick={() => addToCart(watch)}
                        className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                          inStock
                            ? 'bg-slate-900 text-white hover:bg-amber-500 hover:text-slate-950 cursor-pointer'
                            : 'cursor-not-allowed bg-slate-200 text-slate-400'
                        }`}
                      >
                        {inStock ? 'Add to Cart' : 'Unavailable'}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white py-6 text-center text-xs text-slate-500">
        © {new Date().getFullYear()} TimeZone Watches. All rights reserved.
      </footer>

      {/* Slide-Over Cart & Guest Checkout Drawer */}
      {cartOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-xs">
          <div className="flex h-full w-full max-w-md flex-col bg-white shadow-2xl">
            {/* Drawer Header */}
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <h3 className="text-lg font-bold">
                {checkoutStep === 'cart' && `Your Cart (${totalItems})`}
                {checkoutStep === 'checkout' && 'Guest Checkout'}
                {checkoutStep === 'confirmed' && 'Order Confirmed'}
              </h3>
              <button
                onClick={() => setCartOpen(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Step 1: Cart Items */}
            {checkoutStep === 'cart' && (
              <>
                <div className="flex-1 overflow-y-auto p-5">
                  {cart.length === 0 ? (
                    <div className="py-16 text-center text-slate-400">
                      <ShoppingBag className="mx-auto mb-3 h-12 w-12 opacity-40" />
                      <p>Your cart is currently empty.</p>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {cart.map((item) => (
                        <div
                          key={item.id}
                          className="flex items-center gap-3 rounded-xl border border-slate-200 p-3"
                        >
                          <img
                            src={item.image_url}
                            alt={item.name}
                            className="h-16 w-16 rounded-lg object-cover"
                          />
                          <div className="flex-1">
                            <h4 className="text-sm font-bold">{item.name}</h4>
                            <p className="text-xs text-slate-500">
                              ${Number(item.price).toFixed(2)} each
                            </p>
                            <div className="mt-2 flex items-center gap-2">
                              <button
                                onClick={() => updateQuantity(item.id, -1)}
                                className="rounded-md border border-slate-300 p-1 hover:bg-slate-100 cursor-pointer"
                              >
                                <Minus className="h-3 w-3" />
                              </button>
                              <span className="text-xs font-bold">{item.quantity}</span>
                              <button
                                onClick={() => updateQuantity(item.id, 1)}
                                className="rounded-md border border-slate-300 p-1 hover:bg-slate-100 cursor-pointer"
                              >
                                <Plus className="h-3 w-3" />
                              </button>
                            </div>
                          </div>
                          <button
                            onClick={() => removeFromCart(item.id)}
                            className="text-red-500 hover:text-red-700 cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {cart.length > 0 && (
                  <div className="border-t border-slate-200 p-5">
                    <div className="mb-4 flex items-center justify-between text-base font-bold">
                      <span>Total Amount:</span>
                      <span>${totalAmount.toFixed(2)}</span>
                    </div>
                    <button
                      onClick={() => setCheckoutStep('checkout')}
                      className="w-full rounded-xl bg-amber-500 py-3 text-sm font-bold text-slate-950 transition hover:bg-amber-400 cursor-pointer"
                    >
                      Proceed to Guest Checkout
                    </button>
                  </div>
                )}
              </>
            )}

            {/* Step 2: Guest Checkout Form */}
            {checkoutStep === 'checkout' && (
              <form
                onSubmit={handlePlaceOrder}
                className="flex flex-1 flex-col justify-between overflow-y-auto p-5"
              >
                <div className="space-y-4">
                  <div className="flex items-center gap-2 rounded-xl bg-amber-50 p-3 text-xs font-medium text-amber-900">
                    <Truck className="h-4 w-4 shrink-0 text-amber-600" />
                    <span>Payment Method: Cash on Delivery (COD)</span>
                  </div>

                  {errorMsg && (
                    <div className="rounded-xl bg-red-50 p-3 text-xs text-red-700">
                      {errorMsg}
                    </div>
                  )}

                  <div>
                    <label className="mb-1 block text-xs font-semibold">Full Name *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Ahmad Khan"
                      value={form.customer_name}
                      onChange={(e) =>
                        setForm({ ...form, customer_name: e.target.value })
                      }
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-amber-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold">Phone Number *</label>
                    <input
                      type="tel"
                      required
                      placeholder="e.g. 0300-1234567"
                      value={form.phone}
                      onChange={(e) => setForm({ ...form, phone: e.target.value })}
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-amber-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold">City *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Islamabad"
                      value={form.city}
                      onChange={(e) => setForm({ ...form, city: e.target.value })}
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-amber-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold">
                      Full Delivery Address *
                    </label>
                    <textarea
                      required
                      rows={3}
                      placeholder="House #, Street, Sector / Area..."
                      value={form.address}
                      onChange={(e) => setForm({ ...form, address: e.target.value })}
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-amber-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="mt-6 border-t border-slate-200 pt-4">
                  <div className="mb-3 flex justify-between text-sm font-bold">
                    <span>Payable on Delivery:</span>
                    <span>${totalAmount.toFixed(2)}</span>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setCheckoutStep('cart')}
                      className="w-1/3 rounded-xl border border-slate-300 py-3 text-xs font-bold hover:bg-slate-50 cursor-pointer"
                    >
                      Back
                    </button>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-2/3 rounded-xl bg-slate-950 py-3 text-xs font-bold text-white hover:bg-slate-800 cursor-pointer"
                    >
                      {submitting ? 'Placing Order...' : 'Confirm Order (COD)'}
                    </button>
                  </div>
                </div>
              </form>
            )}

            {/* Step 3: Order Confirmation Screen */}
            {checkoutStep === 'confirmed' && orderConfirmation && (
              <div className="flex flex-1 flex-col items-center justify-center p-6 text-center">
                <CheckCircle2 className="h-16 w-16 text-emerald-500" />
                <h4 className="mt-4 text-xl font-extrabold text-slate-900">
                  Thank You, {orderConfirmation.customer_name}!
                </h4>
                <p className="mt-1 text-xs text-slate-500">
                  Your order has been received and is pending confirmation.
                </p>

                <div className="mt-5 w-full rounded-2xl border border-slate-200 bg-slate-50 p-4 text-left text-xs space-y-2">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Order ID:</span>
                    <span className="font-bold text-slate-900">
                      #{orderConfirmation.orderId}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Phone:</span>
                    <span className="font-semibold">{orderConfirmation.phone}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Delivery City:</span>
                    <span className="font-semibold">{orderConfirmation.city}</span>
                  </div>
                  <div className="flex justify-between border-t border-slate-200 pt-2">
                    <span className="text-slate-500">Total (COD):</span>
                    <span className="font-bold text-emerald-700">
                      ${Number(orderConfirmation.total_amount).toFixed(2)}
                    </span>
                  </div>
                </div>

                <div className="mt-4 flex items-center gap-1.5 text-xs text-slate-500">
                  <ShieldCheck className="h-4 w-4 text-emerald-600" />
                  <span>We will call you shortly to confirm delivery.</span>
                </div>

                <button
                  onClick={() => setCartOpen(false)}
                  className="mt-6 w-full rounded-xl bg-amber-500 py-3 text-xs font-bold text-slate-950 hover:bg-amber-400 cursor-pointer"
                >
                  Continue Shopping
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}