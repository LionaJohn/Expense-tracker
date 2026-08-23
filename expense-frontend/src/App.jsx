import { useState, useEffect, useMemo } from 'react';
import { authAPI, expenseAPI } from './api';
import './App.css';

const CATEGORIES = [
  { id: 'Food', label: 'Food & Dining', icon: '🍔', color: '#f59e0b' },
  { id: 'Transport', label: 'Transportation', icon: '🚗', color: '#3b82f6' },
  { id: 'Housing', label: 'Housing & Rent', icon: '🏠', color: '#8b5cf6' },
  { id: 'Utilities', label: 'Bills & Utilities', icon: '⚡', color: '#06b6d4' },
  { id: 'Entertainment', label: 'Entertainment', icon: '🎬', color: '#ec4899' },
  { id: 'Shopping', label: 'Shopping', icon: '🛍️', color: '#10b981' },
  { id: 'Health', label: 'Health & Fitness', icon: '💊', color: '#f43f5e' },
  { id: 'Education', label: 'Education', icon: '📚', color: '#6366f1' },
  { id: 'Other', label: 'General & Other', icon: '🏷️', color: '#64748b' },
];

function getCategoryIcon(categoryId) {
  const match = CATEGORIES.find(
    (c) => c.id.toLowerCase() === (categoryId || '').toLowerCase()
  );

  return match ? match.icon : '💸';
}

function getTodayString() {
  const today = new Date();
  return today.toISOString().split('T')[0];
}

