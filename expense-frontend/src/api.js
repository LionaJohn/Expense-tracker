import axios from 'axios';

// ======================================================
// API BASE URL
// ======================================================

// For local development:
// http://127.0.0.1:8000

// For Render deployment, set this in your frontend
// environment variables:
// VITE_API_BASE_URL=https://your-backend.onrender.com

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ||
  'http://127.0.0.1:8000';

// ======================================================
// AXIOS INSTANCE
// ======================================================

const api = axios.create({
  baseURL: API_BASE_URL,

  headers: {
    'Content-Type': 'application/json',
  },
});

// ======================================================
// REQUEST INTERCEPTOR
// ======================================================

// Automatically attach the Django REST Framework
// Token to every authenticated request.

api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');

    if (token) {
      config.headers = config.headers || {};
      config.headers.Authorization = `Token ${token}`;
    }

    return config;
  },

  (error) => {
    return Promise.reject(error);
  }
);

// ======================================================
// RESPONSE INTERCEPTOR
// ======================================================

// If Django returns 401 Unauthorized,
// remove the invalid token and notify App.js.

api.interceptors.response.use(
  (response) => {
    return response;
  },

  (error) => {
    if (error.response?.status === 401) {
      const url = error.config?.url || '';

      const isAuthEndpoint =
        url.includes('/api/auth/');

      // Don't trigger session-expired logic
      // for login/register requests.
      if (!isAuthEndpoint) {
        localStorage.removeItem('token');
        localStorage.removeItem('user');

        window.dispatchEvent(
          new Event('auth-expired')
        );
      }
    }

    return Promise.reject(error);
  }
);

// ======================================================
// AUTHENTICATION API
// ======================================================

export const authAPI = {

  // ----------------------------------------------------
  // SIGN IN
  // ----------------------------------------------------

  login: async (username, password) => {
    const response = await api.post(
      '/api/auth/login/',
      {
        username,
        password,
      }
    );

    return response.data;
  },

  // ----------------------------------------------------
  // SIGN UP / REGISTER
  // ----------------------------------------------------

  register: async (
    username,
    email,
    password
  ) => {
    const response = await api.post(
      '/api/auth/register/',
      {
        username,
        email,
        password,
      }
    );

    return response.data;
  },

  // ----------------------------------------------------
  // SIGN OUT
  // ----------------------------------------------------

  logout: async () => {
    try {
      await api.post(
        '/api/auth/logout/'
      );
    } catch (error) {
      console.error(
        'Logout API error:',
        error
      );
    } finally {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
    }
  },

  // ----------------------------------------------------
  // GET CURRENT USER
  // ----------------------------------------------------

  getUser: async () => {
    const response = await api.get(
      '/api/auth/user/'
    );

    return response.data;
  },
};

// ======================================================
// EXPENSE API
// ======================================================

export const expenseAPI = {

  // ----------------------------------------------------
  // GET EXPENSES
  // ----------------------------------------------------

  list: async (params = {}) => {
    const response = await api.get(
      '/api/expenses/',
      {
        params,
      }
    );

    return response.data;
  },

  // ----------------------------------------------------
  // ADD EXPENSE
  // ----------------------------------------------------

  create: async (data) => {
    const response = await api.post(
      '/api/expenses/',
      data
    );

    return response.data;
  },

  // ----------------------------------------------------
  // DELETE EXPENSE
  // ----------------------------------------------------

  delete: async (id) => {
    const response = await api.delete(
      `/api/expenses/${id}/`
    );

    return response.data;
  },

  // ----------------------------------------------------
  // MONTHLY TOTAL
  // ----------------------------------------------------

  getMonthlyTotal: async (
    params = {}
  ) => {
    const response = await api.get(
      '/api/expenses/monthly_total/',
      {
        params,
      }
    );

    return response.data;
  },

  // ----------------------------------------------------
  // EXPENSE SUMMARY
  // ----------------------------------------------------

  getSummary: async () => {
    const response = await api.get(
      '/api/expenses/summary/'
    );

    return response.data;
  },
};

// ======================================================
// EXPORT AXIOS INSTANCE
// ======================================================

export default api;