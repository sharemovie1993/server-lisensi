import axios from 'axios';

const apiClient = axios.create({
  baseURL: '', // relative to the current host
});

apiClient.interceptors.request.use(
  (config) => {
    const adminSecret = localStorage.getItem('x-admin-secret');
    if (adminSecret) {
      config.headers['x-admin-secret'] = adminSecret;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const reqUrl = String(error?.config?.url || '');
    const isAdminLoginEndpoint = reqUrl.includes('/api/admin/login');
    const hadSessionToken = Boolean(localStorage.getItem('x-admin-secret'));

    if (
      !isAdminLoginEndpoint &&
      error.response &&
      (error.response.status === 401 || error.response.status === 403)
    ) {
      // If unauthorized on protected admin API, clear expired token & redirect to /admin
      localStorage.removeItem('x-admin-secret');
      if (hadSessionToken && !window.location.pathname.includes('/admin/login')) {
        window.location.href = '/admin';
      }
    }
    return Promise.reject(error);
  }
);

export default apiClient;
