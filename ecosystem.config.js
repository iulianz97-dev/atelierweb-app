module.exports = {
  apps: [
    {
      name: 'atelierul-web',
      script: 'server.js',
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      watch: false,
      max_memory_restart: '512M',
      env: {
        NODE_ENV: 'production',
        PORT: 3050
      },
      error_file: './data/queue/pm2-error.log',
      out_file: './data/queue/pm2-out.log',
      merge_logs: true,
      time: true
    }
  ]
};
