import api from '../lib/axios';

export const medicineService = {
  list: ({
    page = 1,
    limit = 12,
    search,
    category,
    form,
    availability,
    sort,
    priceRange,
    lowStock,
  } = {}) =>
    api
      .get('/medicines', {
        params: {
          page,
          limit,
          search,
          category,
          form,
          availability,
          sort,
          priceRange,
          lowStock,
        },
      })
      .then((res) => res.data?.data || res.data),

  search: (query) =>
    api.get('/medicines/search', { params: { q: query } }).then((res) => res.data?.data || res.data),

  getById: (id) => api.get(`/medicines/${id}`).then((res) => res.data?.data || res.data),

  getAlternatives: (id) =>
    api.get(`/medicines/${id}/alternatives`).then((res) => res.data?.data || res.data),
};
