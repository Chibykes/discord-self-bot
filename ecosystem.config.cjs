module.exports = {
  apps: [
    {
      name: "discord-self-bot-v3",
      script: "./dist/index.js",
      node_args: "--max-old-space-size=450",
      max_memory_restart: "512M",
      error_file: "./logs.err.log",
      out_file: "./logs/out.log",
      log_date_format: "YYYY-MM-DD HH:mm:ss Z",
      autorestart: true,
      watch: false,
    },
  ],
};
