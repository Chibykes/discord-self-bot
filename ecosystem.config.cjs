module.exports = {
  apps: [
    {
      name: "discord-self-bot",
      script: "node_modules/next/dist/bin/next",
      args: "start --port 8800",
      node_args: "--max-old-space-size=450",
      max_memory_restart: "512M",
      error_file: "./logs/err.log",
      out_file: "./logs/out.log",
      log_date_format: "YYYY-MM-DD HH:mm:ss Z",
      autorestart: true,
      watch: false,
    },
  ],
};
