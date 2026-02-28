import api from '../lib/axios';

export const feedbackService = {
  getPending: () =>
    api.get('/feedback/pending').then((res) => res.data),

  getHistory: () =>
    api.get('/feedback/history').then((res) => res.data),

  submitMedicineFeedback: (data) =>
    api.post('/feedback/medicine', data).then((res) => res.data),

  submitSideEffects: (data) =>
    api.post('/feedback/side-effects', data).then((res) => res.data),
};