function App() {
  // =========================
  // AUTHENTICATION
  // =========================

  const [token, setToken] = useState(
    () => localStorage.getItem('token') || ''
  );

  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('user')) || null;
    } catch {
      return null;
    }
  });

  const [authTab, setAuthTab] = useState('login');

  const [authForm, setAuthForm] = useState({
    username: '',
    email: '',
    password: '',
  });

  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');

  // =========================
  // EXPENSE DATA
  // =========================

  const [expenses, setExpenses] = useState([]);

  const [summary, setSummary] = useState({
    monthly_total: 0,
    all_time_total: 0,
    expense_count: 0,
    category_breakdown: [],
  });

  const [dataLoading, setDataLoading] = useState(false);

  // =========================
  // SEARCH AND FILTER
  // =========================

  const [selectedCategory, setSelectedCategory] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  // =========================
  // ADD EXPENSE FORM
  // =========================

  const [form, setForm] = useState({
    amount: '',
    category: 'Food',
    description: '',
    date: getTodayString(),
  });

  const [formSubmitting, setFormSubmitting] = useState(false);

  // =========================
  // TOASTS
  // =========================

  const [toasts, setToasts] = useState([]);

  const addToast = (message, type = 'success') => {
    const id = Date.now() + Math.random();

    setToasts((prev) => [
      ...prev,
      {
        id,
        message,
        type,
      },
    ]);

    setTimeout(() => {
      setToasts((prev) => prev.filter((toast) => toast.id !== id));
    }, 3500);
  };

  // =========================
  // AUTH EXPIRY
  // =========================

  useEffect(() => {
    const handleAuthExpired = () => {
      localStorage.removeItem('token');
      localStorage.removeItem('user');

      setToken('');
      setUser(null);

      addToast(
        'Session expired. Please sign in again.',
        'error'
      );
    };

    window.addEventListener(
      'auth-expired',
      handleAuthExpired
    );

    return () => {
      window.removeEventListener(
        'auth-expired',
        handleAuthExpired
      );
    };
  }, []);

  // =========================
  // LOAD EXPENSE DATA
  // =========================

  const loadData = async () => {
    if (!token) return;

    setDataLoading(true);

    try {
      const params = {};

      if (
        selectedCategory &&
        selectedCategory !== 'all'
      ) {
        params.category = selectedCategory;
      }

      if (searchQuery.trim()) {
        params.search = searchQuery.trim();
      }

      const [expensesData, summaryData] =
        await Promise.all([
          expenseAPI.list(params),
          expenseAPI.getSummary(),
        ]);

      setExpenses(expensesData);
      setSummary(summaryData);
    } catch (err) {
      console.error(
        'Error loading expense data:',
        err
      );

      if (err?.response?.status !== 401) {
        addToast(
          'Failed to load expenses data',
          'error'
        );
      }
    } finally {
      setDataLoading(false);
    }
  };

  useEffect(() => {
    if (token) {
      loadData();
    }
  }, [
    token,
    selectedCategory,
    searchQuery,
  ]);

  // =========================
  // LOGIN / SIGN UP
  // =========================

  const handleAuthSubmit = async (e) => {
    e.preventDefault();

    setAuthError('');
    setAuthLoading(true);

    try {
      if (authTab === 'login') {
        // SIGN IN

        const data = await authAPI.login(
          authForm.username,
          authForm.password
        );

        localStorage.setItem(
          'token',
          data.token
        );

        localStorage.setItem(
          'user',
          JSON.stringify(data.user)
        );

        setToken(data.token);
        setUser(data.user);

        addToast(
          `Welcome back, ${data.user.username}!`,
          'success'
        );
      } else {
        // SIGN UP

        if (authForm.password.length < 6) {
          setAuthError(
            'Password must be at least 6 characters.'
          );
          return;
        }

        const data = await authAPI.register(
          authForm.username,
          authForm.email,
          authForm.password
        );

        localStorage.setItem(
          'token',
          data.token
        );

        localStorage.setItem(
          'user',
          JSON.stringify(data.user)
        );

        setToken(data.token);
        setUser(data.user);

        addToast(
          `Account created successfully! Welcome, ${data.user.username}!`,
          'success'
        );
      }

      // Clear form after successful authentication
      setAuthForm({
        username: '',
        email: '',
        password: '',
      });
    } catch (err) {
      console.error(
        'Authentication error:',
        err
      );

      const errorData = err?.response?.data;

      const errorMessage =
        errorData?.error ||
        errorData?.detail ||
        errorData?.username?.[0] ||
        errorData?.password?.[0] ||
        'Authentication failed. Please check your details.';

      setAuthError(errorMessage);
    } finally {
      setAuthLoading(false);
    }
  };

  // =========================
  // LOGOUT
  // =========================

  const handleLogout = async () => {
    try {
      await authAPI.logout();
    } catch (err) {
      console.error(
        'Logout API error:',
        err
      );
    }

    localStorage.removeItem('token');
    localStorage.removeItem('user');

    setToken('');
    setUser(null);
    setExpenses([]);

    addToast(
      'Logged out successfully',
      'success'
    );
  };

  // =========================
  // ADD EXPENSE
  // =========================

  const handleAddExpense = async (e) => {
    e.preventDefault();

    if (
      !form.amount ||
      Number(form.amount) <= 0
    ) {
      addToast(
        'Please enter a valid expense amount.',
        'error'
      );
      return;
    }

    if (!form.description.trim()) {
      addToast(
        'Please enter a description.',
        'error'
      );
      return;
    }

    if (!form.date) {
      addToast(
        'Please select a date.',
        'error'
      );
      return;
    }

    setFormSubmitting(true);

    try {
      await expenseAPI.create({
        amount: Number(form.amount).toFixed(2),
        category: form.category,
        description:
          form.description.trim(),
        date: form.date,
      });

      setForm({
        amount: '',
        category: 'Food',
        description: '',
        date: getTodayString(),
      });

      addToast(
        'Expense added successfully!',
        'success'
      );

      await loadData();
    } catch (err) {
      console.error(
        'Error adding expense:',
        err
      );

      const message =
        err?.response?.data?.detail ||
        err?.response?.data?.error ||
        'Failed to add expense. Please try again.';

      addToast(message, 'error');
    } finally {
      setFormSubmitting(false);
    }
  };

  // =========================
  // DELETE EXPENSE
  // =========================

  const handleDeleteExpense = async (
    id,
    description
  ) => {
    const confirmed = window.confirm(
      `Delete expense "${description}"?`
    );

    if (!confirmed) return;

    try {
      await expenseAPI.delete(id);

      addToast(
        'Expense removed successfully.',
        'success'
      );

      await loadData();
    } catch (err) {
      console.error(
        'Error deleting expense:',
        err
      );

      addToast(
        'Failed to delete expense.',
        'error'
      );
    }
  };

  // =========================
  // TOP CATEGORY
  // =========================

  const topCategory = useMemo(() => {
    if (
      !summary.category_breakdown ||
      summary.category_breakdown.length === 0
    ) {
      return 'None';
    }

    return summary.category_breakdown[0]
      .category;
  }, [summary]);

  // =========================
  // AUTH PAGE
  // =========================

  if (!token) {
    return (
      <div className="auth-page">

        <div className="auth-card">

          {/* Logo */}

          <div className="auth-header">

            <div
              className="brand-icon"
              style={{
                margin: '0 auto 16px',
              }}
            >
              💎
            </div>

            <h1
              className="brand-title"
              style={{
                fontSize: '28px',
                marginBottom: '8px',
              }}
            >
              ExpenseFlow
            </h1>

            <p
              style={{
                color:
                  'var(--text-muted)',
                fontSize: '14px',
              }}
            >
              Smart & effortless personal
              expense tracking
            </p>

          </div>

          {/* LOGIN / SIGN UP TABS */}

          <div className="auth-tabs">

            <button
              type="button"
              className={`auth-tab ${
                authTab === 'login'
                  ? 'active'
                  : ''
              }`}
              onClick={() => {
                setAuthTab('login');
                setAuthError('');
              }}
            >
              Sign In
            </button>

            <button
              type="button"
              className={`auth-tab ${
                authTab === 'register'
                  ? 'active'
                  : ''
              }`}
              onClick={() => {
                setAuthTab('register');
                setAuthError('');
              }}
            >
              Sign Up
            </button>

          </div>

          {/* ERROR */}

          {authError && (
            <div className="alert-error">
              <span>⚠️</span>
              <span>{authError}</span>
            </div>
          )}

          {/* AUTH FORM */}

          <form onSubmit={handleAuthSubmit}>

            {/* USERNAME */}

            <div className="form-group">

              <label className="form-label">
                Username
              </label>

              <input
                type="text"
                required
                className="input-field"
                placeholder="e.g. johndoe"
                value={
                  authForm.username
                }
                onChange={(e) =>
                  setAuthForm({
                    ...authForm,
                    username:
                      e.target.value,
                  })
                }
              />

            </div>

            {/* EMAIL - SIGN UP ONLY */}

            {authTab === 'register' && (
              <div className="form-group">

                <label className="form-label">
                  Email
                  <span
                    style={{
                      color:
                        'var(--text-muted)',
                      fontWeight: '400',
                    }}
                  >
                    {' '}
                    (Optional)
                  </span>
                </label>

                <input
                  type="email"
                  className="input-field"
                  placeholder="e.g. john@example.com"
                  value={
                    authForm.email
                  }
                  onChange={(e) =>
                    setAuthForm({
                      ...authForm,
                      email:
                        e.target.value,
                    })
                  }
                />

              </div>
            )}

            {/* PASSWORD */}

            <div className="form-group">

              <label className="form-label">
                Password
              </label>

              <input
                type="password"
                required
                minLength={6}
                className="input-field"
                placeholder="At least 6 characters"
                value={
                  authForm.password
                }
                onChange={(e) =>
                  setAuthForm({
                    ...authForm,
                    password:
                      e.target.value,
                  })
                }
              />

            </div>

            {/* SUBMIT */}

            <button
              type="submit"
              className="btn-primary"
              disabled={authLoading}
              style={{
                marginTop: '12px',
              }}
            >
              {authLoading
                ? 'Processing...'
                : authTab === 'login'
                ? 'Sign In to Dashboard'
                : 'Create My Account'}
            </button>

          </form>

          {/* SWITCH MESSAGE */}

          <div
            style={{
              textAlign: 'center',
              marginTop: '20px',
              fontSize: '14px',
              color:
                'var(--text-muted)',
            }}
          >
            {authTab === 'login' ? (
              <>
                Don't have an account?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setAuthTab(
                      'register'
                    );
                    setAuthError('');
                  }}
                  style={{
                    border: 'none',
                    background: 'none',
                    cursor: 'pointer',
                    fontWeight: '700',
                    color:
                      'var(--primary)',
                  }}
                >
                  Sign Up
                </button>
              </>
            ) : (
              <>
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setAuthTab('login');
                    setAuthError('');
                  }}
                  style={{
                    border: 'none',
                    background: 'none',
                    cursor: 'pointer',
                    fontWeight: '700',
                    color:
                      'var(--primary)',
                  }}
                >
                  Sign In
                </button>
              </>
            )}
          </div>

        </div>

        {/* TOASTS */}

        <div className="toast-container">

          {toasts.map((toast) => (
            <div
              key={toast.id}
              className={`toast ${toast.type}`}
            >
              <span>
                {toast.type === 'error'
                  ? '❌'
                  : '✨'}
              </span>

              <span>
                {toast.message}
              </span>
            </div>
          ))}

        </div>

      </div>
    );
  }

  // =========================
  // DASHBOARD
  // =========================

  return (
    <div className="app-container">

      {/* NAVBAR */}

      <header className="navbar">

        <div className="nav-content">

          <div className="brand">

            <div className="brand-icon">
              💎
            </div>

            <div className="brand-title">
              ExpenseFlow
            </div>

          </div>

          <div className="nav-user">

            <div className="user-badge">

              <div className="user-avatar">
                {user?.username
                  ? user.username[0].toUpperCase()
                  : 'U'}
              </div>

              <span className="username">
                @{user?.username || 'user'}
              </span>

            </div>

            <button
              onClick={handleLogout}
              className="btn-logout"
            >
              Sign Out
            </button>

          </div>

        </div>

      </header>

      {/* MAIN */}

      <main className="dashboard-main">

        {/* METRICS */}

        <div className="metrics-grid">

          {/* MONTHLY */}

          <div className="metric-card monthly">

            <div className="metric-header">
              <span className="metric-label">
                This Month
              </span>

              <span className="metric-icon">
                📅
              </span>
            </div>

            <div className="metric-value">
              ₹
              {Number(
                summary.monthly_total || 0
              ).toLocaleString(
                'en-IN',
                {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                }
              )}
            </div>

            <div className="metric-subtitle">
              Current billing period
            </div>

          </div>

          {/* ALL TIME */}

          <div className="metric-card alltime">

            <div className="metric-header">
              <span className="metric-label">
                All-Time Total
              </span>

              <span className="metric-icon">
                💰
              </span>
            </div>

            <div className="metric-value">
              ₹
              {Number(
                summary.all_time_total || 0
              ).toLocaleString(
                'en-IN',
                {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                }
              )}
            </div>

            <div className="metric-subtitle">
              Cumulative recorded spend
            </div>

          </div>

          {/* COUNT */}

          <div className="metric-card count">

            <div className="metric-header">
              <span className="metric-label">
                Total Transactions
              </span>

              <span className="metric-icon">
                🧾
              </span>
            </div>

            <div className="metric-value">
              {summary.expense_count || 0}
            </div>

            <div className="metric-subtitle">
              Logged expense records
            </div>

          </div>

          {/* TOP CATEGORY */}

          <div className="metric-card top">

            <div className="metric-header">
              <span className="metric-label">
                Top Category
              </span>

              <span className="metric-icon">
                🏆