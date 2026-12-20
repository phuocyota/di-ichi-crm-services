module.exports = {
  apps: [
    {
      name: 'di-ichi-crm-services',
      cwd: __dirname,
      script: 'dist/main.js',
      exec_mode: 'cluster',
      instances: 4,
      autorestart: true,
      watch: false,
      max_memory_restart: '1G',
      kill_timeout: 10000,
      listen_timeout: 10000,
      time: true,
      merge_logs: true,
      error_file: 'logs/pm2-error.log',
      out_file: 'logs/pm2-out.log',
      env: {
        NODE_ENV: 'development',
        PORT: 3004,
        CORS_ORIGIN: 'http://localhost:5173,https://fe.crm.di-ichi.edu.vn,https://di-ichi-employee.vercel.app,https://fe.sale.di-ichi.edu.vn,https://di-ichi.edu.vn,https://www.di-ichi.edu.vn',
        JWT_ACCESS_EXPIRES_IN: '30d',
      },
      env_production: {
        NODE_ENV: 'production',
        PORT: 3004,
        CORS_ORIGIN: 'http://localhost:5173,https://fe.crm.di-ichi.edu.vn,https://di-ichi-employee.vercel.app,https://fe.sale.di-ichi.edu.vn,https://di-ichi.edu.vn,https://www.di-ichi.edu.vn',
        JWT_ACCESS_EXPIRES_IN: '30d',
      },
    },
  ],
};
