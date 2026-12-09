// /api -> service. API_URL is set in the dev container; locally it falls back to localhost.
export default {
  '/api': {
    target: process.env.API_URL ?? 'http://localhost:8080',
    secure: false,
    changeOrigin: true,
  },
};
